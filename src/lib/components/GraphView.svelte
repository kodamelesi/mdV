<script lang="ts">
  import { tick, untrack } from "svelte";
  import { X, Search, Maximize2, RefreshCw } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { graphRoot, scanDocumentLinks } from "$lib/tauri/links";
  import { key } from "$lib/stores/workspace";
  import { stripVerbatimPrefix } from "$lib/utils/path";
  import { hasTag, tagCounts,
    buildGraph, seedBodies, stepLayout, nodeRadius,
    type Body, type DocumentGraph,
  } from "$lib/utils/doc-graph";

  let { visible = $bindable(false), currentPath, onOpen }: {
    visible: boolean;
    /** The document on screen: marked in the graph, and it picks the folder. */
    currentPath: string;
    onOpen: (path: string) => void;
  } = $props();

  /** Kept in step with MAX_GRAPH_FILES in src-tauri/src/commands.rs. */
  const MAX_FILES = 1500;

  let dialog: HTMLDialogElement;
  let stage = $state<HTMLDivElement>();
  let canvas = $state<HTMLCanvasElement>();
  let root = $state("");
  let status = $state<"loading" | "ready" | "empty" | "noFolder" | "failed">("loading");
  let truncated = $state(false);
  let graph = $state.raw<DocumentGraph>({ nodes: [], edges: [] });
  let query = $state("");
  let hovered = $state(-1);

  // Not reactive: these change every frame and are only read when drawing.
  let bodies: Body[] = [];
  let alpha = 0;
  let frame = 0;
  let view = { k: 1, x: 0, y: 0 };
  let size = { w: 0, h: 0 };
  /** True once the user has moved or zoomed: the view is then left alone. */
  let touched = false;
  let drag: { node: number; x: number; y: number; moved: boolean } | null = null;

  const current = $derived(currentPath ? graph.nodes.findIndex((n) => key(n.path) === key(currentPath)) : -1);
  const matches = $derived.by(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return null;
    const found = new Set<number>();
    // `#tag` finds the documents with that tag; anything else, by name.
    graph.nodes.forEach((n, i) => {
      if (q.startsWith("#") ? hasTag(n.tags, q) : n.label.toLocaleLowerCase().includes(q)) found.add(i);
    });
    return found;
  });
  const tags = $derived(tagCounts(graph.nodes).slice(0, 14));

  $effect(() => {
    if (visible) {
      dialog.showModal();
      untrack(() => void load());
    } else {
      dialog.close();
      cancelAnimationFrame(frame);
      query = "";
    }
  });
  // Redraw when what is highlighted changes.
  $effect(() => { void hovered; void matches; void current; untrack(draw); });

  async function load() {
    cancelAnimationFrame(frame);
    hovered = -1;
    root = graphRoot(currentPath);
    if (!root) { status = "noFolder"; return; }
    status = "loading";
    try {
      const scan = await scanDocumentLinks(root);
      if (!visible) return;
      truncated = scan.truncated;
      graph = buildGraph(scan.files);
    } catch {
      status = "failed";
      return;
    }
    if (!graph.nodes.length) { status = "empty"; return; }
    status = "ready";
    bodies = seedBodies(graph.nodes.length);
    alpha = 1;
    touched = false;
    // Settle most of the way before the first paint, so the graph does not
    // open as a knot that then unfolds. A big folder gets a time limit.
    const until = performance.now() + 250;
    while (alpha > 0.08 && performance.now() < until) advance();
    await tick();
    dialog.querySelector("input")?.focus();
    resize();
    fit();
    run();
  }

  function advance() {
    stepLayout(bodies, graph, alpha);
    alpha *= 0.985;
  }
  function run() {
    cancelAnimationFrame(frame);
    const loop = () => {
      if (!visible) return;
      if (alpha > 0.01 || drag) {
        advance();
        if (drag && alpha < 0.25) alpha = 0.25;
        if (!touched) fit();
        draw();
        frame = requestAnimationFrame(loop);
      } else draw();
    };
    frame = requestAnimationFrame(loop);
  }

  function resize() {
    if (!canvas || !stage) return;
    const ratio = window.devicePixelRatio || 1;
    size = { w: stage.clientWidth, h: stage.clientHeight };
    canvas.width = Math.round(size.w * ratio);
    canvas.height = Math.round(size.h * ratio);
    draw();
  }
  $effect(() => {
    if (!stage) return;
    const observer = new ResizeObserver(() => { resize(); if (!touched) fit(); });
    observer.observe(stage);
    return () => observer.disconnect();
  });

  /** Scale and centre the graph in the window. */
  function fit() {
    if (!bodies.length || !size.w) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of bodies) {
      x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x);
      y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y);
    }
    const pad = 56;
    const k = Math.min((size.w - pad * 2) / Math.max(x1 - x0, 1), (size.h - pad * 2) / Math.max(y1 - y0, 1), 1.6);
    view = { k: Math.max(k, 0.05), x: 0, y: 0 };
    view.x = size.w / 2 - ((x0 + x1) / 2) * view.k;
    view.y = size.h / 2 - ((y0 + y1) / 2) * view.k;
    draw();
  }

  function draw() {
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas || status !== "ready") return;
    const css = getComputedStyle(canvas);
    const color = (name: string) => css.getPropertyValue(name).trim();
    const ink = color("--ink"), muted = color("--muted"), accent = color("--accent"),
      rust = color("--rust"), paper = color("--paper");
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.translate(view.x, view.y);
    ctx.scale(view.k, view.k);

    // What is in focus: the document under the pointer with its neighbours,
    // else the documents the search finds.
    const focus = hovered >= 0 ? new Set([hovered, ...graph.nodes[hovered].neighbours]) : matches;
    const lit = (i: number) => !focus || focus.has(i);

    ctx.lineWidth = 1 / view.k;
    ctx.strokeStyle = muted;
    ctx.globalAlpha = focus ? 0.1 : 0.32;
    ctx.beginPath();
    for (const [a, b] of graph.edges) {
      if (hovered >= 0 && (a === hovered || b === hovered)) continue;
      ctx.moveTo(bodies[a].x, bodies[a].y);
      ctx.lineTo(bodies[b].x, bodies[b].y);
    }
    ctx.stroke();
    if (hovered >= 0) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6 / view.k;
      ctx.beginPath();
      for (const b of graph.nodes[hovered].neighbours) {
        ctx.moveTo(bodies[hovered].x, bodies[hovered].y);
        ctx.lineTo(bodies[b].x, bodies[b].y);
      }
      ctx.stroke();
    }

    graph.nodes.forEach((node, i) => {
      const b = bodies[i];
      const r = nodeRadius(node);
      ctx.globalAlpha = lit(i) ? 1 : 0.16;
      ctx.fillStyle = i === current ? rust : node.neighbours.length ? accent : muted;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (i === current || i === hovered) {
        ctx.strokeStyle = i === current ? rust : accent;
        ctx.lineWidth = 1.5 / view.k;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r + 3.5 / view.k, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Names: all of them once zoomed in far enough to read, else only the
    // ones in focus, the open document and the best connected.
    const fade = Math.min(Math.max((view.k - 0.45) / 0.3, 0), 1);
    const hub = Math.max(6, graph.nodes.length / 40);
    ctx.font = `${12 / view.k}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    graph.nodes.forEach((node, i) => {
      const always = i === current || (focus?.has(i) ?? false) || node.neighbours.length >= hub;
      const opacity = !lit(i) ? 0 : always ? 1 : fade;
      if (opacity < 0.05) return;
      const b = bodies[i];
      const y = b.y + nodeRadius(node) + 4 / view.k;
      ctx.globalAlpha = opacity;
      ctx.lineWidth = 3 / view.k;
      ctx.strokeStyle = paper;
      ctx.strokeText(node.label, b.x, y);
      ctx.fillStyle = i === current ? rust : i === hovered ? accent : ink;
      ctx.fillText(node.label, b.x, y);
    });
    ctx.globalAlpha = 1;
  }

  // --- Pointer ---------------------------------------------------------------

  function toGraph(e: { clientX: number; clientY: number }) {
    const box = canvas!.getBoundingClientRect();
    return { x: (e.clientX - box.left - view.x) / view.k, y: (e.clientY - box.top - view.y) / view.k };
  }
  function nodeAt(e: PointerEvent): number {
    const p = toGraph(e);
    let best = -1, bestD = Infinity;
    graph.nodes.forEach((node, i) => {
      const d = Math.hypot(bodies[i].x - p.x, bodies[i].y - p.y);
      if (d <= nodeRadius(node) + 5 / view.k && d < bestD) { best = i; bestD = d; }
    });
    return best;
  }
  function pointerDown(e: PointerEvent) {
    if (e.button !== 0 || status !== "ready") return;
    canvas!.setPointerCapture(e.pointerId);
    drag = { node: nodeAt(e), x: e.clientX, y: e.clientY, moved: false };
  }
  function pointerMove(e: PointerEvent) {
    if (status !== "ready") return;
    if (!drag) { hovered = nodeAt(e); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    touched = true;
    if (drag.node >= 0) {
      const b = bodies[drag.node];
      b.fixed = true;
      b.x += dx / view.k;
      b.y += dy / view.k;
      if (alpha < 0.25) { alpha = 0.25; run(); }
    } else {
      view.x += dx;
      view.y += dy;
    }
    draw();
  }
  function pointerUp(e: PointerEvent) {
    if (!drag) return;
    const { node, moved } = drag;
    drag = null;
    if (node >= 0) bodies[node].fixed = false;
    if (!moved && node >= 0 && e.type === "pointerup") open(node);
  }
  function wheel(e: WheelEvent) {
    if (status !== "ready") return;
    e.preventDefault();
    e.stopPropagation();
    const box = canvas!.getBoundingClientRect();
    const px = e.clientX - box.left, py = e.clientY - box.top;
    const k = Math.min(Math.max(view.k * Math.exp(-e.deltaY * 0.0016), 0.05), 6);
    view.x = px - ((px - view.x) / view.k) * k;
    view.y = py - ((py - view.y) / view.k) * k;
    view.k = k;
    touched = true;
    draw();
  }

  function open(index: number) {
    const path = graph.nodes[index].path;
    visible = false;
    onOpen(path);
  }
  function searchKey(e: KeyboardEvent) {
    if (e.key !== "Enter" || !matches?.size) return;
    e.preventDefault();
    // The best match: a name that starts with what was typed, then the shortest.
    const q = query.trim().toLocaleLowerCase();
    const rank = (i: number) => (graph.nodes[i].label.toLocaleLowerCase().startsWith(q) ? 0 : 1e6) + graph.nodes[i].label.length;
    open([...matches].sort((a, b) => rank(a) - rank(b))[0]);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal graph" aria-label={$t("graph.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <div class="heading">
        <h2>{$t("graph.title")}</h2>
        {#if root}
          <p title={stripVerbatimPrefix(root)}>
            <span class="folder">{stripVerbatimPrefix(root)}</span>
            {#if status === "ready"}
              <span class="count">{$t("graph.count", { docs: graph.nodes.length, links: graph.edges.length })}</span>
            {/if}
          </p>
        {/if}
      </div>
      {#if status === "ready"}
        <label class="search">
          <Search size={15}/>
          <!-- svelte-ignore a11y_autofocus -->
          <input type="search" bind:value={query} onkeydown={searchKey} placeholder={$t("graph.filter")}
            aria-label={$t("graph.filter")} autofocus spellcheck="false"/>
        </label>
        <button class="tool" onclick={() => { touched = false; fit(); }} title={$t("graph.fit")} aria-label={$t("graph.fit")}><Maximize2 size={16}/></button>
      {/if}
      {#if root}
        <button class="tool" onclick={load} title={$t("graph.refresh")} aria-label={$t("graph.refresh")}><RefreshCw size={16}/></button>
      {/if}
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    <div class="stage" bind:this={stage}>
      {#if status === "ready"}
        <canvas bind:this={canvas} class:pointing={hovered >= 0} aria-label={$t("graph.canvas")}
          onpointerdown={pointerDown} onpointermove={pointerMove} onpointerup={pointerUp}
          onpointercancel={pointerUp} onpointerleave={() => { if (!drag) hovered = -1; }} onwheel={wheel}></canvas>
      {:else}
        <p class="message" role="status">{$t(`graph.${status}`)}</p>
      {/if}
    </div>
    {#if status === "ready" && tags.length}
      <div class="tags" role="group" aria-label={$t("graph.tags")}>
        {#each tags as item (item.tag)}
          {@const on = query.trim().toLocaleLowerCase() === "#" + item.tag}
          <button class="tag" aria-pressed={on} onclick={() => { query = on ? "" : "#" + item.tag; }}>
            #{item.tag}<span>{item.count}</span>
          </button>
        {/each}
      </div>
    {/if}
    {#if status === "ready"}
      <footer>
        <span>{$t("graph.hint")}</span>
        {#if truncated}<span class="warn">{$t("graph.truncated", { max: MAX_FILES })}</span>{/if}
      </footer>
    {/if}
  {/if}
</dialog>

<style>
  .graph {width:min(1100px,94vw);height:min(760px,88dvh);overflow:hidden}
  .graph[open] {display:flex;flex-direction:column}
  header {display:flex;align-items:center;gap:8px;padding:14px 14px 12px 20px;border-bottom:1px solid var(--line)}
  .heading {flex:1;min-width:0}
  h2 {font:23px/1.2 Georgia,serif;margin:0}
  header p {display:flex;gap:10px;margin:2px 0 0;font-size:12px;color:var(--muted)}
  .folder {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .count {flex:none;color:var(--accent);font-weight:500}
  .search {display:flex;align-items:center;gap:7px;width:210px;padding:0 10px;height:32px;border:1px solid var(--line);
    border-radius:9px;background:var(--desk);color:var(--muted);transition:border-color .12s}
  .search:focus-within {border-color:var(--accent)}
  .search input {flex:1;min-width:0;border:none;outline:none;background:none;color:var(--ink);font:13px "Segoe UI",sans-serif}
  .search input::placeholder {color:var(--muted)}
  .search input::-webkit-search-cancel-button {display:none}
  .tool {display:flex;padding:7px;color:var(--muted);border-radius:9px;cursor:pointer}
  .tool:hover {background:var(--wash);color:var(--accent)}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  .stage {flex:1;min-height:0;position:relative;background:var(--desk)}
  canvas {position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}
  canvas:active {cursor:grabbing}
  canvas.pointing {cursor:pointer}
  .message {position:absolute;inset:0;display:flex;align-items:center;justify-content:center;margin:0;padding:0 15%;
    text-align:center;color:var(--muted);font-size:14px;line-height:1.6}
  .tags {display:flex;gap:6px;padding:8px 20px;border-top:1px solid var(--line);overflow-x:auto;scrollbar-width:none}
  .tag {flex:none;display:flex;align-items:center;gap:6px;padding:3px 10px;border:1px solid var(--line);border-radius:20px;
    font-size:12px;color:var(--ink);cursor:pointer}
  .tag span {color:var(--muted);font-size:11px}
  .tag:hover {border-color:var(--accent);color:var(--accent)}
  .tag[aria-pressed="true"] {background:var(--wash);border-color:var(--accent);color:var(--accent);font-weight:600}
  footer {display:flex;justify-content:space-between;gap:16px;padding:9px 20px;border-top:1px solid var(--line);
    font-size:12px;color:var(--muted)}
  .warn {color:var(--rust)}
</style>
