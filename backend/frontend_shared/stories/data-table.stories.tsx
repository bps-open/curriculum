import { useState } from "react";
import preview, { describe } from "../.storybook/preview";
import DataTableExample from "../examples/components/data-table";
import {
  Button,
  DataTable,
  DensityToggle,
  EmptyState,
  Pagination,
  StatusBadge,
  useTableDensity,
  type DataTableSort,
} from "../src";

type Module = { id: number; name: string; ready: boolean; sessions: number };
const modules: Module[] = [
  { id: 1, name: "Test Érzelmek", ready: true, sessions: 6 },
  { id: 2, name: "Test Önismeret, kapcsolatok és közösségi felelősségvállalás", ready: false, sessions: 12 },
  { id: 3, name: "Test Mozgás", ready: true, sessions: 8 },
];
const status = ({ ready }: Module) => (
  <StatusBadge tone={ready ? "success" : "default"}>{ready ? "Kész" : "Tervezet"}</StatusBadge>
);

type Invoice = { id: number; partner: string; area: string; date: string; paid: boolean; amount: number };
const invoices = Array.from({ length: 240 }, (_, index): Invoice => ({
  id: index + 1,
  partner: `Test Partner ${String(((index * 37) % 60) + 1).padStart(2, "0")}`,
  area: ["Épület", "Tanulás", "Közösség", "Étkezés"][index % 4],
  date: `2026-${String((index % 12) + 1).padStart(2, "0")}-${String(((index * 7) % 28) + 1).padStart(2, "0")}`,
  paid: index % 5 !== 0,
  amount: (((index * 53) % 97) + 3) * 4_500,
}));
const forint = new Intl.NumberFormat("hu");
const day = (date: string) => date.replaceAll("-", ". ") + ".";
const paid = (row: Invoice) => (
  <StatusBadge tone={row.paid ? "success" : "warning"}>{row.paid ? "Kifizetve" : "Fizetendő"}</StatusBadge>
);

function Invoices() {
  const [density, setDensity] = useTableDensity("ui-invoices");
  const [sort, setSort] = useState<DataTableSort>({ id: "date", direction: "desc" });
  const [page, setPage] = useState(1);
  // A real application asks the server for one sorted page.
  const sorted = [...invoices].sort((a, b) => {
    const order =
      sort.id === "amount" ? a.amount - b.amount : sort.id === "date" ? a.date.localeCompare(b.date) : a.partner.localeCompare(b.partner, "hu");
    return sort.direction === "asc" ? order : -order;
  });
  return (
    <div className="flex flex-col gap-3">
      <DensityToggle density={density} onDensityChange={setDensity} />
      <DataTable
        label="Számlák"
        rows={sorted.slice((page - 1) * 25, page * 25)}
        getRowId={(row) => row.id}
        density={density}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        columns={[
          { id: "partner", header: "Partner", sortable: true, cell: (row) => row.partner },
          { id: "area", header: "Terület", cell: (row) => row.area },
          { id: "date", header: "Kelt", sortable: true, cell: (row) => day(row.date) },
          { id: "status", header: "Állapot", cell: paid },
          { id: "amount", header: "Összeg (Ft)", sortable: true, align: "end", cell: (row) => forint.format(row.amount) },
        ]}
        mobile={{
          title: (row) => row.partner,
          status: paid,
          meta: (row) => [row.area, day(row.date)],
          aside: (row) => `${forint.format(row.amount)} Ft`,
        }}
      />
      <Pagination page={page} pageSize={25} total={invoices.length} onPageChange={setPage} />
    </div>
  );
}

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
/** 240 számla, 25 soros oldalakon. Kattints a Partner, a Kelt vagy az Összeg fejlécére. */
export const ManyRows = meta.story({ name: "Sok sor rendezéssel és lapozással", render: () => <Invoices /> });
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
