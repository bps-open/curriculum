import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  CommandSearch,
  Button,
  Page,
  PageHeader,
  Card,
  CardHeader,
  CardContent,
  CardDescription,
  Badge,
  Alert,
  AlertTitle,
  AlertDescription,
  Field,
  LabelsProvider,
  Slider,
  DateTimeField,
  Skeleton,
  useLabels,
  type UILanguage,
  FieldMessage,
  Input,
  Textarea,
  SearchSelect,
  RichTextEditor,
  ImageFocusPicker,
  Select,
  Checkbox,
  Label,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetBody,
  SheetFooter,
  SheetClose,
  TableScrollArea,
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableCaption,
  Progress,
  AppFrame,
  PrimaryNavigation,
  ContextSidebar,
  NavigationItem,
  NavigationTree,
  InspectorPanel,
  AdminPageHeader,
  AdminSection,
  ActionDialog,
  DataTable,
  DensityToggle,
  DescriptionList,
  EmptyState,
  FilterBar,
  HistoryList,
  Pagination,
  ReasonField,
  SearchInput,
  ToastProvider,
  useTableDensity,
  useToast,
  type DataTableSort,
} from "../src";
import { MarkdownGallery } from "./markdown-gallery";
import { FormGallery } from "./form-gallery";
import "./gallery.css";
function Gallery() {
  const [message, setMessage] = useState("");
  const [school, setSchool] = useState<string | null>(null);
  const [managers, setManagers] = useState<string[]>(["1"]);
  const [focus, setFocus] = useState({ x: 50, y: 50 });
  const [html, setHtml] = useState(
    "<p>Test <strong>formázott</strong> szöveg.</p>",
  );
  return (
    <main className="mx-auto max-w-5xl space-y-8 p-5 sm:p-10">
      <PageHeader
        title="BPS UI komponenskönyvtár"
        overline="Közös felületi elemek"
        subtitle="A Next, a kurikulum és a további munkatársi alkalmazások közös React-komponensei."
      />
      <Button variant="outline" asChild>
        <a href="?layout=workspace">Asztali munkaterület kipróbálása</a>
      </Button>
      <Button variant="outline" asChild>
        <a href="?layout=admin">Admin lista és részlet kipróbálása</a>
      </Button>
      <Button variant="outline" asChild>
        <a href="?layout=form">Admin űrlapoldal kipróbálása</a>
      </Button>
      <Button variant="outline" asChild>
        <a href="?layout=labels">Kétnyelvű űrlap kipróbálása</a>
      </Button>
      <section className="flex flex-wrap gap-4" aria-label="Lenyíló felületek">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">Megjelenítés beállításai</Button>
          </PopoverTrigger>
          <PopoverContent aria-label="Megjelenítés">
            <p className="mb-3">A beállítások helye.</p>
            <PopoverClose asChild>
              <Button>Rendben</Button>
            </PopoverClose>
          </PopoverContent>
        </Popover>
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="ghost">További műveletek</Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="p-3">Ritkán használt műveletek és részletek.</p>
          </CollapsibleContent>
        </Collapsible>
      </section>
      <CommandSearch>
        {(close) => (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setMessage("A keresési parancsot kiválasztottad.");
              close();
            }}
          >
            <Field>
              Keresés
              <Input autoFocus placeholder="Keresés a példában" />
            </Field>
            <Button type="submit">Keresés indítása</Button>
          </form>
        )}
      </CommandSearch>
      <section aria-labelledby="contrast-heading" className="grid gap-4">
        <h2 id="contrast-heading" className="text-lg font-semibold">Mezők és fókuszjelzés</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(["bg-background", "bg-muted"] as const).map((surface, index) => (
            <div key={surface} className={`grid gap-4 rounded-lg p-4 ${surface}`} data-contrast={surface}>
              <Field label={index ? "Szürke háttér" : "Fehér háttér"} help="A Tab billentyűvel lépj a mezőre.">
                <Input defaultValue="Test" />
              </Field>
              <Field label={index ? "Cím szürke háttéren" : "Cím fehér háttéren"} error="Adj meg egy címet.">
                <Input />
              </Field>
            </div>
          ))}
        </div>
      </section>
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Gombok és visszajelzések</h2>
          <CardDescription>
            Azonos méretek, fókusz, állapotok és szemantikus színek.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setMessage("A próbaművelet sikerült.")}>
              Próbáld ki
            </Button>
            <Button variant="secondary">Másodlagos művelet</Button>
            <Button variant="outline">Részletek</Button>
            <Button variant="ghost">Bezárás</Button>
            <Button disabled>Mentés folyamatban</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Tervezet</Badge>
            <Badge variant="success">Ellenőrzött</Badge>
            <Badge variant="info">Tájékoztatás</Badge>
            <Badge variant="warning">Nyitott</Badge>
            <Badge variant="destructive">Javítandó</Badge>
          </div>
          {message && (
            <Alert variant="success" role="alert">
              <AlertTitle>Sikerült</AlertTitle>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Kereshető választók és formázott szöveg</h2>
        </CardHeader>
        <CardContent>
          <Field label="Kereshető mikroiskola" help="A nyilakkal választhatsz.">
            <SearchSelect
              label="Kereshető mikroiskola"
              options={[
                { value: "1", label: "Test Kassák alsó" },
                { value: "2", label: "Test Őrmező" },
              ]}
              value={school}
              onValueChange={setSchool}
            />
          </Field>
          <SearchSelect
            label="Kijelölt kezelők"
            multiple
            options={[
              { value: "1", label: "Test Ágnes" },
              { value: "2", label: "Test Zoltán" },
            ]}
            value={managers}
            onValueChange={setManagers}
          />
          <RichTextEditor
            label="Formázott leírás"
            value={html}
            onChange={setHtml}
          />
          <output
            data-testid="rich-text-value"
            className="break-all text-xs text-muted-foreground"
          >
            {html}
          </output>
        </CardContent>
      </Card>
      <MarkdownGallery />
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Képfókusz és kivágások</h2>
        </CardHeader>
        <CardContent>
          <ImageFocusPicker
            label="Borítókép"
            src={`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#dbeafe"/><path d="M0 620L340 210L640 620L920 300L1200 620V800H0" fill="#365e47"/><circle cx="930" cy="150" r="80" fill="#f2bf56"/><text x="80" y="140" font-size="64" font-family="sans-serif">Test borítókép</text></svg>')}`}
            alt="Test tájkép"
            value={focus}
            onChange={setFocus}
            previews={[
              { label: "Asztali előnézet (16:9)", aspectRatio: 16 / 9 },
              { label: "Mobil előnézet (4:3)", aspectRatio: 4 / 3 },
            ]}
          />
        </CardContent>
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Űrlapvezérlők</h2>
          </CardHeader>
          <CardContent>
            <Field>
              Név
              <Input placeholder="Adj nevet a tartalomnak" />
            </Field>
            <Field>
              Évfolyam
              <Select defaultValue="9">
                <option value="9">9. évfolyam</option>
                <option value="10">10. évfolyam</option>
              </Select>
            </Field>
            <Field>
              Leírás
              <Textarea placeholder="Írd le a tanulási eredményt" />
            </Field>
            <Field>
              Hibás mező
              <Input
                aria-invalid
                aria-describedby="example-error"
                defaultValue=""
              />
            </Field>
            <FieldMessage error id="example-error">
              Ezt a mezőt töltsd ki.
            </FieldMessage>
            <div className="flex items-center gap-3">
              <Checkbox id="reviewed" />
              <Label htmlFor="reviewed">Ellenőriztem a tartalmat</Label>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Nézetek és párbeszédablak</h2>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="goals">
              <TabsList aria-label="Példanézetek">
                <TabsTrigger value="goals">Tanulási célok</TabsTrigger>
                <TabsTrigger value="concepts">Fogalmak</TabsTrigger>
              </TabsList>
              <TabsContent value="goals">
                Képes önálló tanulási tervet készíteni.
              </TabsContent>
              <TabsContent value="concepts">
                Felidézés · tervezés · önreflexió
              </TabsContent>
            </Tabs>
            <Progress value={3} max={5} aria-label="Kidolgozottság" />
            <p className="text-sm text-muted-foreground">
              Öt célból három kidolgozott.
            </p>
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  className="h-auto min-h-11 max-w-full whitespace-normal"
                >
                  Nyisd meg a párbeszédablakot
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeaderContent />
                <SheetBody>
                  <Field>
                    Új megjegyzés
                    <Textarea autoFocus />
                  </Field>
                  <SearchSelect
                    label="Iskola a párbeszédablakban"
                    options={[{ value: "test", label: "Test iskola" }]}
                    value={school}
                    onValueChange={setSchool}
                  />
                </SheetBody>
                <SheetFooter>
                  <SheetClose asChild>
                    <Button variant="outline">Bezárás</Button>
                  </SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Adattáblázat</h2>
          <CardDescription>
            A rendezés, szűrés és számítás az alkalmazás feladata; a megjelenés
            és a táblázat szemantikája közös.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TableScrollArea label="Példa tervezési adatok">
            <Table>
              <TableCaption>Szemléltető tesztadatok</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Terület</TableHead>
                  <TableHead>Állapot</TableHead>
                  <TableHead className="text-right">
                    Tervezett alkalom
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Test tanulási terület</TableCell>
                  <TableCell>
                    <Badge variant="success">Ellenőrzött</Badge>
                  </TableCell>
                  <TableCell className="text-right">12</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Test új terület</TableCell>
                  <TableCell>
                    <Badge>Tervezet</Badge>
                  </TableCell>
                  <TableCell className="text-right">6</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableScrollArea>
        </CardContent>
      </Card>
    </main>
  );
}
function SheetHeaderContent() {
  return (
    <div className="px-6 pt-6 pr-14">
      <SheetTitle>Közös párbeszédablak</SheetTitle>
      <SheetDescription>
        Tabbal bejárható, Escape-pel bezárható; a fókusz visszatér a megnyitó
        gombra.
      </SheetDescription>
    </div>
  );
}
function WorkspaceGallery() {
  const [panel, setPanel] = useState(true);
  return (
    <AppFrame
      layout="workspace"
      mainId="workspace-demo"
      primaryNavigation={
        <PrimaryNavigation layout="workspace" aria-label="Alkalmazások">
          <Button>Kezdőlap</Button>
        </PrimaryNavigation>
      }
      context={
        <ContextSidebar layout="workspace" aria-label="Munkanézetek">
          <h2>Munkanézetek</h2>
          <NavigationTree
            current="terulet"
            onSelect={(_, event) => event.preventDefault()}
            nodes={[
              {
                id: "piller",
                label: "Érzelmi intelligencia",
                href: "#piller",
                count: 20,
                children: [
                  { id: "terulet", label: "Az érzelmek", href: "#terulet" },
                  { id: "masik", label: "Kapcsolatok", href: "#masik" },
                ],
              },
              { id: "level", label: "Egészséges életvitel", href: "#level" },
            ]}
          />
          {Array.from({ length: 35 }, (_, i) => (
            <NavigationItem key={i}>Nézet {i + 1}</NavigationItem>
          ))}
        </ContextSidebar>
      }
      header={<strong>Rögzített fejléc</strong>}
      inspector={
        panel && (
          <InspectorPanel title="Kapcsolatok" onClose={() => setPanel(false)}>
            {Array.from({ length: 25 }, (_, i) => (
              <p className="py-5" key={i}>
                Kapcsolat {i + 1}
              </p>
            ))}
          </InspectorPanel>
        )
      }
    >
      <div className="sticky top-0 border bg-background p-4">
        <Button>Próbamentés</Button>
      </div>
      <Page type="detail">
        <Page.Header title="Önállóan görgethető munkaterület" />
        <Page.Body>
          {Array.from({ length: 60 }, (_, i) => (
            <p className="py-8" key={i}>
              Tartalmi sor {i + 1}
            </p>
          ))}
        </Page.Body>
      </Page>
    </AppFrame>
  );
}
type DemoDemand = {
  id: number;
  number: string;
  student: string;
  due: string;
  status: "Nyitott" | "Kifizetve";
};
const demoDemands: DemoDemand[] = Array.from({ length: 8 }, (_, i) => ({
  id: i + 1,
  number: `test.diak${i + 1}_F1_20261022_1`,
  student: `Test Diák ${i + 1}`,
  due: `2026. 11. ${String(10 + i).padStart(2, "0")}.`,
  status: i % 3 === 0 ? "Kifizetve" : "Nyitott",
}));

