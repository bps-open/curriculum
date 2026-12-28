import {
  Badge,
  Button,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bps/ui/react";
import { Plus, Trash2 } from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  goalsOf,
  goalTypes,
  noStage,
  type Outcome,
  withField,
  withStage,
} from "./stage-goals";
import { type Document, type Entity, newGoalId } from "./workflow-model";

const columns = ["text", "x-bps-goalType", "x-bps-note"] as const;
type Column = (typeof columns)[number];
const labels: Record<Column, string> = {
  text: "Szakaszcél",
  "x-bps-goalType": "Célfajta",
  "x-bps-note": "Megjegyzés",
};
type Row = { strand: Entity; stage: string; goal: Outcome };
type Change = { strand: string; stage: string; id: string; goal?: Outcome };

/** Clipboard cells: Google Sheets and Excel put a table on it, others tab-separated text. */
export function pastedCells(data: Pick<DataTransfer, "getData">): string[][] {
  const doc = new DOMParser().parseFromString(
    data.getData("text/html"),
    "text/html",
  );
  const rows = [...doc.querySelectorAll("tr")];
  if (rows.length)
    return rows.map((row) =>
      [...row.children].map((cell) => cell.textContent ?? ""),
    );
  return data
    .getData("text/plain")
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .map((line) => line.split("\t"));
}

/** The value to store, or undefined when the text cannot go into the column. */
function cellValue(column: Column, raw: string) {
  const text = raw.trim();
  if (column === "text") return text.replace(/\s*\n\s*/g, " ") || undefined;
  if (column === "x-bps-note" || !text) return text;
  return goalTypes.find(
    (type, index) => text === String(index + 1) ||
      text === type.name ||
      type.name.endsWith(" · " + text),
  )?.id;
}

