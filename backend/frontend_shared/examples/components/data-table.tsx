import { useState } from "react";
import {
  useLabels,
  DataTable,
  DensityToggle,
  EmptyState,
  Pagination,
  StatusBadge,
  useTableDensity,
  type DataTableSort,
} from "../../src";

export default function DataTableExample() {
  const en = useLabels().language === "en";
  const tasks = [
    { id: 1, title: en ? "Example Research plan" : "Test Kutatási terv", points: 12, done: true },
    {
      id: 2,
      title: en ? "Example Learning journal" : "Test Tanulási napló",
      points: 8,
      done: false,
    },
    { id: 3, title: en ? "Example Presentation" : "Test Bemutató", points: 20, done: false },
  ];
  const status = (task: (typeof tasks)[number]) => (
    <StatusBadge tone={task.done ? "success" : "warning"}>
      {task.done ? (en ? "Done" : "Kész") : en ? "Open" : "Nyitott"}
    </StatusBadge>
  );

  const [density, setDensity] = useTableDensity("ui-example");
  const [sort, setSort] = useState<DataTableSort>({ id: "title", direction: "asc" });
  const [page, setPage] = useState(1);
  const direction = sort.direction === "asc" ? 1 : -1;
  const rows = [...tasks].sort(
    (a, b) =>
      direction *
      (sort.id === "points"
        ? a.points - b.points
        : a.title.localeCompare(b.title, en ? "en" : "hu")),
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="hidden items-center gap-3 md:flex">
        <DensityToggle density={density} onDensityChange={setDensity} />
        <span className="text-sm text-muted-foreground" role="status">
          {en ? "Row height" : "Sormagasság"}: {density === "compact" ? 32 : 36} px
        </span>
      </div>
      <DataTable
        label={en ? "Assignments" : "Feladatok"}
        rows={rows}
        getRowId={(task) => task.id}
        density={density}
        sort={sort}
        onSortChange={setSort}
        columns={[
          {
            id: "title",
            header: en ? "Assignment" : "Feladat",
            sortable: true,
            cell: (task) => task.title,
          },
          { id: "status", header: en ? "Status" : "Állapot", cell: status },
          {
            id: "points",
            header: en ? "Points" : "Pont",
            sortable: true,
            align: "end",
            cell: (task) => task.points,
          },
        ]}
        empty={<EmptyState message={en ? "No assignments yet." : "Még nincs feladat."} />}
        mobile={{
          title: (task) => task.title,
          status,
          aside: (task) => (en ? `${task.points} points` : `${task.points} pont`),
        }}
      />
      <Pagination page={page} pageSize={25} total={60} onPageChange={setPage} />
    </div>
  );
}