/** A dense staff list and detail with test data: the admin page patterns. */
function AdminGallery() {
  const toast = useToast();
  const [density, setDensity] = useTableDensity("gallery");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<DataTableSort>({
    id: "due",
    direction: "asc",
  });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const rows = demoDemands.filter((row) => row.number.includes(query));
  return (
    <main data-density="admin" className="flex flex-col gap-4 p-4">
      <AdminPageHeader
        eyebrow="Behajtás"
        title="Fizetési felszólítások"
        count={1234}
        actions={<Button size="xs">Új felszólítás</Button>}
      />
      <FilterBar
        search={
          <SearchInput
            label="Keresés"
            placeholder="Azonosító"
            value={query}
            onSearch={setQuery}
          />
        }
        filterCount={1}
        onOpenFilters={() =>
          toast({ kind: "info", message: "Itt nyílna a szűrőpanel." })
        }
        actions={
          <DensityToggle density={density} onDensityChange={setDensity} />
        }
        chips={[{ key: "paid", label: "Nincs kifizetve", onRemove: () => {} }]}
        onClearAll={() => setQuery("")}
      />
      <DataTable
        label="Felszólítások"
        rows={rows}
        getRowId={(row) => row.id}
        density={density}
        sort={sort}
        onSortChange={setSort}
        columns={[
          {
            id: "number",
            header: "Azonosító",
            sortable: true,
            cell: (row) => (
              <a className="font-semibold text-link" href="#">
                {row.number}
              </a>
            ),
          },
          { id: "student", header: "Tanuló", cell: (row) => row.student },
          {
            id: "due",
            header: "Határidő",
            sortable: true,
            cell: (row) => row.due,
          },
          {
            id: "status",
            header: "Státusz",
            cell: (row) => (
              <Badge
                variant={row.status === "Kifizetve" ? "success" : "warning"}
              >
                {row.status}
              </Badge>
            ),
          },
          {
            id: "amount",
            header: "Nyitott",
            align: "end",
            cell: (row) => (row.status === "Kifizetve" ? "0 Ft" : "125 000 Ft"),
          },
        ]}
        empty={
          <EmptyState
            message="Nincs ilyen találat."
            action={
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setQuery("")}
              >
                Szűrők törlése
              </Button>
            }
          />
        }
        mobile={{
          title: (row) => row.number,
          meta: (row) => [row.student, row.due],
          aside: (row) => (
            <Badge variant={row.status === "Kifizetve" ? "success" : "warning"}>
              {row.status}
            </Badge>
          ),
        }}
      />
      <Pagination
        page={page}
        pageSize={50}
        total={1234}
        onPageChange={setPage}
        onPageSizeChange={() => {}}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <AdminSection
          title="Adatok"
          actions={
            <Button size="xs" onClick={() => setOpen(true)}>
              Határidő módosítása
            </Button>
          }
        >
          <DescriptionList
            items={[
              { label: "Típus", value: "Első fizetési felszólítás" },
              { label: "Határidő", value: "2026. november 30." },
              { label: "Megjegyzés", value: "" },
            ]}
          />
        </AdminSection>
        <AdminSection title="Előzmények">
          <HistoryList
            entries={[
              {
                id: 1,
                title: "Határidő módosítva: 2026. 10. 31. → 2026. 11. 30.",
                meta: "Test Dóra · 2026. október 29. 14:12",
                reason: "Részletfizetési megállapodás.",
              },
              {
                id: 2,
                title: "Felszólítás létrehozva",
                meta: "Rendszer · 2026. október 22. 06:00",
              },
            ]}
          />
        </AdminSection>
      </div>
      <ActionDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setReason("");
            setError(undefined);
          }
        }}
        title="Határidő módosítása"
        description="test.diak1_F1_20261022_1 · jelenlegi határidő: 2026. október 31."
        confirmLabel="Módosítás"
        dirty={reason !== ""}
        onConfirm={() => {
          if (!reason.trim()) return setError("Add meg a módosítás okát.");
          setOpen(false);
          setReason("");
          toast({
            message:
              "A határidő módosítva: 2026. október 31. → 2026. november 30.",
          });
        }}
      >
        <Field>
          Új határidő
          <Input type="date" defaultValue="2026-11-30" />
        </Field>
        <ReasonField value={reason} onChange={setReason} error={error} />
      </ActionDialog>
    </main>
  );
}