function CellEditor({
  label,
  initial,
  finish,
}: {
  label: string;
  initial: string;
  /** No value means that the edit was cancelled. */
  finish: (value: string | undefined, rows: number, cells: number) => void;
}) {
  const [text, setText] = useState(initial);
  // Leaving the field with a key also blurs it.
  const done = useRef(false);
  function end(value: string | undefined, rows = 0, cells = 0) {
    if (done.current) return;
    done.current = true;
    finish(value, rows, cells);
  }
  return (
    <textarea
      autoFocus
      aria-label={label}
      value={text}
      className="block w-full resize-none bg-background px-3 py-2 ring-2 ring-ring outline-none ring-inset [field-sizing:content]"
      onFocus={(e) => {
        const length = e.target.value.length;
        e.target.setSelectionRange(length, length);
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => end(text)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") end(undefined);
        else if (e.key === "Enter" && !e.shiftKey) end(text, 1);
        else if (e.key === "Tab") end(text, 0, e.shiftKey ? -1 : 1);
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    />
  );
}

/** Every goal of a pillar in one table, edited cell by cell from the keyboard. */
export function GoalGrid({
  strands,
  doc,
  users,
  area,
  stage,
  disabled,
  status,
  published,
  onChange,
}: {
  strands: Entity[];
  doc: Document;
  /** Names of the modules that build on a goal, by reference. */
  users: Map<string, Set<string>>;
  /** Empty for every area. */
  area: string;
  /** Undefined for every stage. */
  stage?: string;
  disabled: boolean;
  status: (strand: string, goal: Outcome, stage: string) => string;
  published: (strand: string, id: string) => Outcome | undefined;
  onChange: (change: (strands: Entity[]) => Entity[]) => void;
}) {
  const stages = doc.vocabularies.stages ?? {};
  const order = Object.keys(stages);
  const [type, setType] = useState("");
  const [state, setState] = useState("");
  const [query, setQuery] = useState("");
  const [at, setAt] = useState({ row: 0, cell: 0 });
  const [editing, setEditing] = useState<string>();
  const [message, setMessage] = useState("");
  const table = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  const modules = (row: Row) => [
    ...(users.get(`strand/${row.strand.id}#${row.goal.id}`) ?? []),
  ];
  const rows = strands
    .filter((strand) => !area || strand.id === area)
    .flatMap((strand) =>
      (stage === undefined ? order : [stage]).flatMap((key) =>
        goalsOf(strand, key).map((goal): Row => ({ strand, stage: key, goal })),
      ),
    )
    .filter(
      (row) =>
        // A new row stays visible until it has a text.
        !row.goal.text ||
        ((!type || (row.goal["x-bps-goalType"] ?? "none") === type) &&
          (!state ||
            (state === "changed"
              ? !!status(row.strand.id, row.goal, row.stage)
              : !modules(row).length)) &&
          `${row.goal.text} ${row.goal["x-bps-note"] ?? ""}`
            .toLowerCase()
            .includes(query.toLowerCase())),
    );
  const current = {
    row: Math.max(0, Math.min(at.row, rows.length - 1)),
    cell: at.cell,
  };
  useEffect(() => {
    if (!refocus.current || editing !== undefined) return;
    refocus.current = false;
    table.current
      ?.querySelector<HTMLElement>(
        `[data-cell="${current.row}:${current.cell}"]`,
      )
      ?.focus();
  });
  function go(row: number, cell: number) {
    refocus.current = true;
    setAt({
      row: Math.max(0, Math.min(rows.length - 1, row)),
      cell: Math.max(0, Math.min(columns.length - 1, cell)),
    });
  }
  function apply(changes: Change[]) {
    if (!changes.length) return;
    onChange((old) =>
      old.map((strand) =>
        changes
          .filter((change) => change.strand === strand.id)
          .reduce(
            (result, change) =>
              withStage(
                result,
                change.stage,
                {
                  outcomes: goalsOf(result, change.stage).flatMap((goal) =>
                    goal.id !== change.id
                      ? [goal]
                      : change.goal
                        ? [change.goal]
                        : [],
                  ),
                },
                order,
              ),
            strand,
          ),
      ),
    );
  }
  const changed = (row: Row, goal?: Outcome): Change => ({
    strand: row.strand.id,
    stage: row.stage,
    id: row.goal.id,
    goal,
  });
  function set(row: Row, column: Column, raw: string) {
    const value = cellValue(column, raw);
    // An emptied goal text is put back; the row has its own delete button.
    if (value === undefined || value === (row.goal[column] ?? "")) return;
    apply([changed(row, withField(row.goal, column, value))]);
  }
  function key(event: KeyboardEvent<HTMLElement>, row: Row, column: Column) {
    const move = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }[event.key];
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (move) go(current.row + move[0], current.cell + move[1]);
    else if (disabled) return;
    else if (event.key === "Delete" || event.key === "Backspace")
      set(row, column, "");
    else if (column === "x-bps-goalType") {
      if (event.key === "Enter")
        event.currentTarget.querySelector("select")?.focus();
      else if (/^[1-6]$/.test(event.key)) {
        set(row, column, event.key);
        go(current.row + 1, current.cell);
      } else return;
    } else if (event.key === "Enter" || event.key === "F2")
      setEditing(row.goal[column] ?? "");
    else if (event.key.length === 1) setEditing(event.key);
    else return;
    event.preventDefault();
  }
  function paste(event: ClipboardEvent, startRow: number, startCell: number) {
    event.preventDefault();
    if (disabled) return;
    const cells = pastedCells(event.clipboardData);
    let skipped = 0;
    const changes = cells.flatMap((line, index) => {
      const row = rows[startRow + index];
      if (!row) {
        skipped += line.length;
        return [];
      }
      let goal = row.goal;
      line.forEach((raw, offset) => {
        const column = columns[startCell + offset];
        const value = column && cellValue(column, raw);
        if (value === undefined) skipped++;
        else goal = withField(goal, column, value);
      });
      return goal === row.goal ? [] : [changed(row, goal)];
    });
    apply(changes);
    setMessage(
      `Beillesztve: ${changes.length} sor.` +
        (skipped
          ? ` ${skipped} cella kimaradt: üres cél, ismeretlen célfajta vagy nincs hozzá sor és oszlop.`
          : ""),
    );
  }
  const target = strands.find((strand) => strand.id === area);
  function add() {
    if (!target || stage === undefined) return;
    const goal = { id: newGoalId(), text: "" };
    onChange((old) =>
      old.map((strand) =>
        strand.id === area
          ? withStage(
              strand,
              stage,
              { outcomes: [...goalsOf(strand, stage), goal] },
              order,
            )
          : strand,
      ),
    );
    setAt({ row: rows.length, cell: 0 });
    setEditing("");
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <Select
          aria-label="Célfajta szűrő"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Minden célfajta</option>
          {goalTypes.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          <option value="none">Nincs megadva</option>
        </Select>
        <Select
          aria-label="Állapot szűrő"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">Minden állapot</option>
          <option value="changed">Csak a módosítottak</option>
          <option value="unused">Nincs rá épülő modul</option>
        </Select>
        <Input
          type="search"
          aria-label="Keresés a célokban"
          placeholder="Keresés a szövegben"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {rows.length} cél · Nyilak: mozgás · Enter: szerkesztés, majd a
        következő sor · 1–6: célfajta · Google Táblázatból több cella is
        beilleszthető
      </p>
      <div
        ref={table}
        className="max-h-[70vh] overflow-auto rounded-sm border bg-background"
      >
        <Table
          role="grid"
          aria-label="Szakaszcélok"
          className="min-w-[68rem] table-fixed"
        >
          <TableHeader className="sticky top-0 z-10 bg-muted">
            <TableRow>
              <TableHead className="w-24 px-3">Szakasz</TableHead>
              <TableHead className="w-32 px-3">Terület</TableHead>
              <TableHead className="px-3">Szakaszcél</TableHead>
              <TableHead className="w-40 px-3">Célfajta</TableHead>
              <TableHead className="w-44 px-3">Megjegyzés</TableHead>
              <TableHead className="w-20 px-3">Modulok</TableHead>
              <TableHead className="w-24 px-3">Állapot</TableHead>
              <TableHead className="w-12 px-3">
                <span className="sr-only">Törlés</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const { goal, strand } = row;
              const names = modules(row);
              const live = published(strand.id, goal.id);
              const badge = status(strand.id, goal, row.stage);
              return (
                <TableRow key={strand.id + "#" + goal.id}>
                  <TableCell className="px-3 py-2 text-muted-foreground">
                    {row.stage === noStage
                      ? "Szakasz nélkül"
                      : `${stages[row.stage].yearGroups.join("–")}. évf.`}
                  </TableCell>
                  <TableCell className="px-3 py-2 text-muted-foreground">
                    {strand.name}
                  </TableCell>
                  {columns.map((column, cell) => {
                    const here = current.row === index && current.cell === cell;
                    const open = here && editing !== undefined;
                    return (
                      <TableCell
                        key={column}
                        data-cell={`${index}:${cell}`}
                        tabIndex={here && !open ? 0 : -1}
                        className="cursor-cell border-l p-0 focus:ring-2 focus:ring-ring focus:outline-none focus:ring-inset"
                        onFocus={(e) => {
                          if (e.target === e.currentTarget && !here)
                            setAt({ row: index, cell });
                        }}
                        onDoubleClick={() => {
                          if (disabled || open || column === "x-bps-goalType")
                            return;
                          setAt({ row: index, cell });
                          setEditing(goal[column] ?? "");
                        }}
                        onKeyDown={(e) => {
                          if (e.target === e.currentTarget) key(e, row, column);
                          else if (e.key === "Escape" && !open) go(index, cell);
                        }}
                        onPaste={(e) => {
                          if (!open) paste(e, index, cell);
                        }}
                      >
                        {open ? (
                          <CellEditor
                            label={labels[column]}
                            initial={editing}
                            finish={(value, down, right) => {
                              // A new row left without a text is dropped.
                              if (!goal.text && !value?.trim())
                                apply([changed(row)]);
                              else if (value !== undefined)
                                set(row, column, value);
                              setEditing(undefined);
                              if (value === undefined || down || right)
                                go(index + down, cell + right);
                            }}
                          />
                        ) : column === "x-bps-goalType" ? (
                          <select
                            tabIndex={-1}
                            aria-label={"Célfajta: " + goal.text}
                            disabled={disabled}
                            value={goal[column] ?? ""}
                            className="w-full border-0 bg-transparent px-2 py-2"
                            onChange={(e) =>
                              apply([
                                changed(
                                  row,
                                  withField(goal, column, e.target.value),
                                ),
                              ])
                            }
                          >
                            <option value="">Nincs megadva</option>
                            {goalTypes.map(({ id, name }) => (
                              <option key={id} value={id}>
                                {name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="min-h-9 px-3 py-2 [overflow-wrap:anywhere] whitespace-pre-line">
                            {goal[column] ||
                              (column === "text" && (
                                <span className="text-destructive">
                                  Írd be a célt
                                </span>
                              ))}
                            {column === "text" &&
                              live &&
                              live.text !== goal.text && (
                                <del className="mt-1 block text-xs text-muted-foreground">
                                  {live.text}
                                </del>
                              )}
                          </div>
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell
                    className="border-l px-3 py-2"
                    title={names.join("\n")}
                  >
                    {names.length || "–"}
                  </TableCell>
                  <TableCell className="px-3 py-2">
                    {badge && <Badge>{badge}</Badge>}
                  </TableCell>
                  <TableCell className="p-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={disabled || names.length > 0}
                      title={
                        names.length
                          ? "Amíg más cél épít rá, nem törölhető."
                          : "Törlés"
                      }
                      aria-label={"Törlés: " + (goal.text || "új cél")}
                      onClick={() => apply([changed(row)])}
                    >
                      <Trash2 size={16} aria-hidden />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !target || stage === undefined}
          onClick={add}
        >
          <Plus size={16} aria-hidden />
          Új sor
        </Button>
        {(!target || stage === undefined) && (
          <span className="text-sm text-muted-foreground">
            Új sorhoz válassz területet és szakaszt.
          </span>
        )}
      </div>
      <p role="status" className="text-sm">
        {message}
      </p>
    </div>
  );
}
