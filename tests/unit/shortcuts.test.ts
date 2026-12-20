import { describe, it, expect } from "vitest";
import { COMMANDS, FIXED, assign, bindingOf, commandFor, keyCaps, refusal, reset, resolve } from "../../src/lib/shortcuts";

const press = (key: string, code: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}) =>
  ({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

describe("a key press as a shortcut", () => {
  it("names letters by the physical key, so every keyboard layout agrees", () => {
    expect(bindingOf(press("g", "KeyG", { ctrlKey: true, shiftKey: true }))).toBe("Ctrl+Shift+G");
    // A Turkish keyboard reports "ı" for the I key.
    expect(bindingOf(press("ı", "KeyI", { ctrlKey: true }))).toBe("Ctrl+I");
    expect(bindingOf(press("s", "KeyS", { metaKey: true }))).toBe("Ctrl+S");
  });

  it("reads + and = as one key, and names the others as they are shown", () => {
    expect(bindingOf(press("+", "Equal", { ctrlKey: true, shiftKey: true }))).toBe("Ctrl+=");
    expect(bindingOf(press("=", "Equal", { ctrlKey: true }))).toBe("Ctrl+=");
    expect(bindingOf(press("-", "Minus", { ctrlKey: true }))).toBe("Ctrl+-");
    expect(bindingOf(press("0", "Digit0", { ctrlKey: true }))).toBe("Ctrl+0");
    expect(bindingOf(press(",", "Comma", { ctrlKey: true }))).toBe("Ctrl+,");
    expect(bindingOf(press("Tab", "Tab", { ctrlKey: true, shiftKey: true }))).toBe("Ctrl+Shift+Tab");
    expect(bindingOf(press("F1", "F1"))).toBe("F1");
    expect(bindingOf(press("ArrowUp", "ArrowUp", { altKey: true }))).toBe("Alt+Up");
  });

  it("is nothing while only a modifier is down", () => {
    expect(bindingOf(press("Control", "ControlLeft", { ctrlKey: true }))).toBe("");
    expect(bindingOf(press("Shift", "ShiftLeft", { shiftKey: true }))).toBe("");
  });
});

describe("the shortcut list", () => {
  it("gives every command its own keys, none of them reserved", () => {
    const keys = COMMANDS.map((c) => c.keys).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(refusal(k), k).toBeNull();
    expect(new Set(COMMANDS.map((c) => c.id)).size).toBe(COMMANDS.length);
  });

  it("never gives a command the keys of a fixed shortcut", () => {
    const fixed = new Set(FIXED.flatMap((f) => f.keys));
    for (const command of COMMANDS) expect(fixed.has(command.keys), command.keys).toBe(false);
  });

  it("finds the command a key press asks for", () => {
    const bound = resolve({});
    expect(commandFor(press("h", "KeyH", { ctrlKey: true, shiftKey: true }), bound)).toBe("folder_search");
    expect(commandFor(press("o", "KeyO", { ctrlKey: true }), bound)).toBe("open");
    expect(commandFor(press("+", "Equal", { ctrlKey: true, shiftKey: true }), bound)).toBe("zoom_in");
    expect(commandFor(press("j", "KeyJ"), bound)).toBeNull();
    expect(commandFor(press("Control", "ControlLeft", { ctrlKey: true }), bound)).toBeNull();
  });
});

describe("changing a shortcut", () => {
  it("refuses keys that would fire while typing, and the ones editing needs", () => {
    expect(refusal("G")).toBe("modifier");
    expect(refusal("Shift+G")).toBe("modifier");
    expect(refusal("Ctrl+C")).toBe("reserved");
    expect(refusal("Ctrl+B")).toBe("reserved");
    expect(refusal("Ctrl+3")).toBe("reserved");
    expect(refusal("Ctrl+Enter")).toBe("reserved");
    expect(refusal("F5")).toBeNull();
    expect(refusal("Alt+G")).toBeNull();
    expect(refusal("Ctrl+Alt+Shift+G")).toBeNull();
  });

  it("moves the keys to the new command and takes them from the one that had them", () => {
    const { overrides, taken } = assign({}, "graph", "Ctrl+O");
    expect(taken).toBe("open");
    const bound = resolve(overrides);
    expect(bound.graph).toBe("Ctrl+O");
    expect(bound.open).toBe("");
    expect(commandFor(press("o", "KeyO", { ctrlKey: true }), bound)).toBe("graph");
    expect(commandFor(press("g", "KeyG", { ctrlKey: true, shiftKey: true }), bound)).toBeNull();
  });

  it("keeps only what differs from the defaults", () => {
    const changed = assign({}, "graph", "Alt+G").overrides;
    expect(changed).toEqual({ graph: "Alt+G" });
    expect(assign(changed, "graph", "Ctrl+Shift+G").overrides).toEqual({});
    expect(assign({}, "graph", "").overrides).toEqual({ graph: "" });
  });

  it("puts a command back on its own keys, taking them from whoever has them now", () => {
    const moved = assign({}, "zen", "Ctrl+Shift+G").overrides; // graph loses its keys
    const back = reset(moved, "graph");
    expect(back.taken).toBe("zen");
    expect(resolve(back.overrides).graph).toBe("Ctrl+Shift+G");
    expect(resolve(back.overrides).zen).toBe("");
  });

  it("cuts keys into caps for drawing", () => {
    expect(keyCaps("Ctrl+Shift+G")).toEqual(["Ctrl", "Shift", "G"]);
    expect(keyCaps("Ctrl+=")).toEqual(["Ctrl", "="]);
    expect(keyCaps("F1")).toEqual(["F1"]);
    expect(keyCaps("")).toEqual([]);
  });
});
