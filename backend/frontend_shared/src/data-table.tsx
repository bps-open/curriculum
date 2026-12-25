import { useLabels } from "./labels";
import { useCallback, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { Skeleton } from "./skeleton";
import { Switch } from "./switch";
import { cn, formatCount } from "./utils";

export type TableDensity = "default" | "compact";

export type DataTableColumn<Row> = {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /** Numbers and amounts are right-aligned with tabular figures. */
  align?: "start" | "end";
  /** Only columns the server can order by. */
  sortable?: boolean;
  className?: string;
};

export type DataTableSort = { id: string; direction: "asc" | "desc" };

/**
 * A dense staff table: 36px rows (32px with `density="compact"`), a sticky
 * muted header, scrolling inside its own frame. Below 768px the rows become a
 * card list from `mobile`. The application owns the columns, the data, the
 * sort and the page (both in the URL) and the row actions.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  getRowId,
  density = "default",
  sort,
  onSortChange,
  loading = false,
  empty,
  mobile,
}: {
  label: string;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowId: (row: Row) => string | number;
  density?: TableDensity;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  loading?: boolean;
  /** Shown in the table body when there are no rows (EmptyState). */
  empty?: ReactNode;
  mobile: {
    title: (row: Row) => ReactNode;
    /** The StatusBadge, on its own line under the title with its full label. */
    status?: (row: Row) => ReactNode;
    meta?: (row: Row) => ReactNode[];
    aside?: (row: Row) => ReactNode;
  };
}) {
  const compact = density === "compact";
  const cellClass = cn(
    "px-3 align-middle whitespace-nowrap",
    compact ? "h-8 text-[13px]" : "h-9",
  );
  const skeletonRows = Array.from({ length: 5 }, (_, index) => index);

  return (
    <div data-density={density}>
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="hidden max-h-[70vh] overflow-auto rounded-lg border bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:block"
      >
        <table
          className="w-full text-left text-sm"
          aria-busy={loading || undefined}
        >
          <thead className="sticky top-0 z-10 bg-muted text-muted-foreground">
            <tr>
              {columns.map((column) => {
                const active =
                  sort?.id === column.id ? sort.direction : undefined;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={
                      active === "asc"
                        ? "ascending"
                        : active === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={cn(
                      cellClass,
                      "font-semibold",
                      column.align === "end" && "text-right",
                      column.className,
                    )}
                  >
                    {column.sortable && onSortChange ? (
                      <button
                        type="button"
                        className={cn(
                          "inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          active && "text-foreground",
                        )}
                        onClick={() =>
                          onSortChange({
                            id: column.id,
                            direction: active === "asc" ? "desc" : "asc",
                          })
                        }
                      >
                        {column.header}
                        {active === "asc" && (
                          <ArrowUp aria-hidden className="size-3.5" />
                        )}
                        {active === "desc" && (
                          <ArrowDown aria-hidden className="size-3.5" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading
              ? skeletonRows.map((index) => (
                  <tr key={index} className="border-b last:border-0">
                    {columns.map((column) => (
                      <td key={column.id} className={cellClass}>
                        <Skeleton className="h-3.5 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    className="border-b last:border-0 hover:bg-muted/60"
                  >
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={cn(
                          cellClass,
                          column.align === "end" && "text-right tabular-nums",
                          column.className,
                        )}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ul
        aria-label={label}
        className="flex flex-col md:hidden"
        aria-busy={loading || undefined}
      >
        {loading
          ? skeletonRows.map((index) => (
              <li key={index} className="flex flex-col gap-2 border-b py-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56" />
              </li>
            ))
          : rows.map((row) => {
              const meta = (mobile.meta?.(row) ?? []).filter(Boolean);
              return (
                <li
                  key={getRowId(row)}
                  className="flex min-h-11 items-start gap-3 border-b py-3 last:border-0"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="font-semibold break-all">
                      {mobile.title(row)}
                    </div>
                    {mobile.status && (
                      <div className="py-0.5">{mobile.status(row)}</div>
                    )}
                    {meta.length > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {meta.map((value, index) => (
                          <span key={index}>
                            {index > 0 && <span aria-hidden> · </span>}
                            {value}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                  {mobile.aside && (
                    <div className="shrink-0">{mobile.aside(row)}</div>
                  )}
                </li>
              );
            })}
        {!loading && rows.length === 0 && <li>{empty}</li>}
      </ul>
    </div>
  );
}

function readDensity(key: string): TableDensity {
  try {
    return window.localStorage.getItem(key) === "compact"
      ? "compact"
      : "default";
  } catch {
    return "default";
  }
}

/** The "Tömör" choice of one list, remembered by this browser. */
export function useTableDensity(
  key: string,
): [TableDensity, (density: TableDensity) => void] {
  const storageKey = `bps-table-density:${key}`;
  const [density, setState] = useState<TableDensity>(() =>
    readDensity(storageKey),
  );
  const setDensity = useCallback(
    (next: TableDensity) => {
      setState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Private mode or blocked storage: the choice lasts until reload.
      }
    },
    [storageKey],
  );
  return [density, setDensity];
}

/** The toolbar's "Tömör" switch (32px rows), at once and without Save. Desktop only: phones use cards. */
export function DensityToggle({
  density,
  onDensityChange,
  className,
}: {
  density: TableDensity;
  onDensityChange: (density: TableDensity) => void;
  className?: string;
}) {
  const labels = useLabels();
  return (
    <span className={cn("hidden md:inline-flex", className)}>
      <Switch
        label={labels.compact}
        checked={density === "compact"}
        onCheckedChange={(checked) =>
          onDensityChange(checked ? "compact" : "default")
        }
      />
    </span>
  );
}

/**
 * "1–50 / 1 234", previous and next, and the page size. The page lives in
 * the URL; there are no page number buttons.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizes = [25, 50, 100],
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizes?: number[];
  className?: string;
}) {
  const labels = useLabels();
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav
      aria-label={labels.pagination}
      className={cn(
        "flex flex-wrap items-center justify-end gap-3 text-sm",
        className,
      )}
    >
      {onPageSizeChange && (
        <label className="hidden items-center gap-2 text-muted-foreground sm:flex">
          {labels.perPage}
          <select
            className="bps-select h-9 rounded-sm border border-input bg-background pr-9 pl-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {pageSizes.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      )}
      <span className="text-muted-foreground tabular-nums" aria-live="polite">
        {`${formatCount(first)}–${formatCount(last)} / ${formatCount(total)}`}
      </span>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon-xs"
          aria-label={labels.previousPage}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-xs"
          aria-label={labels.nextPage}
          disabled={last >= total}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </nav>
  );
}
