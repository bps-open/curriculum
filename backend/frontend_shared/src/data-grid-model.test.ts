import { describe, expect, it } from "vitest";
import {
  arrangeColumns,
  formatGridNumber,
  moveDataGridRows,
  parseGridNumber,
  parseTsv,
  sortDataGridRows,
  toTsv,
} from "./data-grid-model";

describe("DataGrid model", () => {
  it("reads and writes spreadsheet text with line breaks, tabs and quotes", () => {
    const rows = [["a", 'he said "hi"', "two\nlines"], ["", "tab\there", "5\" pipe"]];
    expect(parseTsv(toTsv(rows))).toEqual(rows);
    expect(parseTsv("a\tb\r\nc\td\r\n")).toEqual([["a", "b"], ["c", "d"]]);
    expect(parseTsv('5" pipe\tx')).toEqual([['5" pipe', "x"]]);
    expect(parseTsv("")).toEqual([[""]]);
  });

  it("keeps a blank last line apart from the closing line break", () => {
    for (const rows of [
      [["Pályázat"], [""]],
      [[""], [""]],
      [["a"], [""], [""]],
      [["a", "b"], ["", ""]],
      [["a\rb"], ["c"]],
    ])
      expect(parseTsv(toTsv(rows)).length).toBe(rows.length);
    expect(parseTsv(toTsv([["Pályázat"], [""]]))).toEqual([["Pályázat"], [""]]);
    expect(parseTsv(toTsv([["a"], [""], [""]]))).toEqual([["a"], [""], [""]]);
    // A spreadsheet's own closing line break is still not a row.
    expect(parseTsv("Pályázat\n")).toEqual([["Pályázat"]]);
  });

  it("writes stored numbers so that they read back unchanged", () => {
    for (const language of ["hu", "en"] as const)
      for (const stored of ["1.234", "-0.5", "1234.567", "1000000", "0", "", "12345678901234567890.12"])
        expect(parseGridNumber(formatGridNumber(stored, language), language)).toBe(stored);
    expect(formatGridNumber("1.234")).toBe("1,234");
    expect(formatGridNumber(1234.5, "en")).toBe("1234.5");
    expect(formatGridNumber(0.0000001)).toBe("0,0000001");
    expect(formatGridNumber(null)).toBe("");
    expect(parseGridNumber("007,50")).toBe("7.5");
    expect(parseGridNumber("-0,00")).toBe("0");
    expect(parseGridNumber("5,")).toBeNull();
  });

  it("reads numbers as each language writes them and refuses the rest", () => {
    expect(parseGridNumber("1 250 000,5")).toBe("1250000.5");
    expect(parseGridNumber("1\u00a0250")).toBe("1250");
    expect(parseGridNumber("1.250.000")).toBe("1250000");
    expect(parseGridNumber("−12")).toBe("-12");
    expect(parseGridNumber("1,250.5", "en")).toBe("1250.5");
    expect(parseGridNumber("1,5", "en")).toBeNull();
    expect(parseGridNumber("")).toBe("");
    expect(parseGridNumber("sok")).toBeNull();
    expect(parseGridNumber("12 Ft")).toBeNull();
  });

  it("moves several rows together and leaves the list alone without a target", () => {
    const rows = ["a", "b", "c", "d"];
    const id = (row: string) => row;
    const move = (rowIds: string[], targetId: string, side: "before" | "after") =>
      moveDataGridRows(rows, id, { rowIds, targetId, side }).join("");
    expect(move(["a", "c"], "d", "after")).toBe("bdac");
    expect(move(["d"], "a", "before")).toBe("dabc");
    expect(move(["a"], "a", "after")).toBe("abcd");
    expect(move(["a"], "x", "after")).toBe("abcd");
  });

  it("sorts Hungarian text and numbers with empty values last", () => {
    const rows = [{ t: "zebra", n: 2 }, { t: "", n: null }, { t: "ács", n: 10 }, { t: "bab", n: -1 }];
    const columns = [
      { id: "t", value: (row: (typeof rows)[number]) => row.t },
      { id: "n", value: () => "", number: (row: (typeof rows)[number]) => row.n },
    ];
    const sorted = (id: string, direction: "asc" | "desc") =>
      sortDataGridRows(rows, columns, { id, direction }).map((row) => row.t);
    expect(sorted("t", "asc")).toEqual(["ács", "bab", "zebra", ""]);
    expect(sorted("t", "desc")).toEqual(["zebra", "bab", "ács", ""]);
    expect(sorted("n", "asc")).toEqual(["bab", "zebra", "ács", ""]);
    expect(sortDataGridRows(rows, columns, undefined)).toBe(rows);
  });

  it("keeps pinned columns first and never hides them", () => {
    const columns = [{ id: "a" }, { id: "b" }, { id: "p", pinned: true }, { id: "new" }];
    const layout = { order: ["b", "a"], widths: {}, hidden: ["a", "p"] };
    expect(arrangeColumns(columns, layout).map(({ id }) => id)).toEqual(["p", "b", "new"]);
  });
});
