import { describe, it, expect } from "vitest";
import { colorAt, rgbToHex } from "../../src/lib/utils/colors";

const found = (text: string, inCode = true, offset = text.search(/#|rgb|hsl/) + 2) => colorAt(text, offset, inCode)?.text ?? null;

describe("colorAt", () => {
  it("finds the code the offset is in", () => {
    expect(found("#1A1B26")).toBe("#1A1B26");
    expect(found("color: rgb(26, 27, 38);")).toBe("rgb(26, 27, 38)");
    expect(found("hsla(235 19% 13% / 50%)")).toBe("hsla(235 19% 13% / 50%)");
    const two = "#1A1B26–#24283B";
    expect(colorAt(two, 3, false)?.text).toBe("#1A1B26");
    expect(colorAt(two, 10, false)).toEqual({ start: 8, end: 15, text: "#24283B" });
    expect(colorAt("a #1A1B26 b", 0, true)).toBeNull();
    expect(colorAt("a #1A1B26 b", 11, true)).toBeNull();
  });

  it("takes short codes in code only", () => {
    expect(found("#fff")).toBe("#fff");
    expect(found("see #164", false)).toBeNull();
    expect(found("#12345")).toBeNull();
  });

  it("does not take tags, addresses and names for colours", () => {
    expect(found("a #facade here", false)).toBeNull();
    expect(found("a #ffffff here", false)).toBe("#ffffff");
    expect(found("a #C0CAF5 here", false)).toBe("#C0CAF5");
    for (const text of ["page/#1A1B26", "&#123456;", "#1A1B26-old", "#1A1B26x"]) expect(found(text), text).toBeNull();
  });
});

it("writes a computed colour as hex", () => {
  expect(rgbToHex("rgb(26, 27, 38)")).toBe("#1A1B26");
  expect(rgbToHex("rgba(255, 0, 0, 0.5)")).toBe("#FF000080");
  expect(rgbToHex("oklch(0.5 0.1 20)")).toBeNull();
});
