<script lang="ts">
  import { tick } from "svelte";
  import { X, ZoomIn, ZoomOut, Maximize2, Download } from "@lucide/svelte";
  import { t } from "$lib/i18n";
  import { showToast } from "$lib/stores/toast";
  import { translate } from "$lib/i18n";
  import { exportName, saveExport, svgToPng, type SvgImage } from "$lib/utils/export";

  let { visible = $bindable(false), image = null, name = "diagram" }: {
    visible: boolean;
    /** The diagram, as `standaloneSvg` makes it. */
    image: SvgImage | null;
    /** The document's name, for the file names offered when saving. */
    name?: string;
  } = $props();

  let dialog: HTMLDialogElement;
  let stage = $state<HTMLDivElement>();
  let view = $state({ x: 0, y: 0, k: 1 });
  let drag: { x: number; y: number } | null = null;
  let busy = $state(false);
  const MIN = 0.1, MAX = 12;

  $effect(() => {
    if (visible && image) {
      dialog.showModal();
      tick().then(fit);
    } else dialog.close();
  });

  function fit() {
    if (!stage || !image) return;
    const { width, height } = stage.getBoundingClientRect();
    const k = Math.min((width - 48) / image.width, (height - 48) / image.height, 4);
    view = { k, x: (width - image.width * k) / 2, y: (height - image.height * k) / 2 };
  }

  /** Zoom by `factor`, keeping the point at (cx, cy) of the stage where it is. */
  function zoom(factor: number, cx?: number, cy?: number) {
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const px = cx ?? rect.width / 2, py = cy ?? rect.height / 2;
    const k = Math.min(MAX, Math.max(MIN, view.k * factor));
    const ratio = k / view.k;
    view = { k, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
  }

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const rect = stage!.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
  }

  function down(e: PointerEvent) {
    drag = { x: e.clientX - view.x, y: e.clientY - view.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (drag) view = { ...view, x: e.clientX - drag.x, y: e.clientY - drag.y };
  }

  function key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "+" || e.key === "=") zoom(1.25);
    else if (e.key === "-") zoom(0.8);
    else if (e.key === "0") fit();
  }

  async function saveAs(kind: "svg" | "png") {
    if (!image || busy) return;
    busy = true;
    try {
      const paper = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#ffffff";
      const bytes = kind === "svg" ? new TextEncoder().encode(image.text) : await svgToPng(image, paper);
      const path = await saveExport(`${exportName(name, "diagram")}-diagram.${kind}`, kind.toUpperCase(), kind, bytes);
      if (path) showToast(translate("diagram.saved", { name: path.split(/[\\/]/).pop() ?? path }));
    } catch (err) {
      showToast(translate("diagram.saveFailed", { err: String(err) }));
    } finally {
      busy = false;
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal diagram" aria-label={$t("diagram.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={key} onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible && image}
    <header>
      <h2>{$t("diagram.title")}</h2>
      <span class="percent">{Math.round(view.k * 100)}%</span>
      <button class="tool" onclick={() => zoom(0.8)} data-tip={$t("diagram.zoomOut")} aria-label={$t("diagram.zoomOut")}><ZoomOut size={16}/></button>
      <button class="tool" onclick={() => zoom(1.25)} data-tip={$t("diagram.zoomIn")} aria-label={$t("diagram.zoomIn")}><ZoomIn size={16}/></button>
      <button class="tool" onclick={fit} data-tip={$t("graph.fit")} aria-label={$t("graph.fit")}><Maximize2 size={16}/></button>
      <button class="save" disabled={busy} onclick={() => saveAs("svg")}><Download size={14}/>SVG</button>
      <button class="save" disabled={busy} onclick={() => saveAs("png")}><Download size={14}/>PNG</button>
      <button class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="stage" bind:this={stage} onwheel={wheel} onpointerdown={down} onpointermove={move}
      onpointerup={() => drag = null} onpointercancel={() => drag = null} ondblclick={fit}>
      <div class="sheet" style="width:{image.width}px;height:{image.height}px;transform:translate({view.x}px,{view.y}px) scale({view.k})">
        {@html image.text}
      </div>
    </div>
    <footer>{$t("diagram.hint")}</footer>
  {/if}
</dialog>

<style>
  dialog.diagram {width:min(1200px,95vw); height:min(820px,90dvh); overflow:hidden}
  dialog.diagram[open] {display:flex; flex-direction:column}
  header {display:flex; align-items:center; gap:6px; padding:13px 14px 12px 22px; border-bottom:1px solid var(--line)}
  h2 {flex:1; font:23px/1.2 Georgia,serif; margin:0; color:var(--ink)}
  .percent {min-width:46px; text-align:right; font-size:12px; color:var(--muted); font-variant-numeric:tabular-nums}
  .tool {display:flex; padding:7px; color:var(--muted); border-radius:9px; cursor:pointer}
  .tool:hover {background:var(--wash); color:var(--accent)}
  .save {display:flex; align-items:center; gap:5px; padding:6px 11px; border:1px solid var(--line); border-radius:9px;
    font-size:12.5px; font-weight:600; color:var(--ink); cursor:pointer}
  .save:hover:not(:disabled) {border-color:var(--accent); color:var(--accent)}
  .save:disabled {opacity:.5}
  .stage {flex:1; min-height:0; position:relative; overflow:hidden; background:var(--paper); cursor:grab; touch-action:none}
  .stage:active {cursor:grabbing}
  .sheet {position:absolute; left:0; top:0; transform-origin:0 0; user-select:none}
  .sheet :global(svg) {display:block; width:100%; height:100%; max-width:none !important}
  footer {padding:8px 22px; border-top:1px solid var(--line); font-size:12px; color:var(--muted)}
  button:focus-visible {outline:2px solid var(--accent); outline-offset:1px}
</style>
