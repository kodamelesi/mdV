import { describe, it, expect } from "vitest";
import { displayWidth, insertTable, layOut, splitRow, tableAt, tableEdit, type TableAction } from "../../src/lib/utils/markdown-table";

/** Apply the action with the cursor where `^` is; the result shows the selection between `[` and `]`. */
function run(marked: string, action: TableAction): string | null {
  const at = marked.indexOf("^");
  const doc = marked.replace("^", "");
  const edit = tableEdit(doc, { start: at, end: at }, action);
  if (!edit) return null;
  const text = doc.slice(0, edit.start) + edit.text + doc.slice(edit.end);
  const { start, end } = edit.selection;
  return text.slice(0, start) + "[" + text.slice(start, end) + "]" + text.slice(end);
}

const TABLE = "| Name | Qty |\n|---|--:|\n| Apple | 3 |\n| Fig | 12 |";

describe("splitRow", () => {
  it("reads cells with or without the outer pipes", () => {
    expect(splitRow("| a | b |")).toEqual(["a", "b"]);
    expect(splitRow("a | b")).toEqual(["a", "b"]);
    expect(splitRow("|  | x |")).toEqual(["", "x"]);
  });
  it("keeps an escaped pipe in its cell", () => {
    expect(splitRow("| a \\| b | c |")).toEqual(["a \\| b", "c"]);
  });
});

describe("tableAt", () => {
  it("finds the table, its alignment and the cursor's cell", () => {
    const table = tableAt("Text\n\n" + TABLE + "\n\nMore", 6 + TABLE.indexOf("3"))!;
    expect(table.rows).toEqual([["Name", "Qty"], ["Apple", "3"], ["Fig", "12"]]);
    expect(table.aligns).toEqual(["", "right"]);
    expect([table.row, table.col]).toEqual([1, 1]);
  });
  it("is not fooled by text, a rule or a code block", () => {
    expect(tableAt("a | b\nc | d", 2)).toBeNull();
    expect(tableAt("Title\n---\ntext", 2)).toBeNull();
    expect(tableAt("```\n" + TABLE + "\n```", 8)).toBeNull();
  });
});

describe("layOut", () => {
  it("lines the columns up, by alignment", () => {
    expect(layOut([["Name", "Qty", "x"], ["Apple", "3", "mid"]], ["left", "right", "center"]).text).toBe(
      "| Name  | Qty |  x  |\n| :---- | --: | :-: |\n| Apple |   3 | mid |"
    );
  });
  it("counts wide characters as two columns", () => {
    expect(displayWidth("表格")).toBe(4);
    expect(layOut([["表格", "a"], ["x", "b"]], []).text).toBe("| 表格 | a   |\n| ---- | --- |\n| x    | b   |");
  });
});

describe("tableEdit", () => {
  it("Tab goes to the next cell and selects it, lining the table up", () => {
    expect(run("| Na^me | Qty |\n|---|--:|\n| Apple | 3 |\n| Fig | 12 |", "next")).toBe(
      "| Name  | [Qty] |\n| ----- | --: |\n| Apple |   3 |\n| Fig   |  12 |"
    );
  });
  it("Tab at the end of a row goes to the next row, and adds one after the last", () => {
    expect(run("| a | b^ |\n|---|---|\n| c | d |", "next")).toBe("| a   | b   |\n| --- | --- |\n| [c]   | d   |");
    expect(run("| a | b |\n|---|---|\n| c | d^ |", "next")).toBe("| a   | b   |\n| --- | --- |\n| c   | d   |\n| []    |     |");
  });
  it("Shift+Tab goes back, and stops at the first cell", () => {
    expect(run("| a | b |\n|---|---|\n| ^c | d |", "prev")).toBe("| a   | [b]   |\n| --- | --- |\n| c   | d   |");
    expect(run("| ^a | b |\n|---|---|", "prev")).toBe("| [a]   | b   |\n| --- | --- |");
  });
  it("Enter goes down a row in the same column, adding one at the end", () => {
    expect(run("| a | b^ |\n|---|---|\n| c | d |", "enter")).toBe("| a   | b   |\n| --- | --- |\n| c   | [d]   |");
    expect(run("| a | b |\n|---|---|\n| c | d^ |", "enter")).toBe("| a   | b   |\n| --- | --- |\n| c   | d   |\n|     | []    |");
  });
  it("Enter on an empty last row ends the table", () => {
    expect(run("| a | b |\n|---|---|\n| c | d |\n| ^ |  |", "enter")).toBe("| a   | b   |\n| --- | --- |\n| c   | d   |\n[]");
  });
  it("adds and deletes rows and columns", () => {
    expect(run("| a | b |\n|---|---|\n| ^c | d |", "row")).toBe("| a   | b   |\n| --- | --- |\n| c   | d   |\n| []    |     |");
    expect(run("| ^a | b |\n|---|:-:|\n| c | d |", "column")).toBe("| a   | []    |  b  |\n| --- | --- | :-: |\n| c   |     |  d  |");
    expect(run("| a | b |\n|---|---|\n| ^c | d |\n| e | f |", "delete_row")).toBe("| a   | b   |\n| --- | --- |\n| [e]   | f   |");
    expect(run("| a | ^b |\n|---|---|\n| c | d |", "delete_column")).toBe("| [a]   |\n| --- |\n| c   |");
  });
  it("leaves the header row and the last column", () => {
    expect(run("| ^a | b |\n|---|---|\n| c | d |", "delete_row")).toBeNull();
    expect(run("| ^a |\n|---|\n| c |", "delete_column")).toBeNull();
  });
  it("does nothing outside a table", () => {
    expect(run("Just ^text", "next")).toBeNull();
  });
  it("changes only what differs", () => {
    const doc = "| a   | b   |\n| --- | --- |\n| c   | d   |";
    const edit = tableEdit(doc, { start: 2, end: 2 }, "next")!;
    expect(edit.text).toBe("");
    expect(edit.start).toBe(edit.end);
  });
});

describe("insertTable", () => {
  const apply = (doc: string, at: number) => {
    const edit = insertTable(doc, { start: at, end: at })!;
    return doc.slice(0, edit.start) + edit.text + doc.slice(edit.end);
  };
  const EMPTY = "|     |     |     |\n| --- | --- | --- |\n|     |     |     |";

  it("puts an empty table on lines of its own", () => {
    expect(apply("", 0)).toBe(EMPTY + "\n");
    expect(apply("Text", 2)).toBe("Text\n\n" + EMPTY + "\n");
    expect(apply("Text\n\nMore", 5)).toBe("Text\n\n" + EMPTY + "\n\nMore");
    expect(apply("Text\n\n\nMore", 6)).toBe("Text\n\n" + EMPTY + "\n\nMore");
    expect(apply("Text\n", 5)).toBe("Text\n\n" + EMPTY + "\n");
  });
  it("puts the cursor in the first cell", () => {
    const edit = insertTable("", { start: 0, end: 0 })!;
    expect(edit.selection).toEqual({ start: 2, end: 2 });
  });
  it("is not for inside a table", () => {
    expect(insertTable(TABLE, { start: 3, end: 3 })).toBeNull();
  });
});
