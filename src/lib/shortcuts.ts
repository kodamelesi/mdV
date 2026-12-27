/**
 * The app's keyboard shortcuts: which commands there are, the keys each one
 * has out of the box, and the keys the user gave it instead. The Shortcuts
 * window lists and changes them; the page asks `commandFor` on every key press.
 *
 * A shortcut is written the way it is shown: "Ctrl+Shift+G". The Cmd key
 * counts as Ctrl. `bindingOf` makes that text from a key press, and matching
 * is comparing texts, so what is captured in the Shortcuts window is exactly
 * what will be matched later.
 */
import { derived, writable } from "svelte/store";
import { isMac } from "./utils/platform";

export type CommandId =
  | "new_document" | "open" | "open_folder" | "paste_md" | "save" | "save_as" | "export_html" | "export_docx" | "print" | "close_tab" | "quit"
  | "toggle_edit" | "toggle_raw" | "find" | "folder_search"
  | "files" | "outline" | "graph" | "toggle_theme" | "zen" | "zoom_in" | "zoom_out" | "zoom_reset"
  | "next_tab" | "prev_tab" | "settings" | "shortcuts" | "palette" | "quick_open" | "rename" | "history" | "daily_note" | "calendar" | "from_template" | "tags" | "tasks" | "beside"
  | "table_insert" | "table_row" | "table_column" | "table_delete_row" | "table_delete_column" | "table_format";

export type ShortcutGroup = "file" | "edit" | "view";

export interface ShortcutCommand {
  id: CommandId;
  group: ShortcutGroup;
  /** Message key of the command's name. */
  label: string;
  /** The keys it has until the user changes them; "" for none. */
  keys: string;
}

export const COMMANDS: ShortcutCommand[] = [
  { id: "new_document", group: "file", label: "empty.newDocument", keys: "Ctrl+T" },
  { id: "open", group: "file", label: "empty.openFile", keys: "Ctrl+O" },
  { id: "open_folder", group: "file", label: "workspace.folder", keys: "" },
  { id: "quick_open", group: "file", label: "quickOpen.title", keys: "Ctrl+G" },
  { id: "paste_md", group: "file", label: "menu.pasteMarkdown", keys: "Ctrl+Shift+V" },
  { id: "save", group: "file", label: "common.save", keys: "Ctrl+S" },
  { id: "save_as", group: "file", label: "menu.saveAs", keys: "Ctrl+Shift+S" },
  { id: "rename", group: "file", label: "rename.title", keys: "F2" },
  { id: "history", group: "file", label: "history.title", keys: "" },
  { id: "daily_note", group: "file", label: "notes.dailyNote", keys: "Ctrl+Shift+D" },
  { id: "calendar", group: "file", label: "calendar.title", keys: "" },
  { id: "from_template", group: "file", label: "notes.fromTemplate", keys: "Ctrl+Shift+N" },
  { id: "export_html", group: "file", label: "menu.exportHtml", keys: "Ctrl+Shift+E" },
  { id: "export_docx", group: "file", label: "menu.exportDocx", keys: "" },
  { id: "print", group: "file", label: "menu.print", keys: "Ctrl+P" },
  { id: "close_tab", group: "file", label: "menu.closeTab", keys: "Ctrl+W" },
  { id: "quit", group: "file", label: "menu.quit", keys: "Ctrl+Q" },
  { id: "toggle_edit", group: "edit", label: "shortcuts.toggleEdit", keys: "Ctrl+E" },
  { id: "toggle_raw", group: "edit", label: "shortcuts.toggleRaw", keys: "Ctrl+U" },
  { id: "find", group: "edit", label: "menu.find", keys: "Ctrl+F" },
  { id: "folder_search", group: "edit", label: "folderSearch.title", keys: "Ctrl+Shift+H" },
  { id: "table_insert", group: "edit", label: "table.insert", keys: "" },
  { id: "table_row", group: "edit", label: "table.row", keys: "" },
  { id: "table_column", group: "edit", label: "table.column", keys: "" },
  { id: "table_delete_row", group: "edit", label: "table.deleteRow", keys: "" },
  { id: "table_delete_column", group: "edit", label: "table.deleteColumn", keys: "" },
  { id: "table_format", group: "edit", label: "table.format", keys: "" },
  { id: "files", group: "view", label: "workspace.files", keys: "Ctrl+Shift+B" },
  { id: "outline", group: "view", label: "workspace.outline", keys: "Ctrl+Shift+O" },
  { id: "graph", group: "view", label: "graph.title", keys: "Ctrl+Shift+G" },
  { id: "tags", group: "view", label: "tags.title", keys: "Ctrl+Shift+L" },
  { id: "tasks", group: "view", label: "tasks.title", keys: "Ctrl+Shift+K" },
  { id: "beside", group: "view", label: "beside.title", keys: "" },
  { id: "toggle_theme", group: "view", label: "menu.toggleTheme", keys: "Ctrl+Shift+T" },
  { id: "zen", group: "view", label: "menu.zenMode", keys: "Ctrl+Shift+F" },
  { id: "zoom_in", group: "view", label: "shortcuts.zoomIn", keys: "Ctrl+=" },
  { id: "zoom_out", group: "view", label: "shortcuts.zoomOut", keys: "Ctrl+-" },
  { id: "zoom_reset", group: "view", label: "shortcuts.zoomReset", keys: "Ctrl+0" },
  { id: "next_tab", group: "view", label: "shortcuts.nextTab", keys: "Ctrl+Tab" },
  { id: "prev_tab", group: "view", label: "shortcuts.prevTab", keys: "Ctrl+Shift+Tab" },
  { id: "settings", group: "view", label: "settings.title", keys: "Ctrl+," },
  { id: "palette", group: "view", label: "palette.title", keys: "Ctrl+Shift+P" },
  { id: "shortcuts", group: "view", label: "shortcuts.title", keys: "F1" },
];

