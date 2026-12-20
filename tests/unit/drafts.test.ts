import { describe, it, expect, beforeEach } from "vitest";
import { clearDrafts, hashText, MAX_DRAFT, readDrafts, writeDrafts } from "../../src/lib/utils/drafts";

const draft = (path: string, text: string) => ({ path, name: path.split("/").pop()!, text, base: hashText("") });

// The tests run in Node: a small stand-in for the web view's localStorage.
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
  clear: () => store.clear(),
};

describe("drafts", () => {
  beforeEach(() => store.clear());

  it("keeps what was written, and only that", () => {
    writeDrafts([draft("/a.md", "one"), draft("/b.md", "two")]);
    expect(readDrafts().map((d) => d.text)).toEqual(["one", "two"]);
    writeDrafts([draft("/b.md", "three")]);
    expect(readDrafts()).toEqual([draft("/b.md", "three")]);
    clearDrafts();
    expect(readDrafts()).toEqual([]);
    expect(localStorage.getItem("mdv.drafts")).toBeNull();
  });

  it("leaves out a text that is too long, and says so", () => {
    expect(writeDrafts([draft("/a.md", "x".repeat(MAX_DRAFT + 1)), draft("/b.md", "ok")])).toBe(false);
    expect(readDrafts().map((d) => d.path)).toEqual(["/b.md"]);
  });

  it("reads nothing from what is not a list of drafts", () => {
    localStorage.setItem("mdv.drafts", "{broken");
    expect(readDrafts()).toEqual([]);
    localStorage.setItem("mdv.drafts", JSON.stringify([{ path: "/a.md" }, draft("/b.md", "t")]));
    expect(readDrafts().map((d) => d.path)).toEqual(["/b.md"]);
  });

  it("tells texts apart by their fingerprint", () => {
    expect(hashText("abc")).toBe(hashText("abc"));
    expect(hashText("abc")).not.toBe(hashText("abd"));
    expect(hashText("")).toBe("0:" + (5381).toString(36));
  });
});
