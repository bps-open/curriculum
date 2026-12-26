import { useMemo, useState } from "react";
import { Trash2, Undo2 } from "lucide-react";
import {
  Badge,
  Button,
  CheckboxField,
  DataGrid,
  FieldGroup,
  formatGridNumber,
  Input,
  moveDataGridRows,
  parseGridNumber,
  sortDataGridRows,
  useLabels,
  type DataGridChange,
  type DataGridColumn,
  type DataGridLayout,
  type DataGridSort,
} from "../../src";

type Item = {
  id: string;
  group: string;
  name: string;
  status: string;
  sep: string;
  oct: string;
  nov: string;
  dec: string;
  note: string;
  /** Removed on the next save; until then it can be brought back. */
  deleted?: boolean;
};

const getRowId = (item: Item) => item.id;
const groupBy = (item: Item) => item.group;
const months = ["sep", "oct", "nov", "dec"] as const;
const toNumber = (text: string) => (text === "" ? null : Number(text));
const yearly = (item: Item) => months.reduce((sum, month) => sum + Number(item[month]), 0);
const kept = (rows: Item[]) => rows.filter((item) => !item.deleted);

function sample(en: boolean): Item[] {
  const t = (hu: string, english: string) => (en ? english : hu);
  const income = t("Bevételek", "Income");
  const running = t("Működés", "Running costs");
  const programme = t("Programok", "Programme");
  const row = (id: string, group: string, name: string, status: string, amounts: string, note = "") => {
    const [sep, oct, nov, dec] = amounts.split(" ");
    return { id, group, name, status, sep, oct, nov, dec, note };
  };
  return [
    row("1", income, t("Támogatói díjak", "Supporter fees"), "done", "2400000 2400000 2450000 2450000"),
    row("2", income, t("Pályázat", "Grant"), "open", "0 0 1200000 0", t("Az összeg még változhat.", "The amount may still change.")),
    row("3", running, t("Bérleti díj", "Rent"), "done", "-650000 -650000 -650000 -650000"),
    row("4", running, t("Rezsi", "Utilities"), "open", "-120000 -160000 -210000 -240000", t("A téli hónapokra a tavalyi fogyasztásból számoltunk, januárban nézzük át újra.", "Winter months are based on last year. Review again in January.")),
    row("5", running, t("Takarítás", "Cleaning"), "done", "-180000 -180000 -180000 -180000"),
    row("6", programme, t("Őszi kirándulás", "Autumn trip"), "done", "0 -480000 0 0"),
    row("7", programme, t("Kerti szerszámok", "Garden tools"), "paused", "-60000 0 0 0", t("Tavasszal folytatjuk.", "Continues in spring.")),
    row("8", programme, t("Téli ünnep", "Winter celebration"), "open", "0 0 -40000 -150000"),
  ];
}