/** Keys that always do the same thing and are only listed. */
export const FIXED: { label: string; keys: string[] }[] = [
  { label: "shortcuts.fixedTabNumber", keys: ["Ctrl+1 … 9"] },
  { label: "shortcuts.fixedTabPage", keys: ["Ctrl+PageDown", "Ctrl+PageUp"] },
  { label: "shortcuts.fixedUndo", keys: ["Ctrl+Z", "Ctrl+Y"] },
  { label: "shortcuts.fixedClipboard", keys: ["Ctrl+X", "Ctrl+C", "Ctrl+V", "Ctrl+A"] },
  { label: "shortcuts.fixedFormat", keys: ["Ctrl+B", "Ctrl+I", "Ctrl+Shift+X"] },
  { label: "shortcuts.fixedLink", keys: ["Ctrl+K"] },
  { label: "shortcuts.fixedScroll", keys: ["J", "K"] },
  { label: "shortcuts.fixedHalfPage", keys: ["D", "U"] },
  { label: "shortcuts.fixedTopBottom", keys: ["G G", "Shift+G"] },
  { label: "shortcuts.fixedHeading", keys: ["]", "["] },
  { label: "shortcuts.fixedSearch", keys: ["/"] },
  { label: "shortcuts.fixedEscape", keys: ["Esc"] },
];

/** Keys the user may not give to a command: text editing needs them. */
const RESERVED = new Set(["Ctrl+B", "Ctrl+I", "Ctrl+K", "Ctrl+Shift+X", "Ctrl+Z", "Ctrl+Y", "Ctrl+Shift+Z", "Ctrl+X", "Ctrl+C", "Ctrl+V", "Ctrl+A",
  "Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+4", "Ctrl+5", "Ctrl+6", "Ctrl+7", "Ctrl+8", "Ctrl+9",
  "Ctrl+PageDown", "Ctrl+PageUp"]);

const NAMED: Record<string, string> = {
  " ": "Space", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
};

type KeyPress = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/**
 * The shortcut a key press is, "" when it is only a modifier key. Letters go
 * by the physical key, so they are the same on every keyboard layout (with a
 * Turkish one Ctrl+I reports "ı"). `+` counts as `=`, Shift or not: on most
 * keyboards they are one key, and both mean "zoom in".
 */
export function bindingOf(e: KeyPress): string {
  let key = e.key;
  let shift = e.shiftKey;
  if (key === "Control" || key === "Shift" || key === "Alt" || key === "Meta" || key === "AltGraph" || key === "Dead" || !key) return "";
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code) && /^[0-9]$/.test(key)) key = e.code.slice(5);
  else if (key === "+" || key === "=") { key = "="; shift = false; }
  else if (NAMED[key]) key = NAMED[key];
  else if (key.length === 1) key = key.toUpperCase();
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (shift) parts.push("Shift");
  parts.push(key);
  return parts.join("+");
}

export type Refusal = "modifier" | "reserved";

/**
 * Why `keys` cannot be a command's shortcut, or null when it can. A shortcut
 * needs Ctrl or Alt, or to be a function key: a bare letter would fire while
 * typing.
 */