function LanguageForm({ toggle }: { toggle: () => void }) {
  const labels = useLabels();
  const en = labels.language === "en";
  const [school, setSchool] = useState<string | null>(null);
  const [date, setDate] = useState("2026-11-19");
  const [start, setStart] = useState("2026-11-19T18:00");
  const [saved, setSaved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const name = en ? "School" : "Iskola";
  return (
    <Page type="editor" className="mx-auto max-w-xl p-5">
      <Page.Header title={en ? "Event settings" : "Esemény beállításai"} />
      <Page.Body>
        <Button type="button" variant="outline" lang={en ? "hu" : "en"} onClick={toggle}>
          {en ? "Magyar" : "English"}
        </Button>
        <NavigationTree
          nodes={[
            {
              id: "events",
              label: en ? "Events" : "Események",
              href: "#events",
              children: [{ id: "forum", label: en ? "Forum" : "Fórum", href: "#forum" }],
            },
          ]}
        />
        <form
          className="grid gap-5"
          onChange={() => setSaved(false)}
          onInvalid={() => setSubmitted(true)}
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(true);
          }}
        >
          <Field
            label={name}
            help={en ? "Select a school." : "Válassz iskolát."}
            error={
              school || !submitted ? undefined : en ? "School is required." : "Az iskola kötelező."
            }
          >
            <SearchSelect
              label={name}
              required
              options={[{ value: "1", label: "Test Campus" }]}
              value={school}
              onValueChange={(value) => {
                setSchool(value);
                setSaved(false);
              }}
            />
          </Field>
          <Field label={en ? "Date" : "Dátum"} optional>
            <DateTimeField name="date" value={date} onChange={setDate} withTime={false} />
          </Field>
          <Field label={en ? "Start" : "Kezdés"}>
            <DateTimeField name="start" value={start} onChange={setStart} required />
          </Field>
          <Field
            label={en ? "Capacity" : "Létszám"}
            help={en ? "Use the arrow keys." : "Használd a nyilakat."}
          >
            <Slider defaultValue={[10]} />
          </Field>
          <Button type="submit">{labels.save}</Button>
          {saved && <p role="status">{labels.saved}</p>}
        </form>
        <Skeleton className="h-4 w-1/2" />
        <Progress aria-label={en ? "Progress" : "Haladás"} value={40} />
      </Page.Body>
    </Page>
  );
}

const layout = new URLSearchParams(location.search).get("layout");
function Examples() {
  const [language, setLanguage] = useState<UILanguage>(
    new URLSearchParams(location.search).get("lang") === "en" ? "en" : "hu",
  );
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <LabelsProvider language={language}>
      {layout === "labels" ? (
        <LanguageForm toggle={() => setLanguage(language === "en" ? "hu" : "en")} />
      ) : layout === "workspace" ? (
        <WorkspaceGallery />
      ) : layout === "form" ? (
        <FormGallery />
      ) : layout === "admin" ? (
        <ToastProvider>
          <AdminGallery />
        </ToastProvider>
      ) : (
        <Gallery />
      )}
    </LabelsProvider>
  );
}

createRoot(document.getElementById("root")!).render(<Examples />);