export default function DataGridExample() {
  const language = useLabels().language;
  const en = language === "en";
  const [saved] = useState(() => sample(en));
  const [history, setHistory] = useState(() => ({
    rows: saved,
    past: [] as Item[][],
    future: [] as Item[][],
  }));
  const [sort, setSort] = useState<DataGridSort>();
  const [selected, setSelected] = useState<string[]>([]);
  const [layout, setLayout] = useState<DataGridLayout>({ order: [], widths: {}, hidden: [] });
  const items = history.rows;

  const save = (rows: Item[]) =>
    setHistory((old) => ({ rows, past: [...old.past, old.rows], future: [] }));
  const undo = () =>
    setHistory((old) =>
      old.past.length
        ? { rows: old.past.at(-1)!, past: old.past.slice(0, -1), future: [old.rows, ...old.future] }
        : old,
    );
  const redo = () =>
    setHistory((old) =>
      old.future.length
        ? { rows: old.future[0], past: [...old.past, old.rows], future: old.future.slice(1) }
        : old,
    );

  const columns = useMemo(() => {
    const amount = new Intl.NumberFormat(language);
    const names = en ? ["Sep", "Oct", "Nov", "Dec"] : ["Szept.", "Okt.", "Nov.", "Dec."];
    const options = [
      { value: "open", label: en ? "Open" : "Nyitott" },
      { value: "done", label: en ? "Done" : "Kész" },
      { value: "paused", label: en ? "Paused" : "Szünetel" },
    ];
    const tones = { open: "info", done: "success", paused: "warning" } as const;
    const list: DataGridColumn<Item>[] = [
      { id: "name", header: en ? "Item" : "Tétel", width: 180, pinned: true, sortable: true, editor: "text", value: (item) => item.name },
      {
        id: "status",
        header: en ? "Status" : "Állapot",
        width: 120,
        sortable: true,
        editor: { options },
        value: (item) => options.find(({ value }) => value === item.status)?.label ?? "",
        cell: (item) =>
          item.status && (
            <Badge variant={tones[item.status as keyof typeof tones]}>
              {options.find(({ value }) => value === item.status)?.label}
            </Badge>
          ),
      },
      ...months.map(
        (month, index): DataGridColumn<Item> => ({
          id: month,
          header: names[index],
          width: 108,
          align: "end",
          sortable: true,
          editor: "text",
          value: (item) => formatGridNumber(item[month], language),
          cell: (item) => (item[month] === "" ? "" : amount.format(Number(item[month]))),
          number: (item) => toNumber(item[month]),
          parse: (text) => parseGridNumber(text, language),
          total: (rows) => amount.format(kept(rows).reduce((sum, item) => sum + Number(item[month]), 0)),
        }),
      ),
      // Computed: no editor, so it can be read and copied but not overwritten.
      { id: "sum", header: en ? "Total" : "Összesen", width: 120, align: "end", sortable: true, value: (item) => formatGridNumber(yearly(item), language), cell: (item) => amount.format(yearly(item)), number: yearly, total: (rows) => amount.format(kept(rows).reduce((sum, item) => sum + yearly(item), 0)) },
      { id: "note", header: en ? "Note" : "Megjegyzés", width: 280, editor: "multiline", value: (item) => item.note },
    ];
    return list;
  }, [language, en]);
  const rows = useMemo(
    () => sortDataGridRows(items, columns, sort, language),
    [items, columns, sort, language],
  );

  // One action, one save: a paste of forty cells is a single step to undo.
  const change = (changes: DataGridChange[]) =>
    save(
      items.map((item) =>
        changes
          .filter(({ rowId }) => rowId === item.id)
          .reduce((next, { columnId, value }) => ({ ...next, [columnId]: value }), item),
      ),
    );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="xs" disabled={!history.past.length} onClick={undo}>
          {en ? "Undo" : "Visszavonás"}
        </Button>
        <Button type="button" variant="outline" size="xs" disabled={!history.future.length} onClick={redo}>
          {en ? "Redo" : "Újra"}
        </Button>
      </div>
      <DataGrid
        label={en ? "Budget items" : "Költségvetési tételek"}
        className="max-h-[70vh]"
        columns={columns}
        rows={rows}
        getRowId={getRowId}
        onChange={change}
        onUndo={undo}
        onRedo={redo}
        groupBy={groupBy}
        totalLabel={en ? "Balance (HUF)" : "Egyenleg (Ft)"}
        sort={sort}
        onSortChange={setSort}
        selectedRows={selected}
        onSelectedRowsChange={setSelected}
        selectionActions={(rowIds) => (
          <>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => change(rowIds.map((rowId) => ({ rowId, columnId: "status", value: "done" })))}
            >
              {en ? "Mark as done" : "Legyen kész"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => {
                save(items.map((item) => (rowIds.includes(item.id) ? { ...item, deleted: true } : item)));
                setSelected([]);
              }}
            >
              {en ? "Delete" : "Törlés"}
            </Button>
          </>
        )}
        onMoveRows={(move) => {
          // Moving into another group is this application's decision, not the grid's.
          const group = items.find((item) => item.id === move.targetId)!.group;
          save(
            moveDataGridRows(items, getRowId, move).map((item) =>
              move.rowIds.includes(item.id) ? { ...item, group } : item,
            ),
          );
        }}
        rowState={(item) => {
          if (item.deleted) return "deleted";
          const before = saved.find(({ id }) => id === item.id);
          if (!before) return "new";
          return JSON.stringify(before) === JSON.stringify(item) ? undefined : "changed";
        }}
        rowActions={(item) => (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`${item.deleted ? (en ? "Restore" : "Visszaállítás") : en ? "Delete" : "Törlés"}: ${item.name}`}
            onClick={() =>
              save(
                items.map((other) =>
                  other.id === item.id ? { ...item, deleted: item.deleted ? undefined : true } : other,
                ),
              )
            }
          >
            {item.deleted ? <Undo2 aria-hidden /> : <Trash2 aria-hidden />}
          </Button>
        )}
        addRowLabel={en ? "Add item" : "Új tétel"}
        onAddRow={(group = "") => {
          const end = items.map((item) => item.group).lastIndexOf(group) + 1;
          const item = {
            id: `new-${items.length + 1}`, group, name: "", status: "open", sep: "", oct: "", nov: "", dec: "", note: "",
          };
          save([...items.slice(0, end), item, ...items.slice(end)]);
        }}
        layout={layout}
        onLayoutChange={setLayout}
      />
      <FieldGroup legend={en ? "Visible columns" : "Látható oszlopok"}>
        <div className="flex flex-wrap gap-x-5">
          {columns
            .filter((column) => !column.pinned)
            .map(({ id, header }) => (
              <CheckboxField key={id} label={header}>
                <Input
                  type="checkbox"
                  checked={!layout.hidden.includes(id)}
                  onChange={(event) =>
                    setLayout({
                      ...layout,
                      hidden: event.target.checked
                        ? layout.hidden.filter((item) => item !== id)
                        : [...layout.hidden, id],
                    })
                  }
                />
              </CheckboxField>
            ))}
        </div>
      </FieldGroup>
    </div>
  );
}
