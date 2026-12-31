import preview, { describe } from "../.storybook/preview";
import DataTableExample from "../examples/components/data-table";
import { Button, DataTable, DensityToggle, EmptyState, Pagination, StatusBadge } from "../src";

type Module = { id: number; name: string; ready: boolean; sessions: number };
const modules: Module[] = [
  { id: 1, name: "Test Érzelmek", ready: true, sessions: 6 },
  { id: 2, name: "Test Önismeret, kapcsolatok és közösségi felelősségvállalás", ready: false, sessions: 12 },
  { id: 3, name: "Test Mozgás", ready: true, sessions: 8 },
];
const status = ({ ready }: Module) => (
  <StatusBadge tone={ready ? "success" : "default"}>{ready ? "Kész" : "Tervezet"}</StatusBadge>
);

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/DataTable",
  id: "tartalom-datatable",
  component: DataTable,
  subcomponents: { Pagination, DensityToggle },
  parameters: describe("data-table"),
  args: {
    label: "Modulok",
    rows: modules,
    getRowId: (row: unknown) => (row as Module).id,
    columns: [
      { id: "name", header: "Modul", cell: (row: unknown) => (row as Module).name },
      { id: "status", header: "Állapot", cell: (row: unknown) => status(row as Module) },
      { id: "sessions", header: "Alkalom", align: "end", cell: (row: unknown) => (row as Module).sessions },
    ],
    mobile: {
      title: (row: unknown) => (row as Module).name,
      status: (row: unknown) => status(row as Module),
      meta: (row: unknown) => [`${(row as Module).sessions} alkalom`],
    },
  },
});

export const Example = meta.story({ name: "Rendezhető feladatlista", render: () => <DataTableExample /> });
/** Az első betöltés: a sorok helyén vázak állnak, a fejléc már látszik. */
export const Loading = meta.story({ name: "Betöltés közben", args: { rows: [], loading: true } });
/** Még nincs adat: az üres állapot elmondja, hogyan lesz. */
export const Empty = meta.story({
  name: "Üres",
  args: {
    rows: [],
    empty: <EmptyState message="Még nincs modul. Hozd létre az elsőt." action={<Button size="xs">Új modul</Button>} />,
  },
});
/** Sikertelen betöltés: ugyanott, ahol az adat lenne, újrapróbálással. */
export const Failure = meta.story({
  name: "Hiba",
  args: {
    rows: [],
    empty: (
      <EmptyState
        message="Nem sikerült betölteni a modulokat."
        action={
          <Button size="xs" variant="outline">
            Újrapróbálom
          </Button>
        }
      />
    ),
  },
});
/** 32 px-es sorok. A felhasználó a DensityToggle kapcsolóval választja. */
export const Compact = meta.story({ name: "Tömör sorok", args: { density: "compact" } });
/** 768 px alatt minden sor kártya: cím, állapot és mellékadat. */
export const Phone = meta.story({
  name: "Telefonon",
  parameters: { screen: "phone", frameHeight: 460 },
  globals: { viewport: { value: "mobile1" } },
  decorators: [(Story) => <div className="p-4"><Story /></div>],
});
