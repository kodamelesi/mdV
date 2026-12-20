import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { NOTE_LANGUAGES, RELEASES, notesFor, whatsNewDue } from "../../src/lib/changelog";

const current: string = JSON.parse(readFileSync(resolve(__dirname, "../../package.json"), "utf8")).version;
const parts = (v: string) => v.split(".").map(Number);
const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

describe("the What's new list", () => {
  it("starts with the version being built, so a release cannot ship without its notes", () => {
    expect(RELEASES[0].version).toBe(current);
  });

  it("runs from the newest release to the oldest, each with a date and the same notes in every language", () => {
    RELEASES.forEach((release, i) => {
      expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(release.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(release.notes.en.length).toBeGreaterThan(0);
      for (const language of NOTE_LANGUAGES) {
        expect(release.notes[language], `${release.version} ${language}`).toHaveLength(release.notes.en.length);
        for (const note of release.notes[language]) expect(note.trim().length).toBeGreaterThan(10);
      }
      if (i) expect(newer(RELEASES[i - 1].version, release.version)).toBe(true);
    });
  });

  it("has notes for every language the interface has", () => {
    const locales = readdirSync(resolve(__dirname, "../../src/lib/i18n/locales")).map((f) => f.replace(/\.json$/, ""));
    expect([...NOTE_LANGUAGES].sort()).toEqual(locales.sort());
  });

  it("reads the notes in the interface language, and English in one it does not know", () => {
    for (const language of NOTE_LANGUAGES) expect(notesFor(RELEASES[0], language)).toBe(RELEASES[0].notes[language]);
    expect(notesFor(RELEASES[0], "zh-cn")).toBe(RELEASES[0].notes["zh-CN"]);
    expect(notesFor(RELEASES[0], "de-AT")).toBe(RELEASES[0].notes.de);
    expect(notesFor(RELEASES[0], "ja")).toBe(RELEASES[0].notes.en);
  });
});

describe("opening What's new by itself", () => {
  let store: Record<string, string>;
  beforeEach(() => {
    store = {};
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
    });
  });

  it("happens once after an update", () => {
    store.mdviewer_seen_version = "0.8.3";
    expect(whatsNewDue(current, false)).toBe(true);
    expect(whatsNewDue(current, false)).toBe(false);
  });

  it("happens for a copy updated from a version older than this window", () => {
    expect(whatsNewDue(current, false)).toBe(true);
    expect(store.mdviewer_seen_version).toBe(current);
  });

  it("does not happen on the first launch of a fresh install, then or later", () => {
    expect(whatsNewDue(current, true)).toBe(false);
    expect(whatsNewDue(current, false)).toBe(false);
  });

  it("does not happen for a version without notes, or without a version or storage", () => {
    expect(whatsNewDue("0.0.0-e2e", false)).toBe(false);
    expect(whatsNewDue("", false)).toBe(false);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("denied"); } });
    expect(whatsNewDue(current, false)).toBe(false);
  });
});
