/** The days of a month laid out in weeks, for the daily note calendar. No DOM. */

/** The first day of the week in `locale`, 0 for Sunday; Monday when the browser does not say. */
export function firstWeekday(locale: string): number {
  try {
    const info = new Intl.Locale(locale).maximize() as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}

/** Whole weeks that hold `month` (from 0) of `year`, each starting on `first`. */
export function monthDays(year: number, month: number, first: number): Date[] {
  const lead = (new Date(year, month, 1).getDay() - first + 7) % 7;
  const count = Math.ceil((lead + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, i) => new Date(year, month, 1 - lead + i));
}
