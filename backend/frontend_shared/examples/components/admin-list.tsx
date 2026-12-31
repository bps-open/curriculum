import { useState } from "react";
import { Ellipsis, FileText, Inbox, Users } from "lucide-react";
import {
  useLabels,
  AdminPageHeader,
  AppFrame,
  Button,
  DataTable,
  DensityToggle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  FilterBar,
  FilterSheet,
  NavigationItem,
  Pagination,
  PrimaryNavigation,
  SearchInput,
  Select,
  StatusBadge,
  useTableDensity,
  type DataTableSort,
} from "../../src";

const pageSize = 8;

export default function AdminListExample() {
  const en = useLabels().language === "en";
  const names = en
    ? ["Demo Anna", "Demo Aron", "Demo Bence", "Demo Dora", "Demo Eszter", "Demo Gergo"]
    : ["Test Anna", "Test Áron", "Test Bence", "Test Dóra", "Test Eszter", "Test Gergő"];
  const schools = en ? ["Example Blue School", "Example Green School"] : ["Test Kék iskola", "Test Zöld iskola"];
  const applicants = Array.from({ length: 18 }, (_, index) => ({
    id: index + 1,
    name: `${names[index % names.length]} ${index + 1}`,
    school: schools[index % 2],
    grade: 5 + (index % 4),
    waiting: index % 3 !== 0,
  }));
  type Applicant = (typeof applicants)[number];

  const [density, setDensity] = useTableDensity("admin-list");
  const [query, setQuery] = useState("");
  const [school, setSchool] = useState("");
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<DataTableSort>({ id: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const clear = () => {
    setQuery("");
    setSchool("");
    setPage(1);
  };
  const found = applicants
    .filter((row) => row.name.toLowerCase().includes(query.toLowerCase()) && (!school || row.school === school))
    .sort(
      (a, b) =>
        (sort.direction === "asc" ? 1 : -1) *
        (sort.id === "grade"
          ? a.grade - b.grade
          : a.name.localeCompare(b.name, en ? "en" : "hu", { numeric: true })),
    );
  const status = (row: Applicant) => (
    <StatusBadge tone={row.waiting ? "warning" : "success"}>
      {row.waiting ? (en ? "Waiting for a reply" : "Válaszra vár") : en ? "Accepted" : "Elfogadva"}
    </StatusBadge>
  );
  const link = (row: Applicant) => (
    <a className="font-semibold text-link hover:underline" href={`#/applicants/${row.id}`}>
      {row.name}
    </a>
  );
  const menu = (row: Applicant) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={`${en ? "Actions" : "Műveletek"}: ${row.name}`}>
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem>{en ? "Send an email…" : "E-mail küldése…"}</DropdownMenuItem>
        <DropdownMenuItem>{en ? "Change status…" : "Állapot módosítása…"}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const pages = [
    { label: en ? "Applicants" : "Jelentkezők", icon: Users, active: true },
    { label: en ? "Open days" : "Nyílt napok", icon: Inbox },
    { label: en ? "Documents" : "Dokumentumok", icon: FileText },
  ];
  return (
    <AppFrame
      density="admin"
      width="full"
      primaryNavigation={
        <PrimaryNavigation as="nav" aria-label={en ? "Main menu" : "Főmenü"} className="gap-1">
          {pages.map(({ label, icon: Icon, active }) => (
            <NavigationItem key={label} asChild active={active}>
              <a href="#/admin-list">
                <Icon aria-hidden className="size-4" /> {label}
              </a>
            </NavigationItem>
          ))}
        </PrimaryNavigation>
      }
      mobileHeader={
        <header className="flex min-h-14 items-center border-b bg-background px-4 font-semibold md:hidden">
          {en ? "Example School" : "Test iskola"}
        </header>
      }
    >
      <main className="flex flex-col gap-4">
        <AdminPageHeader
          eyebrow={en ? "Admissions" : "Felvételi"}
          title={en ? "Applicants" : "Jelentkezők"}
          count={found.length}
          actions={<Button size="xs">{en ? "New applicant" : "Új jelentkező"}</Button>}
        />
        <FilterBar
          search={
            <SearchInput
              label={en ? "Find an applicant" : "Jelentkező keresése"}
              placeholder={en ? "Name" : "Név"}
              value={query}
              onSearch={(value) => {
                setQuery(value);
                setPage(1);
              }}
            />
          }
          filterCount={school ? 1 : 0}
          onOpenFilters={() => {
            setDraft(school);
            setOpen(true);
          }}
          actions={<DensityToggle density={density} onDensityChange={setDensity} />}
          chips={school ? [{ key: "school", label: school, onRemove: () => setSchool("") }] : []}
          onClearAll={clear}
        />
        <DataTable
          label={en ? "Applicants" : "Jelentkezők"}
          rows={found.slice((page - 1) * pageSize, page * pageSize)}
          getRowId={(row) => row.id}
          density={density}
          sort={sort}
          onSortChange={setSort}
          columns={[
            { id: "name", header: en ? "Name" : "Név", sortable: true, cell: link },
            { id: "status", header: en ? "Status" : "Állapot", cell: status },
            { id: "school", header: en ? "School" : "Iskola", cell: (row) => row.school },
            { id: "grade", header: en ? "Grade" : "Évfolyam", sortable: true, align: "end", cell: (row) => (en ? row.grade : `${row.grade}.`) },
            { id: "menu", header: <span className="sr-only">{en ? "Actions" : "Műveletek"}</span>, align: "end", cell: menu },
          ]}
          mobile={{
            title: link,
            status,
            meta: (row) => [row.school, en ? `Grade ${row.grade}` : `${row.grade}. évfolyam`],
            aside: menu,
          }}
          empty={
            <EmptyState
              message={en ? "No applicant matches the search." : "Nincs a keresésnek megfelelő jelentkező."}
              action={
                <Button variant="secondary" size="xs" onClick={clear}>
                  {en ? "Clear search and filters" : "Keresés és szűrők törlése"}
                </Button>
              }
            />
          }
        />
        <Pagination page={page} pageSize={pageSize} total={found.length} onPageChange={setPage} />
        <FilterSheet
          open={open}
          onOpenChange={setOpen}
          onReset={() => setDraft("")}
          onApply={() => {
            setSchool(draft);
            setPage(1);
            setOpen(false);
          }}
        >
          <Field label={en ? "School" : "Iskola"}>
            <Select value={draft} onChange={(event) => setDraft(event.target.value)}>
              <option value="">{en ? "All" : "Mind"}</option>
              {schools.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </Field>
        </FilterSheet>
      </main>
    </AppFrame>
  );
}
