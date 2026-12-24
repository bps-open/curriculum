import { useState } from "react";
import {
  DataTable,
  DensityToggle,
  EmptyState,
  Pagination,
  StatusBadge,
  useTableDensity,
  type DataTableSort,
} from "../../src";

const tasks = [
  { id: 1, title: "Test Kutatási terv", points: 12, done: true },
  { id: 2, title: "Test Tanulási napló", points: 8, done: false },
  { id: 3, title: "Test Bemutató", points: 20, done: false },
];
const status = (task: (typeof tasks)[number]) => (
  <StatusBadge tone={task.done ? "success" : "warning"}>{task.done ? "Kész" : "Nyitott"}</StatusBadge>
);

export default function DataTableExample() {
  const [density, setDensity] = useTableDensity("ui-example");
  const [sort, setSort] = useState<DataTableSort>({ id: "title", direction: "asc" });
  const [page, setPage] = useState(1);
  const direction = sort.direction === "asc" ? 1 : -1;
  const rows = [...tasks].sort(
    (a, b) =>
      direction * (sort.id === "points" ? a.points - b.points : a.title.localeCompare(b.title, "hu")),
  );
  return (
    <div className="flex flex-col gap-3">
      <DensityToggle density={density} onDensityChange={setDensity} />
      <DataTable
        label="Feladatok"
        rows={rows}
        getRowId={(task) => task.id}
        density={density}
        sort={sort}
        onSortChange={setSort}
        columns={[
          { id: "title", header: "Feladat", sortable: true, cell: (task) => task.title },
          { id: "status", header: "Állapot", cell: status },
          { id: "points", header: "Pont", sortable: true, align: "end", cell: (task) => task.points },
        ]}
        empty={<EmptyState message="Még nincs feladat." />}
        mobile={{ title: (task) => task.title, status, aside: (task) => `${task.points} pont` }}
      />
      <Pagination page={page} pageSize={25} total={60} onPageChange={setPage} />
    </div>
  );
}
