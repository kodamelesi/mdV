<script lang="ts" generics="T extends string">
  import { ChevronDown, Check } from "@lucide/svelte";

  // A drop-down in the app's own surface (the shared .context-panel from
  // app.css) instead of the system's <select> list, which can't be styled.
  type Option = { value: T; label: string; detail?: string };
  let { value, options, onchange, id, label }: {
    value: T; options: Option[]; onchange: (value: T) => void;
    /** For a `<label for>` elsewhere on the page. */
    id?: string;
    /** Accessible name when no `<label>` wraps or points at the control. */
    label?: string;
  } = $props();

  const uid = $props.id();
  let trigger: HTMLButtonElement;
  let panel: HTMLDivElement;
  let open = $state(false);
  // A press on the wrapping <label> closes the list and then clicks the
  // trigger for us; without this that click would open it again. The label's
  // click on the trigger comes right after the real click has been dispatched,
  // so the flag is cleared a tick later.
  let closedByLabel = false;
  const current = $derived(options.find((o) => o.value === value));

  const items = () => Array.from(panel.querySelectorAll<HTMLButtonElement>("button"));

  function place() {
    const r = trigger.getBoundingClientRect();
    panel.style.minWidth = Math.max(r.width, 150) + "px";
    panel.style.maxHeight = "";
    const below = innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = panel.offsetHeight > below && above > below;
    panel.style.maxHeight = Math.min(340, up ? above : below) + "px";
    // Line up with the trigger's outer edge: its right one in the right half of the window.
    const left = r.left + r.width / 2 > innerWidth / 2 ? r.right - panel.offsetWidth : r.left;
    panel.style.left = Math.max(8, Math.min(left, innerWidth - panel.offsetWidth - 8)) + "px";
    panel.style.top = (up ? r.top - panel.offsetHeight - 5 : r.bottom + 5) + "px";
  }

  function show() {
    panel.showPopover();
    open = true;
    place();
    const chosen = panel.querySelector<HTMLButtonElement>('[aria-selected="true"]') ?? items()[0];
    chosen?.scrollIntoView({ block: "nearest" });
    chosen?.focus({ preventScroll: true });
  }

  function close(refocus = false) {
    if (!open) return;
    panel.hidePopover();
    open = false;
    if (refocus) trigger.focus({ preventScroll: true });
  }

  function toggle() {
    if (closedByLabel) { closedByLabel = false; return; }
    if (open) close(true); else show();
  }

  function choose(option: Option) {
    close(true);
    if (option.value !== value) onchange(option.value);
  }

  function triggerKeys(e: KeyboardEvent) {
    if (open || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    show();
  }

  function listKeys(e: KeyboardEvent) {
    const buttons = items();
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    switch (e.key) {
      case "Escape": case "Tab": close(true); break;
      case "ArrowDown": next = (i + 1) % buttons.length; break;
      case "ArrowUp": next = (i + buttons.length - 1) % buttons.length; break;
      case "Home": next = 0; break;
      case "End": next = buttons.length - 1; break;
      default: {
        // Type a letter to jump to the next option that starts with it.
        if (e.key.length !== 1 || e.key === " " || e.ctrlKey || e.metaKey || e.altKey) return;
        const letter = e.key.toLocaleLowerCase();
        const order = [...buttons.slice(i + 1), ...buttons.slice(0, i + 1)];
        next = buttons.indexOf(order.find((b) => b.textContent?.trim().toLocaleLowerCase().startsWith(letter))!);
        if (next < 0) return;
      }
    }
    // Esc must not also close the dialog the control sits in.
    e.preventDefault();
    e.stopPropagation();
    buttons[next]?.focus();
  }

  function outside(e: Event) {
    if (!open || !(e.target instanceof Node) || panel.contains(e.target) || trigger.contains(e.target)) return;
    closedByLabel = e.type === "pointerdown" && !!trigger.closest("label")?.contains(e.target);
    close();
  }
</script>

<svelte:window onpointerdowncapture={outside} onwheelcapture={outside} onclick={() => setTimeout(() => (closedByLabel = false))}
  onblur={() => close()} onresize={() => close()}/>

<button bind:this={trigger} type="button" class="md-select" class:open {id} role="combobox"
  aria-haspopup="listbox" aria-expanded={open} aria-controls="{uid}-list" aria-label={label}
  onclick={toggle} onkeydown={triggerKeys}>
  <span>{current?.label ?? ""}</span><ChevronDown size={14} strokeWidth={2.25}/>
</button>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={panel} popover="manual" id="{uid}-list" class="context-panel" role="listbox" tabindex="-1"
  onkeydown={listKeys} onclick={(e) => { if (e.target === panel) e.preventDefault(); }}>
  {#each options as option (option.value)}
    <button type="button" class="dropdown-item" role="option" aria-selected={option.value === value}
      onclick={() => choose(option)}>
      {option.label}
      {#if option.detail}<span class="detail">{option.detail}</span>{/if}
      <span class="tick">{#if option.value === value}<Check size={15}/>{/if}</span>
    </button>
  {/each}
</div>

<style>
  .md-select {
    display:inline-flex;align-items:center;justify-content:space-between;gap:10px;min-width:100px;
    padding:7px 10px 7px 11px;border:1px solid var(--line);border-radius:9px;background:var(--desk);
    color:var(--ink);font:500 13px/1.45 "Segoe UI",sans-serif;text-align:left;cursor:pointer;
    transition:border-color .12s,box-shadow .12s;
  }
  .md-select span {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .md-select :global(svg) {flex:none;color:var(--muted);transition:transform .15s}
  .md-select:hover {box-shadow:0 0 0 2px var(--line)}
  .md-select.open {border-color:var(--accent)}
  .md-select.open :global(svg) {transform:rotate(180deg);color:var(--accent)}
  .md-select:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
  .context-panel {min-width:0}
  .dropdown-item[aria-selected=true] {color:var(--accent);font-weight:600}
  .detail {margin-left:auto;padding-left:16px;color:var(--muted);font-size:12px;font-weight:400}
  .tick {display:flex;flex:none;width:15px;margin-left:auto}
  .detail + .tick {margin-left:0}
</style>
