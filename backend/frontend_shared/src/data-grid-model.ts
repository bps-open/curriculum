/** Pure logic of DataGrid: clipboard text, numbers, order and layout. */

export type DataGridSort = { id: string; direction: "asc" | "desc" };
export type DataGridLayout = {
  /** Column ids in display order; ids missing here follow in their own order. */
  order: string[];
  widths: Record<string, number>;
  hidden: string[];
};
export type DataGridRowMove = {
  rowIds: string[];
  targetId: string;
  side: "before" | "after";
};

/** Reads the tab-separated text that Google Sheets and Excel put on the clipboard. */
export function parseTsv(text: string): string[][] {
  const source = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  const rows: string[][] = [[]];
  let value = "";
  let quoted = false;
  let start = true;
  const push = () => {
    rows[rows.length - 1].push(value);
    value = "";
    start = true;
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (source[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && start) {
      quoted = true;
      start = false;
    } else if (char === "\t") push();
    else if (char === "\n") {
      push();
      rows.push([]);
    } else {
      value += char;
      start = false;
    }
  }
  push();
  return rows;
}

export function toTsv(rows: string[][]): string {
  const last = rows[rows.length - 1];
  // Spreadsheets end the text with a line break, so readers drop one. A blank last line
  // is written as "" to keep it: otherwise a value and a blank read as one value.
  if (rows.length > 1 && last.length === 1 && last[0] === "")
    return `${toTsv(rows.slice(0, -1))}\n""`;
  return rows
    .map((row) =>
      row
        .map((value) => (/[\t\n\r"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value))
        .join("\t"),
    )
    .join("\n");
}

/**
 * Turns a typed or pasted number into plain form: "1 250 000,5" → "1250000.5".
 * Empty stays empty; anything that is not a number gives null.
 * The text is the language's own: in Hungarian "1.234" is 1234. Show and copy plain
 * numbers with `formatGridNumber`, or a stored "1.234" reads back a thousand times larger.
 */
export function parseGridNumber(text: string, language: "hu" | "en" = "hu"): string | null {
  let value = text.replace(/\s/g, "").replace(/^[−–]/, "-");
  if (value === "") return "";
  if (language === "en") {
    if (value.includes(",") && !/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) return null;
    value = value.replace(/,/g, "");
  } else {
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(value)) value = value.replace(/\./g, "");
    value = value.replace(",", ".");
  }
  const parts = /^(-?)0*(\d+?)(?:\.(\d*?)0*)?$/.exec(value);
  if (!parts || /\.$/.test(value)) return null;
  // Tidied as text: Number() would round long numbers.
  const [, sign, whole, fraction] = parts;
  const plain = fraction ? `${whole}.${fraction}` : whole;
  return plain === "0" ? plain : sign + plain;
}

/**
 * The opposite of `parseGridNumber`: a stored number as people type it, "1234.5" → "1234,5".
 * Use it for the `value` of a number column, so editing and copying keep the number.
 */
export function formatGridNumber(
  value: string | number | null,
  language: "hu" | "en" = "hu",
): string {
  if (value === null) return "";
  const plain =
    typeof value === "number"
      ? value.toLocaleString("en", { useGrouping: false, maximumFractionDigits: 20 })
      : value;
  return language === "en" ? plain : plain.replace(".", ",");
}

/** Moves the listed rows, in their current order, next to the target. */
export function moveDataGridRows<Row>(
  rows: Row[],
  getRowId: (row: Row) => string,
  { rowIds, targetId, side }: DataGridRowMove,
): Row[] {
  if (rowIds.includes(targetId)) return rows;
  const moving = rows.filter((row) => rowIds.includes(getRowId(row)));
  const rest = rows.filter((row) => !rowIds.includes(getRowId(row)));
  const target = rest.findIndex((row) => getRowId(row) === targetId);
  if (target < 0) return rows;
  rest.splice(target + (side === "after" ? 1 : 0), 0, ...moving);
  return rest;
}

/** Sorts a copy by one column. Empty values stay last in both directions. */
export function sortDataGridRows<Row>(
  rows: Row[],
  columns: {
    id: string;
    value: (row: Row) => string;
    number?: (row: Row) => number | null;
  }[],
  sort: DataGridSort | undefined,
  language = "hu",
): Row[] {
  const column = columns.find(({ id }) => id === sort?.id);
  if (!sort || !column) return rows;
  const direction = sort.direction === "asc" ? 1 : -1;
  const collator = new Intl.Collator(language, { numeric: true });
  return [...rows].sort((a, b) => {
    if (column.number) {
      const [x, y] = [column.number(a), column.number(b)];
      if (x === null || y === null) return Number(x === null) - Number(y === null);
      return direction * (x - y);
    }
    const [x, y] = [column.value(a), column.value(b)];
    if (!x || !y) return Number(!x) - Number(!y);
    return direction * collator.compare(x, y);
  });
}

/** Visible columns in display order; pinned columns always come first. */
export function arrangeColumns<Column extends { id: string; pinned?: boolean }>(
  columns: Column[],
  layout: DataGridLayout,
): Column[] {
  const rank = (id: string) => {
    const at = layout.order.indexOf(id);
    return at < 0 ? layout.order.length + columns.findIndex((c) => c.id === id) : at;
  };
  return columns
    .filter(({ id, pinned }) => pinned || !layout.hidden.includes(id))
    .sort(
      (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || rank(a.id) - rank(b.id),
    );
}
