import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  arrangeColumns,
  parseTsv,
  toTsv,
  type DataGridLayout,
  type DataGridRowMove,
  type DataGridSort,
} from "./data-grid-model";
import { Button } from "./button";
import { Input } from "./input";
import { useLabels } from "./labels";
import { Skeleton } from "./skeleton";
import { cn } from "./utils";

export {
  formatGridNumber,
  moveDataGridRows,
  parseGridNumber,
  sortDataGridRows,
  type DataGridLayout,
  type DataGridRowMove,
  type DataGridSort,
} from "./data-grid-model";

export type DataGridColumn<Row> = {
  id: string;
  header: string;
  /** Neighbouring columns with the same group share a second heading above them. */
  headerGroup?: string;
  /**
   * The cell as text: what is edited, copied and, without `cell`, shown.
   * `parse` must read it back as the same value: use `formatGridNumber` for numbers.
   */
  value: (row: Row) => string;
  /** A richer look for the same value (a badge, a formatted amount). */
  cell?: (row: Row) => ReactNode;
  /** Starting width in px; people can change it. */
  width?: number;
  /** No editor: the column is read-only. */
  editor?: "text" | "multiline" | { options: { value: string; label: string }[] };
  /** Closes single cells of an editable column. */
  editable?: (row: Row) => boolean;
  /** Tidies typed or pasted text; null refuses it. */
  parse?: (text: string, row: Row) => string | null;
  /** The number behind the cell: the sum and average of a selection use it. */
  number?: (row: Row) => number | null;
  /** Sums up rows: shown in this column for every group and for the whole grid. */
  total?: (rows: Row[]) => ReactNode;
  align?: "start" | "end";
  /** People can sort by this column; the heading shows a sort icon. */
  sortable?: boolean;
  /** Stays in place on the left; cannot be moved or hidden. */
  pinned?: boolean;
};

/** What happened to a row since the last save. */
export type DataGridRowState = "new" | "changed" | "deleted";

export type DataGridChange = { rowId: string; columnId: string; value: string };

export type DataGridProps<Row> = {
  label: string;
  columns: DataGridColumn<Row>[];
  /** In display order: already sorted, filtered and, with `groupBy`, grouped. */
  rows: Row[];
  getRowId: (row: Row) => string;
  /** One call per user action, so a paste is one save and one undo step. */
  onChange?: (changes: DataGridChange[]) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Neighbouring rows with the same key share a heading that folds. Off while sorted. */
  groupBy?: (row: Row) => string;
  /** The heading text; the key without it. */
  groupLabel?: (key: string, rows: Row[]) => string;
  /** Groups start folded: a summary that opens into its rows. */
  startFolded?: boolean;
  /** Adds a line at the end of every group, or of the grid without groups. */
  onAddRow?: (group?: string) => void;
  addRowLabel?: string;
  /** Marks unsaved rows with an icon and its name, not only with a colour. */
  rowState?: (row: Row) => DataGridRowState | undefined;
  /** Buttons at the end of a row: a delete button or a DropdownMenu. */
  rowActions?: (row: Row) => ReactNode;
  sort?: DataGridSort;
  /** Header clicks go ascending, descending, then back to the manual order. */
  onSortChange?: (sort: DataGridSort | undefined) => void;
  selectedRows?: string[];
  onSelectedRowsChange?: (rowIds: string[]) => void;
  /** What the application can do with the selected rows: shown in a bar with their count. */
  selectionActions?: (rowIds: string[]) => ReactNode;
  /** Shows the drag handles. Off while sorted: a manual order has no meaning there. */
  onMoveRows?: (move: DataGridRowMove) => void;
  canMoveRows?: (move: DataGridRowMove) => boolean;
  /** Order, widths and hidden columns; without it the grid keeps them itself. */
  layout?: DataGridLayout;
  onLayoutChange?: (layout: DataGridLayout) => void;
  /** The heading of the total row at the bottom, with at least one column `total`. */
  totalLabel?: string;
  loading?: boolean;
  empty?: ReactNode;
  /** Set a height here (`max-h-*`): the grid scrolls inside its own frame. */
  className?: string;
};

type Point = { row: string; column: string };
type Range = { anchor: Point; focus: Point };
type Editing = Point & {
  text: string;
  /** The text the cell had: closing with it saves nothing. */
  initial: string;
  invalid: boolean;
};
type Drop = { id: string; side: "before" | "after" };

const EMPTY_LAYOUT: DataGridLayout = { order: [], widths: {}, hidden: [] };
const MIN_WIDTH = 64;
const cellId = (grid: string, row: string, column: string) => `${grid}-${row}-${column}`;

type GridItem<Row> =
  | { group: string; rows: Row[]; open: boolean }
  | { row: Row; index: number }
  | { addTo: string | undefined };

/** Headings, rows and "add" lines in display order; a folded group keeps only its heading. */
function arrangeRows<Row>(
  allRows: Row[],
  groupBy: ((row: Row) => string) | undefined,
  toggled: ReadonlySet<string>,
  startFolded: boolean,
  addable: boolean,
): { items: GridItem<Row>[]; rows: Row[] } {
  const items: GridItem<Row>[] = [];
  const rows: Row[] = [];
  const show = (row: Row) => {
    items.push({ row, index: rows.length });
    rows.push(row);
  };
  if (!groupBy) {
    allRows.forEach(show);
    if (addable) items.push({ addTo: undefined });
    return { items, rows };
  }
  let start = 0;
  while (start < allRows.length) {
    const group = groupBy(allRows[start]);
    let end = start + 1;
    while (end < allRows.length && groupBy(allRows[end]) === group) end++;
    const own = allRows.slice(start, end);
    const open = toggled.has(group) === startFolded;
    items.push({ group, rows: own, open });
    if (open) {
      own.forEach(show);
      if (addable) items.push({ addTo: group });
    }
    start = end;
  }
  return { items, rows };
}

