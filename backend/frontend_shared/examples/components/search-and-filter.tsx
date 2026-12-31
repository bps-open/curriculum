import { useState } from "react";
import {
  useLabels,
  Button,
  DataTable,
  EmptyState,
  Field,
  FilterBar,
  FilterSheet,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
} from "../../src";

const pageSize = 5;
/** Accents and capitals do not matter while searching. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export default function SearchAndFilterExample() {
  const en = useLabels().language === "en";
  const topics = en
    ? ["Emotions", "Relationships", "Communication", "Decisions", "Movement", "Nutrition", "Sleep"]
    : ["Érzelmek", "Kapcsolatok", "Kommunikáció", "Döntések", "Mozgás", "Étkezés", "Alvás"];
  const modules = topics.flatMap((topic, index) => [
    { id: `${index}-9`, name: `${en ? "Example" : "Test"} ${topic} 1`, grade: "9", ready: index % 3 !== 0 },
    { id: `${index}-10`, name: `${en ? "Example" : "Test"} ${topic} 2`, grade: "10", ready: index % 2 === 0 },
  ]);

  // In an application these live in the URL, so the list can be shared.
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ grade: "", status: "" });
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(filters);
  const [open, setOpen] = useState(false);

  const gradeName = (grade: string) => (en ? `Grade ${grade}` : `${grade}. évfolyam`);
  const statusName = (status: string) =>
    status === "ready" ? (en ? "Ready" : "Kész") : en ? "Draft" : "Tervezet";
  const narrow = (next: Partial<typeof filters>) => {
    setFilters({ ...filters, ...next });
    setPage(1);
  };
  const clear = () => {
    setQuery("");
    narrow({ grade: "", status: "" });
  };
  const found = modules.filter(
    ({ name, grade, ready }) =>
      plain(name).includes(plain(query)) &&
      (!filters.grade || grade === filters.grade) &&
      (!filters.status || ready === (filters.status === "ready")),
  );
  const status = ({ ready }: (typeof modules)[number]) => (
    <StatusBadge tone={ready ? "success" : "default"}>{statusName(ready ? "ready" : "draft")}</StatusBadge>
  );
  return (
    <div className="flex flex-col gap-3">
      <FilterBar
        search={
          <SearchInput
            label={en ? "Find a module" : "Modul keresése"}
            placeholder={en ? "Module name" : "Modul neve"}
            value={query}
            onSearch={(value) => {
              setQuery(value);
              setPage(1);
            }}
          />
        }
        filterCount={[filters.grade, filters.status].filter(Boolean).length}
        onOpenFilters={() => {
          setDraft(filters);
          setOpen(true);
        }}
        chips={[
          ...(filters.grade
            ? [{ key: "grade", label: gradeName(filters.grade), onRemove: () => narrow({ grade: "" }) }]
            : []),
          ...(filters.status
            ? [{ key: "status", label: statusName(filters.status), onRemove: () => narrow({ status: "" }) }]
            : []),
        ]}
        onClearAll={clear}
      />
      <p role="status" className="text-sm text-muted-foreground">
        {en ? `${found.length} modules` : `${found.length} modul`}
      </p>
      <DataTable
        label={en ? "Modules" : "Modulok"}
        rows={found.slice((page - 1) * pageSize, page * pageSize)}
        getRowId={(row) => row.id}
        columns={[
          { id: "name", header: en ? "Module" : "Modul", cell: (row) => row.name },
          { id: "grade", header: en ? "Grade" : "Évfolyam", cell: (row) => gradeName(row.grade) },
          { id: "status", header: en ? "Status" : "Állapot", cell: status },
        ]}
        mobile={{ title: (row) => row.name, status, meta: (row) => [gradeName(row.grade)] }}
        empty={
          <EmptyState
            message={en ? "No module matches the search and filters." : "Nincs a keresésnek és a szűrőknek megfelelő modul."}
            action={
              <Button variant="secondary" size="xs" onClick={clear}>
                {en ? "Clear search and filters" : "Keresés és szűrők törlése"}
              </Button>
            }
          />
        }
      />
      {found.length > pageSize && (
        <Pagination page={page} pageSize={pageSize} total={found.length} onPageChange={setPage} />
      )}
      <FilterSheet
        open={open}
        onOpenChange={setOpen}
        onReset={() => setDraft({ grade: "", status: "" })}
        onApply={() => {
          narrow(draft);
          setOpen(false);
        }}
      >
        <Field label={en ? "Grade" : "Évfolyam"}>
          <Select value={draft.grade} onChange={(event) => setDraft({ ...draft, grade: event.target.value })}>
            <option value="">{en ? "All" : "Mind"}</option>
            <option value="9">{gradeName("9")}</option>
            <option value="10">{gradeName("10")}</option>
          </Select>
        </Field>
        <Field label={en ? "Status" : "Állapot"}>
          <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
            <option value="">{en ? "All" : "Mind"}</option>
            <option value="ready">{statusName("ready")}</option>
            <option value="draft">{statusName("draft")}</option>
          </Select>
        </Field>
      </FilterSheet>
    </div>
  );
}
