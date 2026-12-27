/**
 * A fake of MDViewer's Rust backend, for driving the real frontend in a plain
 * browser (Playwright). It stands in for Tauri's IPC the same way the official
 * `mockIPC` / `mockWindows` from `@tauri-apps/api/mocks` do (same internals,
 * same event-plugin handling), plus:
 *
 * - an in-memory disk, behind the same extension rule as `commands.rs`;
 * - scripted answers for the native dialogs (save, open, ask, message);
 * - a log of every call, so a test can assert what reached the "backend";
 * - a list of commands it does not know, which the specs assert is empty, so
 *   a new backend command can never be silently answered with `null`.
 *
 * `installFakeBackend` runs inside the page (Playwright `addInitScript`), so it
 * must stay self-contained: no imports, no references to module scope.
 *
 * Nothing here ships: it lives under tests/, and only Playwright loads it.
 * `tests/unit/e2e-fake-contract.test.ts` keeps it honest against the Rust side.
 */

export interface FakeSeed {
  /** Files on the fake disk, by absolute path. */
  files?: Record<string, string>;
  /** Paths the app is asked to open at launch (as with "Open With"). */
  openAtLaunch?: string[];
  /** Answers for the save dialog, used in order. `null` means Cancel. */
  saveAnswers?: (string | null)[];
  /** Start as a brand-new user, with the first-run language picker showing.
   *  Off by default: tests start as someone who already chose English. */
  firstRun?: boolean;
}

export interface FakeCall {
  cmd: string;
  args: any;
}