export function refusal(keys: string): Refusal | null {
  if (RESERVED.has(keys)) return "reserved";
  const parts = keys.split("+");
  const key = parts[parts.length - 1];
  const functionKey = /^F([1-9]|1[0-9]|2[0-4])$/.test(key);
  if (!functionKey && !parts.includes("Ctrl") && !parts.includes("Alt")) return "modifier";
  if (key === "Escape" || key === "Enter") return "reserved";
  return null;
}

/** The user's own keys by command: "" takes a command's shortcut away. */
export type Overrides = Partial<Record<CommandId, string>>;

const STORAGE_KEY = "mdviewer_shortcuts";
const IDS = new Set(COMMANDS.map((c) => c.id));

function load(): Overrides {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    const out: Overrides = {};
    for (const [id, keys] of Object.entries(parsed ?? {})) {
      if (IDS.has(id as CommandId) && typeof keys === "string" && (keys === "" || !refusal(keys))) out[id as CommandId] = keys;
    }
    return out;
  } catch {
    return {};
  }
}

export const shortcutOverrides = writable<Overrides>(load());
shortcutOverrides.subscribe((value) => {
  try {
    if (Object.keys(value).length) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {}
});

/** The keys each command has now. */
export function resolve(overrides: Overrides): Record<CommandId, string> {
  const out = {} as Record<CommandId, string>;
  for (const command of COMMANDS) out[command.id] = overrides[command.id] ?? command.keys;
  return out;
}

export const shortcuts = derived(shortcutOverrides, resolve);

/** The command `keys` belongs to, if any. */
export function commandWith(keys: string, bound: Record<CommandId, string>): CommandId | null {
  if (!keys) return null;
  return COMMANDS.find((c) => bound[c.id] === keys)?.id ?? null;
}

/** The command a key press asks for, if any. */
export function commandFor(e: KeyPress, bound: Record<CommandId, string>): CommandId | null {
  return commandWith(bindingOf(e), bound);
}

/**
 * Give `id` the shortcut `keys` ("" for none). A command that had those keys
 * loses them: two commands on one shortcut would leave one of them dead.
 * Returns the new overrides and the command that lost its keys.
 */
export function assign(overrides: Overrides, id: CommandId, keys: string): { overrides: Overrides; taken: CommandId | null } {
  const next: Overrides = { ...overrides };
  const holder = commandWith(keys, resolve(overrides));
  const taken = holder && holder !== id ? holder : null;
  if (taken) next[taken] = "";
  next[id] = keys;
  return { overrides: tidy(next), taken };
}

/** Put `id` back on its own keys, taking them from a command that has them now. */
export function reset(overrides: Overrides, id: CommandId): { overrides: Overrides; taken: CommandId | null } {
  const own = COMMANDS.find((c) => c.id === id)!.keys;
  return assign(overrides, id, own);
}

/** Drop the entries that say what the defaults already say. */
function tidy(overrides: Overrides): Overrides {
  const out: Overrides = {};
  for (const command of COMMANDS) {
    const keys = overrides[command.id];
    if (keys !== undefined && keys !== command.keys) out[command.id] = keys;
  }
  return out;
}

/**
 * `keys` cut into its parts, for drawing each as a key cap. With `mac`, the
 * parts are named as a Mac keyboard names them: Ctrl is the Cmd key there
 * (`bindingOf` counts Cmd as Ctrl), and Alt is Option.
 */
export function keyCaps(keys: string, mac = false): string[] {
  if (!keys) return [];
  // "Ctrl+=" and a bare "+" must not lose their last part to the split.
  let parts = keys.split("+");
  if (keys.endsWith("++")) parts = [...parts.slice(0, -2), "+"];
  if (!mac) return parts;
  return parts.map((part) => (part === "Ctrl" ? "⌘" : part === "Alt" ? "⌥" : part === "Shift" ? "⇧" : part));
}

/** `keys` as one piece of text, for a hint or a tooltip: "Ctrl+Shift+F", "⌘⇧F" on a Mac. */
export function keysText(keys: string, mac = false): string {
  return keyCaps(keys, mac).join(mac ? "" : "+");
}

/**
 * Every command's keys as text, as the user has them now, for the hints and
 * tooltips all over the app. "—" for a command without keys.
 */
export const shortcutText = derived(shortcuts, (all) => {
  const mac = isMac();
  return Object.fromEntries(Object.entries(all).map(([id, keys]) => [id, keys ? keysText(keys, mac) : "—"])) as Record<CommandId, string>;
});