/** Where a pinned column sticks: a variable on the table, so resizing redraws no rows. */
const pinnedStyle = (column: { pinned?: boolean }, index: number): CSSProperties | undefined =>
  column.pinned ? { left: `var(--pinned-${index})` } : undefined;

function pinnedVariables(columns: { pinned?: boolean }[], widths: number[], lead: number) {
  const variables: Record<string, string> = {};
  let left = lead;
  for (const [index, column] of columns.entries()) {
    if (column.pinned) variables[`--pinned-${index}`] = `${left}px`;
    left += widths[index];
  }
  return variables as CSSProperties;
}

/** Follows one pointer until it is released; `done(false)` when it was cancelled. */
function followPointer(
  start: ReactPointerEvent,
  move: (event: PointerEvent) => void,
  done: (released: boolean) => void,
) {
  const onMove = (event: PointerEvent) => {
    if (event.pointerId === start.pointerId) move(event);
  };
  const onEnd = (event: PointerEvent) => {
    if (event.pointerId !== start.pointerId) return;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onEnd);
    window.removeEventListener("pointercancel", onEnd);
    done(event.type === "pointerup");
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onEnd);
  window.addEventListener("pointercancel", onEnd);
}

const under = (event: PointerEvent, selector: string) =>
  document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>(selector) ?? null;

/**
 * An editable table for people who come from Google Sheets: cell and range
 * selection, typing into cells, copy and paste, moving rows and columns.
 * Use DataTable for lists that are only read; it is lighter and has a phone view.
 * The application owns the rows, the order, saving and undo.
 */
