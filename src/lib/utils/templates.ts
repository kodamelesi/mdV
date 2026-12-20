/**
 * Filling in a template: the text a new note starts from. No Tauri, no DOM.
 *
 * `{{date}}` is the day (2026-12-20), `{{time}}` the time (14:05) and
 * `{{title}}` the note's name. `{{date:DD.MM.YYYY}}` and `{{time:HH.mm}}`
 * write them another way, from YYYY, YY, MM, DD, HH, mm and ss.
 */

const two = (n: number) => String(n).padStart(2, "0");

/** `when` written as `format` says: YYYY-MM-DD, HH:mm and the like. */
export function formatDate(when: Date, format: string): string {
  const parts: Record<string, string> = {
    YYYY: String(when.getFullYear()), YY: two(when.getFullYear() % 100), MM: two(when.getMonth() + 1), DD: two(when.getDate()),
    HH: two(when.getHours()), mm: two(when.getMinutes()), ss: two(when.getSeconds()),
  };
  return format.replace(/YYYY|YY|MM|DD|HH|mm|ss/g, (token) => parts[token]);
}

/** The day as a daily note is named: 2026-12-20. */
export const dayName = (when: Date) => formatDate(when, "YYYY-MM-DD");

/** `template` with its `{{...}}` fields filled in; an unknown field is left as it is. */
export function fillTemplate(template: string, title: string, when: Date): string {
  return template.replace(/\{\{\s*(date|time|title)\s*(?::([^}]*))?\}\}/gi, (_, field: string, format?: string) => {
    const name = field.toLowerCase();
    if (name === "title") return title;
    return formatDate(when, format?.trim() || (name === "date" ? "YYYY-MM-DD" : "HH:mm"));
  });
}

/**
 * `folder` and what is below it as one path, with the separator the folder
 * is written with. Empty parts are left out, so an unset sub-folder is the
 * folder itself.
 */
export function joinPath(folder: string, ...parts: string[]): string {
  const sep = folder.includes("\\") ? "\\" : "/";
  const below = parts.flatMap((p) => p.split(/[\\/]+/)).map((p) => p.trim()).filter((p) => p && p !== "." && p !== "..");
  return [folder.replace(/[\\/]+$/, ""), ...below].join(sep);
}
