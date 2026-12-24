import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "@bps/ui/react";

type Column = { key: string; label: string };
export function RubricTable({
  rows,
  columns,
  cell,
  actions,
  label = "Értékelési rubrika",
  caption = "Értékelési rubrika · egy sor egy értékelési szempont",
  className = "curriculum-rubric",
}: {
  rows: any[];
  columns: Column[];
  cell: (row: any, key: string, index: number) => ReactNode;
  actions?: (index: number) => ReactNode;
  label?: string;
  caption?: string;
  className?: string;
}) {
  return (
    <TableScrollArea label={label} className="rubric-scroll">
      <Table className={className}>
        <TableCaption>{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.key}>{c.label}</TableHead>
            ))}
            {actions && <TableHead>Sorműveletek</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={row.id ?? index}>
              {columns.map((c, col) =>
                col === 0 ? (
                  <TableHead key={c.key} scope="row">
                    {cell(row, c.key, index)}
                  </TableHead>
                ) : (
                  <TableCell key={c.key}>{cell(row, c.key, index)}</TableCell>
                ),
              )}
              {actions && <TableCell>{actions(index)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScrollArea>
  );
}
export function rubricKeys(rows: any[]) {
  return [
    ...new Set([
      "criterion",
      "description",
      ...rows.flatMap((row) =>
        Object.keys(row).filter((key) => key !== "id" && !key.startsWith("x-")),
      ),
    ]),
  ];
}