export function DataGrid<Row>(props: DataGridProps<Row>) {
  const { label, columns, getRowId, sort, loading = false, empty, className } = props;
  const allRows = props.rows;
  const labels = useLabels();
  const gridId = useId();
  const table = useRef<HTMLTableElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [ownLayout, setOwnLayout] = useState(EMPTY_LAYOUT);
  const [resizing, setResizing] = useState<{ id: string; width: number }>();
  const [range, setRange] = useState<Range>();
  const [editing, setEditing] = useState<Editing>();
  const [drop, setDrop] = useState<Drop>();
  const [columnDrop, setColumnDrop] = useState<string>();
  const [dragging, setDragging] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const startFolded = props.startFolded ?? false;
  const skipClick = useRef(false);
  // Only the keyboard scrolls to the active cell: under the mouse the cell must stay put,
  // or the second click of a double click lands on another one.
  const reveal = useRef(false);

  const groupBy = sort ? undefined : props.groupBy;
  const addable = !!props.onAddRow && !sort;
  const { items, rows } = useMemo(
    () => arrangeRows(allRows, groupBy, toggled, startFolded, addable),
    [allRows, groupBy, toggled, startFolded, addable],
  );

  const layout = props.layout ?? ownLayout;
  const visible = useMemo(() => arrangeColumns(columns, layout), [columns, layout]);
  const selectable = !!props.onSelectedRowsChange;
  const movable = !!props.onMoveRows;
  const selected = useMemo(() => new Set(props.selectedRows), [props.selectedRows]);
  const lead = (selectable ? 32 : 0) + (movable ? 32 : 0) + (props.rowState ? 28 : 0);
  const tail = props.rowActions ? 52 : 0;
  const widthOf = (column: DataGridColumn<Row>) =>
    resizing?.id === column.id ? resizing.width : (layout.widths[column.id] ?? column.width ?? 160);
  const widths = visible.map(widthOf);
  const ids = useMemo(() => rows.map(getRowId), [rows, getRowId]);
  const allIds = useMemo(() => allRows.map(getRowId), [allRows, getRowId]);

  const box = useMemo(() => {
    if (!range) return undefined;
    const columnAt = (id: string) => visible.findIndex((column) => column.id === id);
    const row = ids.indexOf(range.focus.row);
    const column = columnAt(range.focus.column);
    const fromRow = ids.indexOf(range.anchor.row);
    const fromColumn = columnAt(range.anchor.column);
    if (Math.min(row, column, fromRow, fromColumn) < 0) return undefined;
    return {
      row,
      column,
      top: Math.min(row, fromRow),
      bottom: Math.max(row, fromRow),
      left: Math.min(column, fromColumn),
      right: Math.max(column, fromColumn),
    };
  }, [range, ids, visible]);

  const canEdit = (row: Row, column: DataGridColumn<Row>) =>
    !!props.onChange && !!column.editor && (column.editable?.(row) ?? true);

  /** The option a text names: by its label, as people see and copy it, or by its id. */
  function findOption(column: DataGridColumn<Row>, text: string) {
    if (typeof column.editor !== "object") return undefined;
    const plain = text.trim().toLocaleLowerCase(labels.language);
    const { options } = column.editor;
    return (
      options.find(({ label }) => label.toLocaleLowerCase(labels.language) === plain) ??
      options.find(({ value }) => value === text.trim())
    );
  }

  /** The value to save for a text; null when the column refuses it. */
  function parseCell(row: Row, column: DataGridColumn<Row>, text: string): string | null {
    let value: string | null = text;
    if (typeof column.editor === "object") value = findOption(column, text)?.value ?? null;
    else if (column.editor === "text") value = text.replace(/\s*\n\s*/g, " ").trim();
    return value !== null && column.parse ? column.parse(value, row) : value;
  }

  function select(point: Point, extend = false) {
    reveal.current = false;
    setMessage("");
    setRange((old) => ({ anchor: extend && old ? old.anchor : point, focus: point }));
  }

  function step(down: number, right: number, extend = false) {
    if (!rows.length || !visible.length) return;
    const at = (value: number, count: number) => Math.max(0, Math.min(count - 1, value));
    select(
      {
        row: ids[at((box?.row ?? 0) + (box ? down : 0), ids.length)],
        column: visible[at((box?.column ?? 0) + (box ? right : 0), visible.length)].id,
      },
      extend,
    );
    reveal.current = true;
  }

  /** Saves only what differs; a null value was refused. Reports how many cells were taken. */
  function write(cells: { row: Row; column: DataGridColumn<Row>; value: string | null }[]) {
    const changes: DataGridChange[] = [];
    let taken = 0;
    for (const { row, column, value } of cells) {
      if (value === null || !canEdit(row, column)) continue;
      taken++;
      // Compare saved forms: the cell's text can be a label or a formatted number.
      if (value !== parseCell(row, column, column.value(row)))
        changes.push({ rowId: getRowId(row), columnId: column.id, value });
    }
    if (changes.length) props.onChange?.(changes);
    return taken;
  }

  function startEditing(text?: string) {
    if (!box) return;
    const row = rows[box.row];
    const column = visible[box.column];
    if (!canEdit(row, column)) {
      setMessage(labels.gridReadOnly);
      return;
    }
    setMessage("");
    // A dropdown works with option ids, whatever text the cell shows.
    const initial =
      typeof column.editor === "object"
        ? (findOption(column, column.value(row))?.value ?? "")
        : column.value(row);
    let start = text ?? initial;
    if (typeof column.editor === "object" && text !== undefined) {
      // A typed letter picks the first option that begins with it.
      const typed = text.toLocaleLowerCase(labels.language);
      start =
        column.editor.options.find(({ label }) =>
          label.toLocaleLowerCase(labels.language).startsWith(typed),
        )?.value ?? initial;
    }
    setEditing({
      row: ids[box.row],
      column: column.id,
      text: start,
      initial,
      invalid: false,
    });
  }

  const focusGrid = () => table.current?.focus({ preventScroll: true });

  /** False when the text was refused: the editor stays open with it. */
  function finishEditing(text = editing?.text): boolean {
    if (!editing || text === undefined) return true;
    const row = rows[ids.indexOf(editing.row)];
    const column = columns.find(({ id }) => id === editing.column);
    if (row && column && text !== editing.initial) {
      // The dropdown already holds an option id; anything else is read as text.
      const value =
        typeof column.editor === "object"
          ? column.parse
            ? column.parse(text, row)
            : text
          : parseCell(row, column, text);
      if (value === null) {
        setEditing({ ...editing, text, invalid: true });
        setMessage(labels.gridInvalid);
        return false;
      }
      write([{ row, column, value }]);
    }
    setEditing(undefined);
    setMessage("");
    return true;
  }

  function moveRows(move: DataGridRowMove) {
    if (move.rowIds.includes(move.targetId) || props.canMoveRows?.(move) === false) return false;
    props.onMoveRows?.(move);
    setMessage(labels.gridRowsMoved(move.rowIds.length));
    return true;
  }

  function changeLayout(next: DataGridLayout) {
    if (!props.layout) setOwnLayout(next);
    props.onLayoutChange?.(next);
  }

  /** Puts a column in the place of another, keeping hidden columns in the order. */
  function moveColumn(id: string, target: string) {
    const all = arrangeColumns(columns, { ...layout, hidden: [] }).map((column) => column.id);
    const from = all.indexOf(id);
    const to = all.indexOf(target);
    if (from === to || columns.some((column) => column.id === target && column.pinned)) return;
    all.splice(from, 1);
    all.splice(to, 0, id);
    changeLayout({ ...layout, order: all });
    setMessage(labels.gridColumnMoved);
  }

  const setWidth = (id: string, width: number) =>
    changeLayout({ ...layout, widths: { ...layout.widths, [id]: Math.max(MIN_WIDTH, width) } });

  const toggleRow = (id: string) =>
    props.onSelectedRowsChange?.(
      selected.has(id) ? [...selected].filter((item) => item !== id) : [...selected, id],
    );

  function clearCells() {
    if (!box) return;
    const cells = [];
    for (let r = box.top; r <= box.bottom; r++)
      for (let c = box.left; c <= box.right; c++)
        cells.push({
          row: rows[r],
          column: visible[c],
          value: parseCell(rows[r], visible[c], ""),
        });
    setMessage(labels.gridCleared(write(cells)));
  }

  const copyText = () =>
    box &&
    toTsv(
      rows
        .slice(box.top, box.bottom + 1)
        .map((row) =>
          visible.slice(box.left, box.right + 1).map((column) => column.value(row)),
        ),
    );

  function paste(text: string) {
    if (!box) return;
    const source = parseTsv(text);
    // One copied cell fills the whole selected range.
    const single = source.length === 1 && source[0].length === 1;
    const height = single ? box.bottom - box.top + 1 : source.length;
    const width = single
      ? box.right - box.left + 1
      : Math.max(...source.map((line) => line.length));
    const cells = [];
    let total = 0;
    for (let r = 0; r < height; r++)
      for (let c = 0; c < width; c++) {
        const value = single ? source[0][0] : source[r][c];
        if (value === undefined) continue;
        total++;
        const row = rows[box.top + r];
        const column = visible[box.left + c];
        if (row && column) cells.push({ row, column, value: parseCell(row, column, value) });
      }
    const taken = write(cells);
    setRange({
      anchor: { row: ids[box.top], column: visible[box.left].id },
      focus: {
        row: ids[Math.min(ids.length - 1, box.top + height - 1)],
        column: visible[Math.min(visible.length - 1, box.left + width - 1)].id,
      },
    });
    setMessage(labels.gridPasted(taken, total - taken));
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLTableElement>) {
    if (event.target !== event.currentTarget || event.nativeEvent.isComposing) return;
    const command = event.ctrlKey || event.metaKey;
    const key = event.key;
    const run = (action: () => void) => {
      event.preventDefault();
      action();
    };
    if (command) {
      const letter = key.toLowerCase();
      if (letter === "z" && !event.shiftKey && props.onUndo) run(props.onUndo);
      else if ((letter === "y" || letter === "z") && props.onRedo) run(props.onRedo);
      else if (letter === "a" && rows.length && visible.length)
        run(() =>
          setRange({
            anchor: { row: ids[0], column: visible[0].id },
            focus: { row: ids[ids.length - 1], column: visible[visible.length - 1].id },
          }),
        );
      else if (key === "Home") run(() => step(-rows.length, -visible.length, event.shiftKey));
      else if (key === "End") run(() => step(rows.length, visible.length, event.shiftKey));
      return;
    }
    const arrow = (
      { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<
        string,
        [number, number]
      >
    )[key];
    if (arrow) {
      if (event.altKey && arrow[0] && box && movable) {
        run(() => {
          if (sort) return setMessage(labels.gridSortedMove);
          const target = ids[box.row + arrow[0]];
          reveal.current = true;
          if (target)
            moveRows({
              rowIds: [ids[box.row]],
              targetId: target,
              side: arrow[0] > 0 ? "after" : "before",
            });
        });
      } else if (!event.altKey) run(() => step(...arrow, event.shiftKey));
      return;
    }
    if (event.altKey || !box) return;
    if (key === "Home") run(() => step(0, -visible.length, event.shiftKey));
    else if (key === "End") run(() => step(0, visible.length, event.shiftKey));
    else if (key === "PageDown") run(() => step(10, 0, event.shiftKey));
    else if (key === "PageUp") run(() => step(-10, 0, event.shiftKey));
    else if (key === "Enter" || key === "F2") run(() => startEditing());
    else if (key === " " && selectable) run(() => toggleRow(ids[box.row]));
    else if (key === "Delete" || key === "Backspace") run(clearCells);
    else if (key.length === 1) run(() => startEditing(key));
  }

  function onHeaderKey(event: ReactKeyboardEvent, column: DataGridColumn<Row>) {
    if (!event.altKey || !/^Arrow(Left|Right)$/.test(event.key)) return;
    event.preventDefault();
    const right = event.key === "ArrowRight";
    if (event.shiftKey) setWidth(column.id, widthOf(column) + (right ? 16 : -16));
    else if (!column.pinned) {
      const target = visible[visible.indexOf(column) + (right ? 1 : -1)];
      if (target) moveColumn(column.id, target.id);
    }
  }

  const pointOf = (element: Element | null): Point | undefined => {
    const cell = element?.closest<HTMLElement>("td[data-column]");
    const row = cell?.closest<HTMLElement>("tr[data-row]")?.dataset.row;
    return cell && row !== undefined && table.current?.contains(cell)
      ? { row, column: cell.dataset.column! }
      : undefined;
  };

  function onPointerDown(event: ReactPointerEvent<HTMLTableElement>) {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || target.closest("[data-editor]")) return;
    // A refused value keeps its editor: nothing else starts until it is fixed or dropped.
    if (editing && !finishEditing()) {
      event.preventDefault();
      return;
    }
    const grip = target.closest<HTMLElement>("[data-grip]")?.closest<HTMLElement>("tr[data-row]");
    if (grip) {
      event.preventDefault();
      if (sort) return setMessage(labels.gridSortedMove);
      const id = grip.dataset.row!;
      const rowIds = selected.has(id) ? allIds.filter((item) => selected.has(item)) : [id];
      let place: Drop | undefined;
      setDragging(rowIds);
      followPointer(
        event,
        (moving) => {
          const view = frame.current!.getBoundingClientRect();
          if (moving.clientY < view.top + 64) frame.current!.scrollTop -= 12;
          if (moving.clientY > view.bottom - 40) frame.current!.scrollTop += 12;
          const over = under(moving, "tr[data-row]");
          const overId = over && table.current?.contains(over) ? over.dataset.row : undefined;
          place = undefined;
          if (over && overId !== undefined && !rowIds.includes(overId)) {
            const rect = over.getBoundingClientRect();
            const side = moving.clientY > rect.top + rect.height / 2 ? "after" : "before";
            if (props.canMoveRows?.({ rowIds, targetId: overId, side }) !== false)
              place = { id: overId, side };
          }
          setDrop(place);
        },
        (released) => {
          setDrop(undefined);
          setDragging([]);
          if (released && place) moveRows({ rowIds, targetId: place.id, side: place.side });
        },
      );
      return;
    }
    const point = pointOf(target);
    // A finger scrolls; it selects with a tap, in onClick.
    if (!point || event.pointerType !== "mouse") return;
    select(point, event.shiftKey);
    followPointer(
      event,
      (moving) => {
        const next = pointOf(document.elementFromPoint(moving.clientX, moving.clientY));
        if (next)
          setRange((old) =>
            old && (old.focus.row !== next.row || old.focus.column !== next.column)
              ? { ...old, focus: next }
              : old,
          );
      },
      () => undefined,
    );
  }

  function onClick(event: ReactMouseEvent<HTMLTableElement>) {
    const point = pointOf(event.target as Element);
    if (!point || editing || (event.nativeEvent as PointerEvent).pointerType === "mouse") return;
    if (range?.focus.row === point.row && range.focus.column === point.column) startEditing();
    else select(point);
  }

  function dragColumn(event: ReactPointerEvent, column: DataGridColumn<Row>) {
    if (event.button !== 0 || column.pinned) return;
    const startX = event.clientX;
    let moved = false;
    let target: string | undefined;
    followPointer(
      event,
      (moving) => {
        if (Math.abs(moving.clientX - startX) > 6) moved = true;
        if (!moved) return;
        const over = under(moving, "th[data-column]");
        const id = over && table.current?.contains(over) ? over.dataset.column : undefined;
        target = visible.some((item) => item.id === id && !item.pinned && id !== column.id)
          ? id
          : undefined;
        setColumnDrop(target);
      },
      (released) => {
        setColumnDrop(undefined);
        if (!moved) return;
        // The click that follows a drag must not sort.
        skipClick.current = true;
        window.setTimeout(() => (skipClick.current = false));
        if (released && target) moveColumn(column.id, target);
      },
    );
  }

  function resizeColumn(event: ReactPointerEvent, column: DataGridColumn<Row>) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const start = widthOf(column);
    let width = start;
    followPointer(
      event,
      (moving) => {
        width = Math.max(MIN_WIDTH, start + moving.clientX - startX);
        setResizing({ id: column.id, width });
      },
      (released) => {
        setResizing(undefined);
        if (released) setWidth(column.id, width);
      },
    );
  }

  // Without a text selection browsers send clipboard events to <body>, so listen there.
  const clipboard = useRef({ copyText, paste, clearCells, copied: labels.gridCopied });
  clipboard.current = { copyText, paste, clearCells, copied: labels.gridCopied };
  useEffect(() => {
    const active = () => document.activeElement === table.current;
    const copy = (event: ClipboardEvent) => {
      const text = active() ? clipboard.current.copyText() : undefined;
      if (text === undefined) return;
      event.preventDefault();
      event.clipboardData?.setData("text/plain", text);
      if (event.type === "cut") clipboard.current.clearCells();
      else setMessage(clipboard.current.copied);
    };
    const onPaste = (event: ClipboardEvent) => {
      // An image or a file has no text: leave the cells alone instead of clearing them.
      if (!active() || !event.clipboardData?.types.includes("text/plain")) return;
      event.preventDefault();
      clipboard.current.paste(event.clipboardData.getData("text/plain"));
    };
    document.addEventListener("copy", copy);
    document.addEventListener("cut", copy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", copy);
      document.removeEventListener("paste", onPaste);
    };
  }, []);

  // Keep the active cell in view, clear of the sticky header and pinned columns.
  const activeId = box && cellId(gridId, ids[box.row], visible[box.column].id);
  const pinnedWidth = visible.reduce(
    (sum, column, index) => sum + (column.pinned ? widths[index] : 0),
    lead,
  );
  useLayoutEffect(() => {
    const cell = activeId && document.getElementById(activeId);
    const view = frame.current;
    if (!cell || !view || !reveal.current) return;
    reveal.current = false;
    const rect = cell.getBoundingClientRect();
    const bounds = view.getBoundingClientRect();
    const top = bounds.top + (table.current?.tHead?.offsetHeight ?? 0);
    const bottom = bounds.bottom - (table.current?.tFoot?.offsetHeight ?? 0) - 12;
    const left = bounds.left + pinnedWidth;
    const right = bounds.right - tail - 12;
    if (rect.top < top) view.scrollTop -= top - rect.top;
    else if (rect.bottom > bottom)
      view.scrollTop += Math.min(rect.bottom - bottom, rect.top - top);
    if (cell.dataset.pinned === undefined) {
      if (rect.left < left) view.scrollLeft -= left - rect.left;
      else if (rect.right > right)
        view.scrollLeft += Math.min(rect.right - right, rect.left - left);
    }
    // Only a new or moved active cell scrolls, not a resize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, box?.row]);

  const summary = useMemo(() => {
    if (!box) return "";
    const height = box.bottom - box.top + 1;
    const width = box.right - box.left + 1;
    if (height * width === 1) return "";
    const numbers = rows
      .slice(box.top, box.bottom + 1)
      .flatMap((row) =>
        visible.slice(box.left, box.right + 1).map((column) => column.number?.(row) ?? null),
      )
      .filter((value): value is number => value !== null);
    const format = new Intl.NumberFormat(labels.language, { maximumFractionDigits: 2 });
    const sum = numbers.reduce((total, value) => total + value, 0);
    return [
      labels.gridRange(height, width),
      ...(numbers.length > 1
        ? [
            `${labels.gridSum}: ${format.format(sum)}`,
            `${labels.gridAverage}: ${format.format(sum / numbers.length)}`,
          ]
        : []),
    ].join(" · ");
  }, [box, rows, visible, labels]);

  // Rows keep one stable object, so a moving selection redraws only the rows it touches.
  const actions = useRef<RowActions>(null!);
  actions.current = {
    toggle: toggleRow,
    edit: () => startEditing(),
    change: (text) => editing && setEditing({ ...editing, text, invalid: false }),
    finish: (text, down, right) => {
      if (!finishEditing(text)) return;
      focusGrid();
      if (down || right) step(down, right);
    },
    blur: (text) => void finishEditing(text),
    cancel: () => {
      setEditing(undefined);
      setMessage("");
      focusGrid();
    },
  };

  const tableWidth = lead + tail + widths.reduce((sum, width) => sum + width, 0);
  const span = visible.length + (lead ? 1 : 0) + (tail ? 1 : 0);
  const headerRuns: { name?: string; id: string; count: number; pinned?: boolean }[] = [];
  for (const { id, headerGroup, pinned } of visible) {
    const run = headerRuns[headerRuns.length - 1];
    if (run && run.name === headerGroup && run.pinned === pinned) run.count++;
    else headerRuns.push({ name: headerGroup, id, count: 1, pinned });
  }
  const twoLevels = headerRuns.some((run) => run.name);
  const headTop = twoLevels ? "top-9" : "top-0";
  const totals = visible.some((column) => column.total);
  // A heading beside totals spans only pinned columns, so both scroll like the rows do.
  const firstTotal = visible.findIndex((column) => column.total);
  const pinnedCount = visible.filter((column) => column.pinned).length;
  const headSpan = Math.max(1, Math.min(firstTotal, pinnedCount || firstTotal));
  const headPinned = pinnedCount > 0;
  const sortedColumn = columns.find((column) => column.id === sort?.id);
  const everyRow = allIds.length > 0 && allIds.every((id) => selected.has(id));

  return (
    <div
      className={cn("flex min-h-0 min-w-0 flex-col rounded-lg border bg-background", className)}
      // The frame ends where the last column does, instead of leaving an empty strip.
      style={{ maxWidth: tableWidth + 2 }}
    >
      <div ref={frame} className="min-h-0 flex-1 overflow-auto rounded-t-lg">
        <table
          ref={table}
          role="grid"
          tabIndex={0}
          aria-label={label}
          aria-multiselectable
          aria-busy={loading || undefined}
          aria-activedescendant={activeId}
          className="group/grid table-fixed border-separate border-spacing-0 text-left text-sm outline-none select-none"
          style={{ width: tableWidth, ...pinnedVariables(visible, widths, lead) }}
          onFocus={(event) => {
            if (event.target === event.currentTarget && !box) step(0, 0);
          }}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onClick={onClick}
          onDoubleClick={(event) => {
            if (!editing && pointOf(event.target as Element)) startEditing();
          }}
        >
          <colgroup>
            {lead > 0 && <col style={{ width: lead }} />}
            {visible.map((column, index) => (
              <col key={column.id} style={{ width: widths[index] }} />
            ))}
            {tail > 0 && <col style={{ width: tail }} />}
          </colgroup>
          <thead>
            {twoLevels && (
              <tr>
                {lead > 0 && <td className="sticky top-0 left-0 z-20 bg-muted" />}
                {headerRuns.map((run) => (
                  <th
                    key={run.id}
                    scope="colgroup"
                    colSpan={run.count}
                    style={run.pinned ? { left: lead } : undefined}
                    className={cn(
                      "sticky top-0 h-9 border-r bg-muted px-2.5 py-0 text-center font-semibold last:border-r-0",
                      run.pinned ? "z-20" : "z-10",
                      run.name && "border-b",
                    )}
                  >
                    {run.name}
                  </th>
                ))}
                {tail > 0 && <td className="sticky top-0 z-10 bg-muted md:right-0 md:z-20" />}
              </tr>
            )}
            <tr>
              {lead > 0 && (
                <td className={cn("sticky left-0 z-20 border-b bg-muted p-0", headTop)}>
                  <span className="flex h-9 items-center justify-end pr-2">
                    {selectable && (
                      <Input
                        type="checkbox"
                        aria-label={labels.gridSelectAll}
                        checked={everyRow}
                        onChange={() => props.onSelectedRowsChange?.(everyRow ? [] : allIds)}
                      />
                    )}
                  </span>
                </td>
              )}
              {visible.map((column, index) => {
                const direction = sort?.id === column.id ? sort.direction : undefined;
                const sortable = !!column.sortable && !!props.onSortChange;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    data-column={column.id}
                    aria-sort={
                      direction && (direction === "asc" ? "ascending" : "descending")
                    }
                    style={pinnedStyle(column, index)}
                    className={cn(
                      "sticky border-r border-b bg-muted p-0 text-muted-foreground last:border-r-0",
                      headTop,
                      column.pinned ? "z-20" : "z-10",
                      columnDrop === column.id && "shadow-[inset_3px_0_0_var(--info)]",
                    )}
                  >
                    <button
                      type="button"
                      title={
                        (sortable
                          ? `${!direction ? labels.gridSortAscending : direction === "asc" ? labels.gridSortDescending : labels.gridSortOff} `
                          : "") + (column.pinned ? "" : labels.gridColumnHint)
                      }
                      className={cn(
                        "flex h-9 w-full min-w-0 touch-none items-center gap-1 px-2.5 font-semibold hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                        column.align === "end" && "justify-end",
                        direction && "text-foreground",
                      )}
                      onPointerDown={(event) => dragColumn(event, column)}
                      onKeyDown={(event) => onHeaderKey(event, column)}
                      onClick={() => {
                        if (skipClick.current || !sortable) return;
                        props.onSortChange?.(
                          !direction
                            ? { id: column.id, direction: "asc" }
                            : direction === "asc"
                              ? { id: column.id, direction: "desc" }
                              : undefined,
                        );
                      }}
                    >
                      <span className="truncate">{column.header}</span>
                      {direction === "asc" && <ArrowUp aria-hidden className="size-3.5 shrink-0" />}
                      {direction === "desc" && (
                        <ArrowDown aria-hidden className="size-3.5 shrink-0" />
                      )}
                      {sortable && !direction && (
                        <ArrowUpDown aria-hidden className="size-3 shrink-0 opacity-60" />
                      )}
                    </button>
                    <span
                      aria-hidden
                      className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none hover:bg-info"
                      onPointerDown={(event) => resizeColumn(event, column)}
                    />
                  </th>
                );
              })}
              {tail > 0 && (
                <th scope="col" className={cn("sticky z-10 border-b border-l bg-muted p-0 md:right-0 md:z-20", headTop)}>
                  <span className="sr-only">{labels.gridActions}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    {Array.from({ length: span }, (_, cell) => (
                      <td key={cell} className="h-9 border-b px-2.5">
                        <Skeleton className="h-3.5 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : items.map((item) => {
                  if ("group" in item) {
                    const open = item.open;
                    const Icon = open ? ChevronDown : ChevronRight;
                    return (
                      <tr key={`group-${getRowId(item.rows[0])}`}>
                        <th
                          scope="rowgroup"
                          colSpan={totals ? (lead ? 1 : 0) + headSpan : span}
                          className={cn(
                            "border-b bg-muted p-0 font-semibold",
                            totals && headPinned && "sticky left-0 z-[5] border-r",
                          )}
                        >
                          <button
                            type="button"
                            aria-expanded={open}
                            className="sticky left-0 inline-flex min-h-9 max-w-full items-center gap-2 px-2.5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                            onClick={() =>
                              setToggled((old) => {
                                const next = new Set(old);
                                if (!next.delete(item.group)) next.add(item.group);
                                return next;
                              })
                            }
                          >
                            <Icon aria-hidden className="size-4 shrink-0" />
                            {props.groupLabel?.(item.group, item.rows) ?? item.group}
                          </button>
                        </th>
                        {totals &&
                          visible.slice(headSpan).map((column, index) => (
                            <td
                              key={column.id}
                              data-total={column.id}
                              style={pinnedStyle(column, headSpan + index)}
                              className={cn(totalClass(column), column.pinned && "sticky z-[5]")}
                            >
                              {column.total?.(item.rows)}
                            </td>
                          ))}
                        {totals && tail > 0 && <td className="border-b border-l bg-muted md:sticky md:right-0" />}
                      </tr>
                    );
                  }
                  if ("addTo" in item)
                    return (
                      <tr key={`add-${item.addTo ?? ""}`}>
                        <td colSpan={span} className="border-b bg-background p-0">
                          <button
                            type="button"
                            className="sticky left-0 inline-flex min-h-9 items-center gap-2 px-2.5 font-semibold text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                            onClick={() => props.onAddRow?.(item.addTo)}
                          >
                            <Plus aria-hidden className="size-4 shrink-0" />
                            {props.addRowLabel ?? labels.gridAddRow}
                            {item.addTo !== undefined && (
                              <span className="sr-only">
                                : {props.groupLabel?.(item.addTo, []) ?? item.addTo}
                              </span>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  const { row, index } = item;
                  const id = ids[index];
                  const inRange = box && index >= box.top && index <= box.bottom;
                  const state = props.rowState?.(row);
                  return (
                    <GridRow
                      key={`row-${id}`}
                      gridId={gridId}
                      id={id}
                      row={row}
                      columns={visible as DataGridColumn<unknown>[]}
                      editable={!!props.onChange}
                      selectable={selectable}
                      movable={movable}
                      locked={!!sort}
                      checked={selected.has(id)}
                      from={inRange ? box.left : -1}
                      to={inRange ? box.right : -1}
                      active={box?.row === index ? box.column : -1}
                      editing={editing?.row === id ? editing : undefined}
                      drop={drop?.id === id ? drop.side : undefined}
                      dragging={dragging.includes(id)}
                      actions={actions}
                      selectLabel={labels.gridSelectRow}
                      marked={!!props.rowState}
                      state={state}
                      stateLabel={
                        state &&
                        { new: labels.gridNew, changed: labels.gridChanged, deleted: labels.gridDeleted }[state]
                      }
                      rowActions={props.rowActions as ((row: unknown) => ReactNode) | undefined}
                    />
                  );
                })}
            {!loading && allRows.length === 0 && (
              <tr>
                <td colSpan={span}>{empty}</td>
              </tr>
            )}
          </tbody>
          {totals && props.totalLabel && allRows.length > 0 && !loading && (
            <tfoot>
              <tr>
                <th
                  scope="row"
                  colSpan={(lead ? 1 : 0) + headSpan}
                  className={cn(
                    "sticky bottom-0 z-10 border-t bg-muted px-2.5 py-2 font-semibold",
                    headPinned && "left-0 z-20 border-r",
                  )}
                >
                  {props.totalLabel}
                </th>
                {visible.slice(headSpan).map((column, index) => (
                  <td
                    key={column.id}
                    data-total={column.id}
                    style={pinnedStyle(column, headSpan + index)}
                    className={cn(
                      totalClass(column),
                      "sticky bottom-0 border-t border-b-0",
                      column.pinned ? "z-20" : "z-10",
                    )}
                  >
                    {column.total?.(allRows)}
                  </td>
                ))}
                {tail > 0 && <td className="sticky bottom-0 z-10 border-t border-l bg-muted md:right-0 md:z-20" />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {selectable && selected.size > 0 && (
        <div
          role="group"
          aria-label={labels.gridSelected(selected.size)}
          className="flex flex-wrap items-center gap-2 border-t bg-info-muted px-3 py-2 text-sm"
        >
          <span className="mr-2 font-semibold tabular-nums">
            {labels.gridSelected(selected.size)}
          </span>
          {props.selectionActions?.([...selected])}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="ml-auto"
            onClick={() => {
              props.onSelectedRowsChange?.([]);
              focusGrid();
            }}
          >
            {labels.gridClearSelection}
          </Button>
        </div>
      )}
      {sortedColumn && props.onSortChange && (
        // Below the table, so the heading stays under the pointer for the next click.
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t bg-info-muted px-3 py-2 text-sm">
          <span>
            {labels.gridSorted}: <strong>{sortedColumn.header}</strong>,{" "}
            {sort?.direction === "asc" ? labels.gridAscending : labels.gridDescending}
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => {
              props.onSortChange?.(undefined);
              focusGrid();
            }}
          >
            {labels.gridOriginalOrder}
          </Button>
        </div>
      )}
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 border-t px-3 py-1.5 text-xs text-muted-foreground">
        <span className="tabular-nums">{summary || (props.onChange ? labels.gridHint : labels.gridReadHint)}</span>
        <span role="status" className="font-semibold text-foreground">
          {message}
        </span>
      </div>
    </div>
  );
}

const totalClass = (column: { align?: "start" | "end" }) =>
  cn(
    "border-r border-b bg-muted px-2.5 py-2 font-semibold last:border-r-0",
    column.align === "end" && "text-right tabular-nums",
  );

type RowActions = {
  toggle: (id: string) => void;
  edit: () => void;
  change: (text: string) => void;
  finish: (text: string, down: number, right: number) => void;
  blur: (text: string) => void;
  cancel: () => void;
};

const GridRow = memo(function GridRow({
  gridId,
  id,
  row,
  columns,
  editable,
  selectable,
  movable,
  locked,
  checked,
  from,
  to,
  active,
  editing,
  drop,
  dragging,
  actions,
  selectLabel,
  marked,
  state,
  stateLabel,
  rowActions,
}: {
  gridId: string;
  id: string;
  row: unknown;
  columns: DataGridColumn<unknown>[];
  editable: boolean;
  selectable: boolean;
  movable: boolean;
  /** Sorted: the handle shows, but does not drag. */
  locked: boolean;
  checked: boolean;
  /** The selected columns of this row, or -1. */
  from: number;
  to: number;
  active: number;
  editing?: Editing;
  drop?: "before" | "after";
  dragging: boolean;
  actions: { current: RowActions };
  selectLabel: string;
  /** The grid marks unsaved rows, so every row keeps room for the icon. */
  marked: boolean;
  state?: DataGridRowState;
  stateLabel?: string;
  rowActions?: (row: unknown) => ReactNode;
}) {
  const line =
    drop === "before"
      ? "shadow-[inset_0_3px_0_var(--info)]"
      : drop === "after"
        ? "shadow-[inset_0_-3px_0_var(--info)]"
        : undefined;
  const first = columns[0]?.value(row);
  const StateIcon = state && { new: Plus, changed: Pencil, deleted: Trash2 }[state];
  return (
    <tr
      data-row={id}
      aria-selected={selectable ? checked : undefined}
      className={cn(dragging && "opacity-40")}
    >
      {(selectable || movable || marked) && (
        <td className={cn("sticky left-0 z-[5] border-b p-0 align-top", checked ? "bg-info-muted" : "bg-background", line)}>
          <span className="flex h-9 items-center justify-end gap-1 pr-2">
            {marked && (
              <span
                title={stateLabel}
                className={cn(
                  "inline-flex size-6 items-center justify-center",
                  state === "new" && "text-success",
                  state === "changed" && "text-warning",
                  state === "deleted" && "text-destructive",
                )}
              >
                {StateIcon && <StateIcon aria-hidden className="size-3.5" />}
                {stateLabel && <span className="sr-only">{stateLabel}</span>}
              </span>
            )}
            {movable && (
              <span
                data-grip
                aria-hidden
                className={cn(
                  "inline-flex size-7 touch-none items-center justify-center rounded-sm text-muted-foreground",
                  locked ? "cursor-not-allowed opacity-40" : "cursor-grab hover:bg-muted",
                )}
              >
                <GripVertical className="size-4" />
              </span>
            )}
            {selectable && (
              // Space selects the row from the grid; one Tab stop per row would be too many.
              <Input
                type="checkbox"
                tabIndex={-1}
                aria-label={`${selectLabel}: ${first}`}
                checked={checked}
                onChange={() => actions.current.toggle(id)}
              />
            )}
          </span>
        </td>
      )}
      {columns.map((column, index) => {
        const inRange = index >= from && index <= to && from >= 0;
        const isActive = index === active;
        const open = editing?.column === column.id ? editing : undefined;
        const readOnly = !editable || !column.editor || column.editable?.(row) === false;
        return (
          <td
            key={column.id}
            id={cellId(gridId, id, column.id)}
            data-column={column.id}
            data-pinned={column.pinned ? "" : undefined}
            aria-selected={inRange}
            aria-readonly={readOnly || undefined}
            style={pinnedStyle(column, index)}
            className={cn(
              "border-r border-b px-2.5 py-2 align-top break-words whitespace-pre-wrap last:border-r-0",
              column.pinned && "sticky z-[5]",
              checked || (inRange && !(isActive && from === to))
                ? "bg-info-muted"
                : "bg-background",
              readOnly && "text-muted-foreground",
              state === "deleted" && "line-through",
              column.align === "end" && "text-right tabular-nums",
              line,
              isActive &&
                "shadow-[inset_0_0_0_1px_var(--info)] group-focus/grid:shadow-[inset_0_0_0_2px_var(--info)]",
              open && "p-0",
            )}
          >
            {open ? (
              <CellEditor column={column} editing={open} actions={actions} />
            ) : (
              (column.cell?.(row) ?? column.value(row))
            )}
          </td>
        );
      })}
      {rowActions && (
        <td className={cn("z-[5] border-b border-l p-0 text-center align-top md:sticky md:right-0", checked ? "bg-info-muted" : "bg-background", line)}>
          {rowActions(row)}
        </td>
      )}
    </tr>
  );
});

function CellEditor({
  column,
  editing,
  actions,
}: {
  column: DataGridColumn<unknown>;
  editing: Editing;
  actions: { current: RowActions };
}) {
  const field = useRef<HTMLTextAreaElement & HTMLSelectElement>(null);
  // Enter, Tab and Escape close the editor themselves; the blur that follows must not.
  const closed = useRef(false);
  const fit = useCallback(() => {
    const element = field.current;
    if (!element || element.tagName !== "TEXTAREA") return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, []);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    if (element.tagName === "TEXTAREA")
      element.setSelectionRange(element.value.length, element.value.length);
    fit();
  }, [fit]);
  const shared = {
    ref: field,
    "data-editor": "",
    "aria-label": column.header,
    "aria-invalid": editing.invalid || undefined,
    value: editing.text,
    onBlur: () => {
      if (!closed.current) actions.current.blur(editing.text);
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
      if (event.nativeEvent.isComposing) return;
      const close = (action: () => void) => {
        event.preventDefault();
        event.stopPropagation();
        closed.current = true;
        action();
        // Still here after a refused value: listen to blur again.
        window.setTimeout(() => (closed.current = false));
      };
      if (event.key === "Escape") close(() => actions.current.cancel());
      else if (event.key === "Tab")
        close(() => actions.current.finish(editing.text, 0, event.shiftKey ? -1 : 1));
      else if (event.key === "Enter" && !event.altKey)
        close(() => actions.current.finish(editing.text, event.shiftKey ? -1 : 1, 0));
      else if (event.key === "Enter" && column.editor === "multiline") {
        event.preventDefault();
        const element = field.current!;
        element.setRangeText("\n", element.selectionStart, element.selectionEnd, "end");
        actions.current.change(element.value);
        fit();
      }
    },
  };
  const look =
    "block w-full rounded-none bg-background text-foreground shadow-[inset_0_0_0_2px_var(--info)] outline-none aria-invalid:shadow-[inset_0_0_0_2px_var(--destructive)]";
  if (typeof column.editor === "object")
    return (
      <select
        {...shared}
        className={cn(look, "bps-select h-9 pr-9 pl-2.5")}
        onChange={(event) => {
          closed.current = true;
          actions.current.finish(event.target.value, 0, 0);
        }}
      >
        {/* No option fits the cell: show that, not the first option. */}
        {!column.editor.options.some(({ value }) => value === editing.text) && (
          <option value={editing.text} />
        )}
        {column.editor.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  return (
    <textarea
      {...shared}
      rows={1}
      className={cn(
        look,
        "resize-none overflow-hidden px-2.5 py-2 select-text",
        column.align === "end" && "text-right tabular-nums",
      )}
      onChange={(event) => {
        actions.current.change(event.target.value);
        fit();
      }}
    />
  );
}
