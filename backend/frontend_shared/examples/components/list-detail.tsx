import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import {
  useLabels,
  AdminPageHeader,
  AdminSection,
  AppFrame,
  Button,
  DataTable,
  DescriptionList,
  EmptyState,
  FilterBar,
  HistoryList,
  SearchInput,
  StatusBadge,
} from "../../src";

export default function ListDetailExample() {
  const en = useLabels().language === "en";
  const modules = (en
    ? ["Emotions", "Relationships", "Communication", "Decisions"]
    : ["Érzelmek", "Kapcsolatok", "Kommunikáció", "Döntések"]
  ).map((topic, index) => ({
    id: `m${index}`,
    name: `${en ? "Example" : "Test"} ${topic}`,
    sessions: index + 3,
    ready: index % 2 === 0,
  }));
  // In an application both are in the URL: /modulok?q=… and /modulok/m1?q=…
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string>();
  const last = useRef<string>(undefined);
  const page = useRef<HTMLElement>(null);

  // The new page's title takes the focus; on the way back, the row that was open.
  useEffect(() => {
    if (openId) page.current?.querySelector<HTMLElement>("[data-title]")?.focus();
    else if (last.current)
      [...(page.current?.querySelectorAll<HTMLElement>(`[data-row="${last.current}"]`) ?? [])]
        // The table and the cards are both there, one of them hidden.
        .find((link) => link.offsetParent)
        ?.focus();
    last.current = openId;
  }, [openId]);

  const found = modules.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
  const index = found.findIndex(({ id }) => id === openId);
  const current = found[index];
  const status = (row: (typeof modules)[number]) => (
    <StatusBadge tone={row.ready ? "success" : "default"}>
      {row.ready ? (en ? "Ready" : "Kész") : en ? "Draft" : "Tervezet"}
    </StatusBadge>
  );
  const link = (row: (typeof modules)[number]) => (
    <a
      href={`#/list-detail/${row.id}`}
      data-row={row.id}
      className="rounded-sm font-semibold text-link hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={(event) => {
        event.preventDefault();
        setOpenId(row.id);
      }}
    >
      {row.name}
    </a>
  );

  return (
    <AppFrame primaryNavigation={null} className="md:pl-0" density="admin" width="full">
      <main ref={page} className="flex flex-col gap-4">
        {current ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="xs" className="-ml-2" onClick={() => setOpenId(undefined)}>
                <ArrowLeft aria-hidden /> {en ? "Modules" : "Modulok"}
              </Button>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <span className="mr-2 tabular-nums">{index + 1} / {found.length}</span>
                <Button
                  variant="outline"
                  size="icon-xs"
                  aria-label={en ? "Previous module" : "Előző modul"}
                  disabled={index === 0}
                  onClick={() => setOpenId(found[index - 1].id)}
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="icon-xs"
                  aria-label={en ? "Next module" : "Következő modul"}
                  disabled={index === found.length - 1}
                  onClick={() => setOpenId(found[index + 1].id)}
                >
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
            <AdminPageHeader
              eyebrow={en ? "Module" : "Modul"}
              title={<span data-title tabIndex={-1} className="outline-none">{current.name}</span>}
              status={status(current)}
            />
            <AdminSection title={en ? "Details" : "Adatok"}>
              <DescriptionList
                items={[
                  { label: en ? "Grade" : "Évfolyam", value: en ? "9" : "9." },
                  { label: en ? "Sessions" : "Foglalkozás", value: current.sessions },
                ]}
              />
            </AdminSection>
            <AdminSection title={en ? "History" : "Előzmények"}>
              <HistoryList
                entries={[
                  {
                    id: 1,
                    title: en ? "Module created" : "Modul létrehozva",
                    meta: en ? "Demo Dora · 10 December 2026" : "Test Dóra · 2026. december 10.",
                  },
                ]}
              />
            </AdminSection>
          </>
        ) : (
          <>
            <AdminPageHeader title={en ? "Modules" : "Modulok"} count={found.length} />
            <FilterBar
              search={
                <SearchInput
                  label={en ? "Find a module" : "Modul keresése"}
                  placeholder={en ? "Module name" : "Modul neve"}
                  value={query}
                  onSearch={setQuery}
                />
              }
            />
            <DataTable
              label={en ? "Modules" : "Modulok"}
              rows={found}
              getRowId={(row) => row.id}
              columns={[
                { id: "name", header: en ? "Module" : "Modul", cell: link },
                { id: "status", header: en ? "Status" : "Állapot", cell: status },
                { id: "sessions", header: en ? "Sessions" : "Foglalkozás", align: "end", cell: (row) => row.sessions },
              ]}
              mobile={{
                title: link,
                status,
                meta: (row) => [en ? `${row.sessions} sessions` : `${row.sessions} foglalkozás`],
              }}
              empty={
                <EmptyState
                  message={en ? "No module matches the search." : "Nincs a keresésnek megfelelő modul."}
                  action={
                    <Button variant="secondary" size="xs" onClick={() => setQuery("")}>
                      {en ? "Clear search" : "Keresés törlése"}
                    </Button>
                  }
                />
              }
            />
          </>
        )}
      </main>
    </AppFrame>
  );
}
