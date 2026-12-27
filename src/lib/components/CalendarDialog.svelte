<script lang="ts">
  import { tick, untrack } from "svelte";
  import { ChevronLeft, ChevronRight, X } from "@lucide/svelte";
  import { t, locale } from "$lib/i18n";
  import { dayName } from "$lib/utils/templates";
  import { firstWeekday, monthDays } from "$lib/utils/calendar";

  /** A month to pick a day from: its daily note is opened, or made. */
  let { visible = $bindable(false), hasNote, onPick }: {
    visible: boolean;
    /** Whether the day has a note already. */
    hasNote: (day: Date) => Promise<boolean>;
    onPick: (day: Date) => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let grid = $state<HTMLElement>();
  /** The day the arrow keys are on; its month is the one shown. */
  let focus = $state(new Date());
  let noted = $state<string[]>([]);
  let run = 0;

  const first = $derived(firstWeekday($locale));
  const month = $derived(focus.getMonth());
  const days = $derived(monthDays(focus.getFullYear(), month, first));
  const title = $derived(new Intl.DateTimeFormat($locale, { month: "long", year: "numeric" }).format(focus));
  const weekdays = $derived(days.slice(0, 7).map((day) => new Intl.DateTimeFormat($locale, { weekday: "short" }).format(day)));
  const full = $derived(new Intl.DateTimeFormat($locale, { dateStyle: "full" }));
  const today = $derived(visible ? dayName(new Date()) : "");
  const shown = $derived(`${focus.getFullYear()}-${month}`);

  $effect(() => {
    if (visible) {
      dialog.showModal();
      untrack(() => void go(new Date()));
    } else dialog.close();
  });

  $effect(() => {
    void shown;
    if (!visible) return;
    const mine = ++run;
    const wanted = untrack(() => days);
    Promise.all(wanted.map(async (day) => ((await hasNote(day).catch(() => false)) ? dayName(day) : "")))
      .then((found) => { if (mine === run) noted = found.filter(Boolean); });
  });

  async function go(day: Date) {
    focus = day;
    await tick();
    grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }

  /** The same day `by` months on, or that month's last one. */
  const monthsOn = (by: number) => {
    const last = new Date(focus.getFullYear(), month + by + 1, 0).getDate();
    return new Date(focus.getFullYear(), month + by, Math.min(focus.getDate(), last));
  };

  function key(e: KeyboardEvent) {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key];
    if (step) void go(new Date(focus.getFullYear(), month, focus.getDate() + step));
    else if (e.key === "PageUp" || e.key === "PageDown") void go(monthsOn(e.key === "PageUp" ? -1 : 1));
    else if (e.key === "Home") void go(new Date());
    else return;
    e.preventDefault();
  }

  function pick(day: Date) {
    visible = false;
    onPick(day);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="md-modal calendar" aria-label={$t("calendar.title")} bind:this={dialog}
  oncancel={() => visible = false} onkeydown={e => e.stopPropagation()}
  onclick={e => { if (e.target === dialog) visible = false; }}>
  {#if visible}
    <header>
      <h2 aria-live="polite">{title}</h2>
      <button type="button" class="modal-x" onclick={() => focus = monthsOn(-1)} aria-label={$t("calendar.previous")} data-tip={$t("calendar.previous")}><ChevronLeft size={18}/></button>
      <button type="button" class="now" onclick={() => go(new Date())}>{$t("calendar.today")}</button>
      <button type="button" class="modal-x" onclick={() => focus = monthsOn(1)} aria-label={$t("calendar.next")} data-tip={$t("calendar.next")}><ChevronRight size={18}/></button>
      <button type="button" class="modal-x" onclick={() => visible = false} aria-label={$t("common.close")}><X size={17}/></button>
    </header>
    <div class="week" aria-hidden="true">{#each weekdays as name}<span>{name}</span>{/each}</div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="grid" bind:this={grid} onkeydown={key}>
      {#each days as day (dayName(day))}
        {@const id = dayName(day)}
        <button type="button" class:other={day.getMonth() !== month} class:today={id === today} class:noted={noted.includes(id)}
          tabindex={id === dayName(focus) ? 0 : -1} aria-current={id === today ? "date" : undefined}
          aria-label={noted.includes(id) ? `${full.format(day)}, ${$t("calendar.hasNote")}` : full.format(day)}
          onclick={() => pick(day)}>{day.getDate()}</button>
      {/each}
    </div>
    <p>{$t("calendar.hint")}</p>
  {/if}
</dialog>

<style>
  .calendar {width:min(372px,94vw);user-select:none}
  header {display:flex;align-items:center;gap:2px;padding:16px 12px 10px 22px}
  h2 {flex:1;font:21px/1.2 Georgia,serif;margin:0}
  .now {padding:6px 10px;border-radius:9px;color:var(--muted);font:500 12.5px "Segoe UI",sans-serif;cursor:pointer}
  .now:hover {background:var(--wash);color:var(--accent)}
  .week, .grid {display:grid;grid-template-columns:repeat(7,1fr);gap:3px;padding:0 18px}
  .week {padding-bottom:4px;font-size:11px;color:var(--muted);text-align:center}
  .grid button {position:relative;height:42px;border-radius:9px;color:var(--ink);font:14px "Segoe UI",sans-serif;cursor:pointer}
  .grid button:hover {background:var(--wash)}
  .grid .other {color:var(--muted);opacity:.6}
  .grid .today {box-shadow:inset 0 0 0 1.5px var(--accent);color:var(--accent);font-weight:700}
  .grid .noted::after {content:"";position:absolute;left:50%;bottom:6px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--accent)}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:1px}
  p {margin:10px 0 0;padding:11px 22px 14px;border-top:1px solid var(--line);font-size:12px;line-height:1.5;color:var(--muted)}
</style>
