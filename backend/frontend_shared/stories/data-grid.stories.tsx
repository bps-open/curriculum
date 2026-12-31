import preview, { describe } from "../.storybook/preview";
import DataGridExample from "../examples/components/data-grid";
import { Button, DataGrid, EmptyState, formatGridNumber, type DataGridColumn } from "../src";

type Item = { id: string; name: string; amount: number };
const items: Item[] = [
  { id: "1", name: "Test Karbantartás", amount: 480000 },
  { id: "2", name: "Test Kerti szerszámok és növények a tavaszi ültetéshez", amount: 60000 },
  { id: "3", name: "Test Visszatérítés", amount: -120000 },
];
const columns: DataGridColumn<unknown>[] = [
  { id: "name", header: "Tétel", width: 220, pinned: true, sortable: true, value: (row) => (row as Item).name },
  {
    id: "amount",
    header: "Összeg (Ft)",
    width: 140,
    align: "end",
    value: (row) => formatGridNumber((row as Item).amount, "hu"),
    cell: (row) => (row as Item).amount.toLocaleString("hu"),
    number: (row) => (row as Item).amount,
    total: (rows) => rows.reduce<number>((sum, row) => sum + (row as Item).amount, 0).toLocaleString("hu"),
  },
];

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/DataGrid",
  component: DataGrid,
  id: "data-grid",
  parameters: describe("data-grid"),
  args: {
    label: "Kiadások",
    rows: items,
    columns,
    getRowId: (row: unknown) => (row as Item).id,
    totalLabel: "Összesen",
  },
});

export const Example = meta.story({ name: "Szerkeszthető költségvetés", render: () => <DataGridExample /> });
/** Nincs `onChange`: a cellák kijelölhetők és másolhatók, de nem írhatók át. */
export const ReadOnly = meta.story({ name: "Csak olvasható" });
/** A fejléc már látszik, a sorok helyén vázak állnak. */
export const Loading = meta.story({ name: "Betöltés közben", args: { rows: [], loading: true } });
/** Az üres állapot elmondja, hogyan lesz adat. */
export const Empty = meta.story({
  name: "Üres",
  args: {
    rows: [],
    empty: <EmptyState message="Még nincs tétel. Add hozzá az elsőt." action={<Button size="xs">Új tétel</Button>} />,
  },
});
/** A tétel neve a helyén marad, az összegek oldalra görgethetők. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone" },
  globals: { viewport: { value: "mobile1" } },
  render: () => (
    <div className="p-4">
      <DataGridExample />
    </div>
  ),
});
