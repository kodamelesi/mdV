<script lang="ts">
  /**
   * The tooltip of every element with a `data-tip`: its text, below it, or to
   * its right with `data-tip-side="right"`. Used all over the app in place of `title`, which the
   * system shows when it likes: not always, and not again after a click until
   * the pointer has left. There is one of these, in +page.svelte.
   */
  import { onDestroy, tick } from "svelte";

  const DELAY = 300;
  let panel: HTMLDivElement;
  let text = $state("");
  /** What the pointer is on: its tooltip shows, or is about to. */
  let owner: HTMLElement | null = null;
  /** Where the pointer is. */
  let px = 0, py = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function hide() {
    clearTimeout(timer);
    owner = null;
    if (panel?.matches(":popover-open")) panel.hidePopover();
  }

  async function show(el: HTMLElement) {
    text = el.dataset.tip ?? "";
    await tick();
    if (owner !== el || !el.isConnected || !text) return;
    panel.showPopover();
    const at = el.getBoundingClientRect(), box = panel.getBoundingClientRect(), gap = 6;
    const right = el.dataset.tipSide === "right";
    // On something wide (a row) or tall (a divider), near the pointer instead.
    const middle = at.width > 240 ? px : at.left + at.width / 2;
    const tall = at.height > 120;
    const x = right ? at.right + gap + 2 : middle - box.width / 2;
    let y = right ? at.top + (at.height - box.height) / 2 : tall ? py + 20 : at.bottom + gap;
    if (!right && y + box.height > innerHeight - 8) y = (tall ? py - 6 : at.top) - box.height - gap;
    panel.style.left = `${Math.max(8, Math.min(x, innerWidth - box.width - 8))}px`;
    panel.style.top = `${Math.max(8, Math.min(y, innerHeight - box.height - 8))}px`;
  }

  // Moves, not only the pointer's arrival: after a click has hidden the
  // tooltip, moving on the same button brings it back.
  function moved(e: PointerEvent) {
    px = e.clientX; py = e.clientY;
    if (e.pointerType === "touch" || e.buttons) return hide();
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tip]") : null;
    if (el === owner) return;
    hide();
    if (!el) return;
    owner = el;
    timer = setTimeout(() => void show(el), DELAY);
  }

  onDestroy(() => clearTimeout(timer));
</script>

<svelte:window onpointermovecapture={moved} onpointerdowncapture={hide} onkeydowncapture={hide} onwheelcapture={hide} onblur={hide}
  onresize={hide} onpointeroutcapture={(e) => { if (!e.relatedTarget) hide(); }}/>

<div class="tooltip" popover="manual" role="tooltip" bind:this={panel}><span>{text}</span></div>

<style>
  .tooltip {position:fixed;inset:auto;margin:0;padding:5px 9px;border:0;border-radius:6px;background:var(--ink);color:var(--paper);
    font-size:12px;line-height:1.35;width:max-content;max-width:min(480px,calc(100vw - 16px));overflow-wrap:anywhere;white-space:pre-line;
    box-shadow:0 3px 12px #0003;pointer-events:none;user-select:none}
  /* Long ones (release notes, a prompt) are cut. */
  span {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:12;line-clamp:12;overflow:hidden}
  @media print {.tooltip{display:none}}
</style>
