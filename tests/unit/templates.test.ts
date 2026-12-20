import { describe, it, expect } from "vitest";
import { dayName, fillTemplate, formatDate, joinPath } from "../../src/lib/utils/templates";

const when = new Date(2026, 11, 5, 9, 7, 3);

describe("formatDate", () => {
  it("writes a date the way the format says", () => {
    expect(dayName(when)).toBe("2026-12-05");
    expect(formatDate(when, "DD.MM.YY HH:mm:ss")).toBe("05.12.26 09:07:03");
    expect(formatDate(when, "YYYY/MM")).toBe("2026/12");
  });
});

describe("fillTemplate", () => {
  it("fills in the date, the time and the title", () => {
    expect(fillTemplate("# {{title}}\n\n{{date}} {{time}}", "Plan", when)).toBe("# Plan\n\n2026-12-05 09:07");
  });

  it("takes a format, spaces and any case", () => {
    expect(fillTemplate("{{date:DD.MM.YYYY}} / {{ Time : HH.mm }} / {{TITLE}}", "T", when)).toBe("05.12.2026 / 09.07 / T");
  });

  it("leaves what it does not know", () => {
    expect(fillTemplate("{{author}} and {date} and {{ }}", "T", when)).toBe("{{author}} and {date} and {{ }}");
  });
});

describe("joinPath", () => {
  it("keeps the folder's own separator and leaves empty parts out", () => {
    expect(joinPath("C:\\notes\\", "daily/2026", "a.md")).toBe("C:\\notes\\daily\\2026\\a.md");
    expect(joinPath("/home/me/notes", "", "a.md")).toBe("/home/me/notes/a.md");
    expect(joinPath("/v", " Journal ", "a.md")).toBe("/v/Journal/a.md");
  });

  it("does not climb out of the folder", () => {
    expect(joinPath("/v", "../../etc", "a.md")).toBe("/v/etc/a.md");
  });
});