export function installFakeBackend(seed: FakeSeed): void {
  const w = window as any;

  // The first-run language picker opens until a locale has been chosen
  // (`mdhero_locale`, i18n/index.ts). Only on the first load of a test: a
  // reload must keep whatever the app itself stored since.
  if (!seed.firstRun && !sessionStorage.getItem("__fake_seeded")) {
    try {
      localStorage.setItem("mdhero_locale", "en");
      sessionStorage.setItem("__fake_seeded", "1");
    } catch {}
  }

  const files = new Map<string, string>(Object.entries(seed.files ?? {}));
  // Modification order, for list_folder_md_files' newest-first sort.
  const modified = new Map<string, number>([...files.keys()].map((p, i) => [p, i + 1]));
  let clock = files.size;
  const touch = (path: string) => modified.set(path, ++clock);
  const saveAnswers = [...(seed.saveAnswers ?? [])];
  const openAnswers: (string | null)[] = [];
  const calls: { cmd: string; args: any }[] = [];
  const unknown: string[] = [];
  const watched = new Set<string>();

  // Mirrors ALLOWED_TEXT_EXTENSIONS in src-tauri/src/commands.rs (checked by
  // the contract test), so refusals behave as they do in the real app.
  // <allowed-extensions>
  const ALLOWED = ["md", "markdown", "mdown", "mkd", "mdx", "txt", "text"];
  // </allowed-extensions>
  const allowed = (p: string) => {
    const name = p.split(/[\\/]/).pop() ?? "";
    const dot = name.lastIndexOf(".");
    return dot > 0 && ALLOWED.includes(name.slice(dot + 1).toLowerCase());
  };

  // --- events: same as mockIPC({ shouldMockEvents: true }) -----------------
  const callbacks = new Map<number, (data: unknown) => unknown>();
  const listeners = new Map<string, number[]>();
  let nextId = 1;
  function registerCallback(cb: (d: unknown) => unknown, once = false) {
    const id = nextId++;
    callbacks.set(id, (data) => {
      if (once) callbacks.delete(id);
      return cb && cb(data);
    });
    return id;
  }
  function runCallback(id: number, data: unknown) {
    callbacks.get(id)?.(data);
  }
  function emit(event: string, payload: unknown) {
    for (const handler of listeners.get(event) ?? []) runCallback(handler, { event, payload, id: handler });
  }

  // --- earlier versions: like history.rs, without its limits ----------------
  const versions = new Map<string, { id: string; written: number; text: string }[]>();
  let versionClock = Date.UTC(2026, 0, 1, 9);
  function keep(path: string, next: string, merge = false) {
    const text = files.get(path);
    if (text === undefined || text === next || !text.trim()) return;
    const kept = versions.get(path) ?? [];
    if (kept.length && (merge || kept[0].text === text)) return;
    versionClock += 3_600_000;
    versions.set(path, [{ id: `${versionClock}-${versionClock}`, written: versionClock, text }, ...kept]);
  }

  // --- the backend ---------------------------------------------------------
  type Handler = (args: any) => unknown;

  // App commands: every #[tauri::command] registered in src-tauri/src/lib.rs.
  // The contract test fails if this list and the Rust list ever differ.
  // <app-commands>
  const appCommands: Record<string, Handler> = {
    read_markdown_file: ({ path }) => {
      if (!allowed(path)) throw `Refusing to read a non-text file: ${path}`;
      if (!files.has(path)) throw `File not found: ${path}`;
      return files.get(path);
    },
    write_markdown_file: ({ path, content, merge }) => {
      if (!allowed(path)) throw `Refusing to write a non-text file: ${path}`;
      keep(path, content, !!merge);
      files.set(path, content);
      touch(path);
      return null;
    },
    resolve_path: ({ path }) => path,
    path_exists: ({ path }) => files.has(path),
    allow_assets: () => [],
    list_claude_plans: () => [],
    // Like the real scan: Markdown files under the folder, newest first.
    list_tree_entries: ({folder}) => {
      const prefix = folder.endsWith("/") ? folder : folder + "/";
      const children = new Map();
      for (const path of files.keys()) {
        if (!path.startsWith(prefix)) continue;
        const parts = path.slice(prefix.length).split("/");
        const name = parts[0];
        if (parts.some(part=>part.startsWith("."))) continue;
        if (parts.length>1 && !/\.(md|markdown|mdown|mkd|mdx)$/i.test(path)) continue;
        children.set(name, {name,path:prefix+name,directory:parts.length>1});
      }
      return [...children.values()];
    },
    list_folder_md_files: ({ folder }) => {
      const root = String(folder).replace(/\/+$/, "") + "/";
      return [...files.keys()]
        .filter((p) => p.startsWith(root) && p.toLowerCase().endsWith(".md"))
        .map((p) => ({ name: p.split("/").pop(), path: p, rel_path: p.slice(root.length), modified: modified.get(p) ?? 0 }))
        .sort((a, b) => b.modified - a.modified);
    },
    // Like the real scan: each Markdown file with its link targets as written.
    scan_document_links: ({ folder }) => {
      const root = String(folder).replace(/\/+$/, "") + "/";
      const targets = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1].trim());
      return {
        truncated: false,
        files: [...files.keys()]
          .filter((p) => p.startsWith(root) && /\.(md|markdown|mdown|mkd|mdx)$/i.test(p))
          .sort()
          .map((p) => ({
            name: p.split("/").pop(),
            path: p,
            rel_path: p.slice(root.length),
            links: targets(files.get(p) ?? "", /\]\(([^)#\s]+)[^)]*\)/g).filter((t) => !/^[a-z][a-z0-9+.-]+:/i.test(t)),
            wikilinks: targets(files.get(p) ?? "", /\[\[([^\]|#]+)[^\]]*\]\]/g),
            tags: [...new Set(targets(files.get(p) ?? "", /(?:^|\s)#([\p{L}_][\p{L}\p{N}_/-]*)/gu))],
          })),
      };
    },
    // Like the real search: lines that contain the query, case ignored.
    search_folder: ({ folder, query }) => {
      const root = String(folder).replace(/\/+$/, "") + "/";
      const needle = String(query).trim().toLowerCase();
      const matches: unknown[] = [];
      if (needle.length < 2) return { matches, truncated: false };
      for (const p of [...files.keys()].sort()) {
        if (!p.startsWith(root) || !/\.(md|markdown|mdown|mkd|mdx)$/i.test(p)) continue;
        (files.get(p) ?? "").split("\n").forEach((text, line) => {
          if (text.toLowerCase().includes(needle)) {
            matches.push({ name: p.split("/").pop(), path: p, rel_path: p.slice(root.length), line, text: text.trim() });
          }
        });
      }
      return { matches, truncated: false };
    },
    write_export_file: ({ path, contents }) => {
      if (!/\.(html?|svg|png|docx)$/i.test(String(path))) throw `Refusing to export to this kind of file: ${path}`;
      const bytes = new Uint8Array(contents as number[]);
      files.set(String(path), /\.(png|docx)$/i.test(String(path)) ? `<${/\w+$/.exec(String(path))![0]} ${bytes.length} bytes>` : new TextDecoder().decode(bytes));
      return null;
    },
    save_pasted_image: ({ document: doc, stamp, extension, contents }) => {
      const dir = String(doc).slice(0, String(doc).lastIndexOf("/"));
      const stem = String(doc).split("/").pop()!.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_-]/gu, "-");
      const rel = `images/${stem}-${stamp}.${extension}`;
      files.set(`${dir}/${rel}`, `<image ${(contents as number[]).length} bytes>`);
      return rel;
    },
    // The real one also follows relative paths; here a link is the file name or a [[name]].
    rename_document: ({ path, newName, folder }) => {
      const old = String(path);
      const dir = old.slice(0, old.lastIndexOf("/"));
      let name = String(newName).trim();
      if (!name || /[\\/:*?"<>|]/.test(name) || !files.has(old)) throw "invalid";
      if (!/\.(md|markdown|mdown|mkd|mdx)$/i.test(name)) name += old.slice(old.lastIndexOf("."));
      const next = `${dir}/${name}`;
      if (next === old) return { path: old, links: 0, files: 0 };
      if (files.has(next)) throw "exists";
      files.set(next, files.get(old) ?? "");
      files.delete(old);
      if (versions.has(old)) { versions.set(next, versions.get(old)!); versions.delete(old); }
      const oldName = old.split("/").pop()!;
      const stem = (n: string) => n.replace(/\.[^.]+$/, "");
      const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      let links = 0, changed = 0;
      const root = String(folder).replace(/\/+$/, "") + "/";
      if (folder) for (const p of [...files.keys()]) {
        if (!p.startsWith(root) || !/\.(md|markdown|mdown|mkd|mdx)$/i.test(p)) continue;
        let n = 0;
        const text = (files.get(p) ?? "")
          .replace(new RegExp(`\\[\\[${escape(stem(oldName))}(?=[\\]|#])`, "g"), () => { n++; return `[[${stem(name)}`; })
          .replace(new RegExp(`\\]\\(((?:[^)]*/)?)${escape(encodeURI(oldName))}(?=[)#])`, "g"), (_m, d) => { n++; return `](${d}${encodeURI(name)}`; });
        if (n) { keep(p, text); files.set(p, text); touch(p); links += n; changed++; }
      }
      return { path: next, links, files: changed };
    },
    replace_in_folder: ({ folder, query, replacement }) => {
      const root = String(folder).replace(/\/+$/, "") + "/";
      const needle = String(query).trim();
      const done = { replacements: 0, files: 0 };
      if (needle.length < 2) return done;
      const pattern = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      for (const p of [...files.keys()]) {
        if (!p.startsWith(root) || !/\.(md|markdown|mdown|mkd|mdx)$/i.test(p)) continue;
        let n = 0;
        const text = (files.get(p) ?? "").replace(pattern, () => { n++; return String(replacement); });
        if (n) { keep(p, text); files.set(p, text); touch(p); done.replacements += n; done.files++; }
      }
      return done;
    },
    create_document: ({ path, contents }) => {
      if (!/\.(md|markdown|mdown|mkd|mdx)$/i.test(String(path))) throw "invalid";
      if (files.has(path)) return false;
      files.set(path, contents);
      touch(path);
      return true;
    },
    // Like the real one, without its rule about code blocks.
    list_tasks: ({ folder }) => {
      const root = String(folder).replace(/\/+$/, "") + "/";
      const tasks: unknown[] = [];
      for (const p of [...files.keys()].sort()) {
        if (!p.startsWith(root) || !/\.(md|markdown|mdown|mkd|mdx)$/i.test(p)) continue;
        (files.get(p) ?? "").split("\n").forEach((raw, line) => {
          const m = /^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[([ xX>])\]\s+(\S.*)$/.exec(raw);
          if (m) tasks.push({ name: p.split("/").pop(), path: p, rel_path: p.slice(root.length), line, text: m[2].trim(), state: m[1] === " " ? "open" : m[1] === ">" ? "doing" : "done" });
        });
      }
      return { tasks, truncated: false };
    },
    list_versions: ({ path }) => (versions.get(path) ?? []).map(({ id, written, text }) => ({ id, written, size: text.length })),
    read_version: ({ path, id }) => {
      const found = versions.get(path)?.find((v) => v.id === id);
      if (!found) throw "invalid";
      return found.text;
    },
    delete_versions: ({ path }) => {
      versions.delete(path);
      return null;
    },
    quit_app: () => null,
    watch_file: ({ path }) => {
      watched.add(path);
      return null;
    },
    unwatch_file: ({ path }) => {
      watched.delete(path);
      return null;
    },
    stop_watching: () => {
      watched.clear();
      return null;
    },
    get_open_in_existing_window: () => false,
    set_open_in_existing_window: () => null,
    set_menu_language: () => null,
    print_page: () => null,
    get_opened_files: () => [...(seed.openAtLaunch ?? [])],
  };
  // </app-commands>

  const pluginCommands: Record<string, Handler> = {
    "plugin:event|listen": ({ event, handler }) => {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event)!.push(handler);
      return handler;
    },
    "plugin:event|unlisten": ({ event, eventId }) => {
      const list = listeners.get(event);
      if (list) listeners.set(event, list.filter((h) => h !== eventId));
      return null;
    },
    "plugin:event|emit": ({ event, payload }) => {
      emit(event, payload);
      return null;
    },
    "plugin:dialog|save": () => (saveAnswers.length ? saveAnswers.shift() : null),
    "plugin:dialog|open": () => (openAnswers.length ? openAnswers.shift() : null),
    // The two unsaved-changes prompts: "Cancel" is the safe answer.
    "plugin:dialog|message": () => "Cancel",
    "plugin:dialog|ask": () => false,
    "plugin:dialog|confirm": () => false,
    "plugin:app|version": () => "0.0.0-e2e",
    "plugin:app|name": () => "MDViewer",
    "plugin:cli|cli_matches": () => ({ args: {}, subcommand: null }),
  };
  // Whole plugins whose calls only need to succeed.
  const quietPrefixes = ["plugin:window|", "plugin:webview|", "plugin:opener|", "plugin:menu|"];

  async function invoke(cmd: string, args: any) {
    calls.push({ cmd, args: args === undefined ? undefined : JSON.parse(JSON.stringify(args ?? null)) });
    const handler = appCommands[cmd] ?? pluginCommands[cmd];
    if (handler) return handler(args ?? {});
    if (quietPrefixes.some((p) => cmd.startsWith(p))) return null;
    unknown.push(cmd);
    return null;
  }

  w.__TAURI_INTERNALS__ = w.__TAURI_INTERNALS__ ?? {};
  w.__TAURI_EVENT_PLUGIN_INTERNALS__ = w.__TAURI_EVENT_PLUGIN_INTERNALS__ ?? {};
  Object.assign(w.__TAURI_INTERNALS__, {
    invoke,
    transformCallback: registerCallback,
    unregisterCallback: (id: number) => callbacks.delete(id),
    runCallback,
    callbacks,
    metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
    convertFileSrc: (p: string, protocol = "asset") => `${protocol}://localhost/${encodeURIComponent(p)}`,
  });
  w.__TAURI_EVENT_PLUGIN_INTERNALS__.unregisterListener = (_event: string, id: number) => callbacks.delete(id);

  // What the specs use to look at and steer the fake.
  w.__fake = {
    files: () => Object.fromEntries(files),
    setFile: (path: string, content: string) => { files.set(path, content); touch(path); },
    removeFile: (path: string) => { files.delete(path); modified.delete(path); },
    calls: () => calls,
    callsTo: (cmd: string) => calls.filter((c) => c.cmd === cmd).map((c) => c.args),
    unknown: () => [...new Set(unknown)],
    watched: () => [...watched],
    queueSave: (answer: string | null) => saveAnswers.push(answer),
    queueOpen: (answer: string | null) => openAnswers.push(answer),
    emit,
  };
}
