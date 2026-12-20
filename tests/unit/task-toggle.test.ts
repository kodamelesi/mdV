import { describe, it, expect } from "vitest";
import { toggleTaskAt } from "../../src/lib/utils/task-toggle";

describe("ticking a task in the source", () => {
  const doc = "# List\n\n- [ ] one\n- [x] two\n  * [>] three\n> 1. [X] four\nplain [ ] text\n";

  it("ticks an empty box and a task under way, and clears a ticked one", () => {
    expect(toggleTaskAt(doc, 2)).toBe(doc.replace("- [ ] one", "- [x] one"));
    expect(toggleTaskAt(doc, 3)).toBe(doc.replace("- [x] two", "- [ ] two"));
    expect(toggleTaskAt(doc, 4)).toBe(doc.replace("* [>] three", "* [x] three"));
    expect(toggleTaskAt(doc, 5)).toBe(doc.replace("1. [X] four", "1. [ ] four"));
  });

  it("changes nothing but that one character, with Windows line ends too", () => {
    const windows = "- [ ] a\r\n- [ ] b\r\n";
    expect(toggleTaskAt(windows, 1)).toBe("- [ ] a\r\n- [x] b\r\n");
    expect(toggleTaskAt("- [ ] last", 0)).toBe("- [x] last");
  });

  it("refuses a line that is not a task, so a stale render writes nothing", () => {
    expect(toggleTaskAt(doc, 0)).toBeNull();
    expect(toggleTaskAt(doc, 6)).toBeNull();
    expect(toggleTaskAt(doc, 99)).toBeNull();
    expect(toggleTaskAt(doc, -1)).toBeNull();
  });
});
