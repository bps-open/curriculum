/** The component site's contents: read by site.tsx and, at build time, by vite.config.ts. */
export const SITE_URL = "https://bps-open.github.io/curriculum/ui/";
export const SOURCE_URL =
  "https://github.com/bps-open/curriculum/tree/main/backend/frontend_shared";

export type CatalogEntry = {
  /** Page address and the example's file name: examples/components/<id>.tsx. */
  id: string;
  title: string;
  description: string;
  /** Modules in src/ without extension; defaults to the id. */
  sources?: string[];
  /** A whole-page component: the example runs in its own frame. */
  framed?: boolean;
  /** The desktop preview has controls sized by the admin density tokens. */
  adminPreview?: boolean;
};

export const catalog: { group: string; entries: CatalogEntry[] }[] = [
  {
    group: "Alapok",
    entries: [
      { id: "labels", adminPreview: true, title: "LabelsProvider", description: "A beépített feliratok és dátumok alapértelmezésben magyarul jelennek meg. Az angol változathoz állítsd a language értékét en-re. A tartalom fordítását az alkalmazás adja." },
      { id: "tokens", title: "Színek és tipográfia", sources: [], description: "Szerep szerint elnevezett színek és a betűskála. Nyers színkód helyett mindig a szerep osztályát használd, például `bg-primary` vagy `text-muted-foreground`." },
      { id: "density", title: "Sűrűség", sources: ["density", "list", "field", "input", "button", "radio-group"], description: "A sűrű nézetben több sor fér el. Az admin mód 768 px-től a mezőket és gombokat is kisebbre veszi. Az alkalmazás a módot az AppFrame `density` beállításával adja meg." },
    ],
  },
  {
    group: "Műveletek",
    entries: [
      { id: "button", adminPreview: true, title: "Button", description: "Gomb. Egy képernyőn egy piros fő gomb legyen. Űrlapon belül a nem mentő gomb kapjon `type=\"button\"`-t; linkhez `asChild` kell." },
      { id: "dropdown-menu", adminPreview: true, title: "DropdownMenu", description: "Ritkábban használt műveletek egy gomb mögött. A törlés legyen az utolsó, elválasztó után, és mindig kérjen megerősítést." },
      { id: "split-button", adminPreview: true, title: "SplitButton", description: "Egy fő művelet, mellette nyíl a ritkábban kellő rokon műveletekhez. A nyíl akkor is működik, amikor a fő művelet tiltott." },
      { id: "popover", adminPreview: true, title: "Popover", description: "Kis lebegő panel beállításoknak vagy rövid magyarázatnak." },
      { id: "collapsible", adminPreview: true, title: "Collapsible", description: "Helyben lenyíló rész ritkán kellő részleteknek." },
      { id: "command-search", title: "CommandSearch", description: "Kereső párbeszédablak ⌘K / Ctrl+K billentyűvel. A találatokat és a jogosultságot az alkalmazás adja; a `useCommandNavigation` a nyilakat és az Entert kezeli." },
    ],
  },
  {
    group: "Űrlap",
    entries: [
      { id: "field", adminPreview: true, title: "Field", sources: ["field", "label"], description: "Felirat, vezérlő, segítség és hiba együtt, összekötött akadálymentes azonosítókkal. Ide tartozik a FieldGroup és a CheckboxField is." },
      { id: "input", adminPreview: true, title: "Input és Textarea", sources: ["input", "textarea"], description: "Egysoros és többsoros szövegmező. Field-ben használd, hogy legyen felirata." },
      { id: "select", adminPreview: true, title: "Select", description: "Natív választó néhány rögzített értékhez. Hosszú vagy bővülő listához SearchSelect kell." },
      { id: "search-select", adminPreview: true, title: "SearchSelect", description: "Ékezet nélkül is kereshető választó, egy vagy több elemhez." },
      { id: "checkbox", adminPreview: true, title: "Checkbox", description: "Az űrlappal együtt mentett igen/nem érték. Azonnal ható beállításhoz Switch kell." },
      { id: "radio-group", adminPreview: true, title: "RadioGroup", description: "Egy választás néhány, egyszerre látható lehetőségből." },
      { id: "switch", sources: ["switch", "list"], title: "Switch", description: "Mentés nélkül, azonnal ható be/ki kapcsoló." },
      { id: "slider", title: "Slider", description: "Csúszka olyan értékhez, ahol a pontos szám kevésbé fontos. Az aktuális értéket írd a felirat mellé." },
      { id: "date-time-field", adminPreview: true, title: "DateTimeField", description: "Dátum és idő magyar sorrendben, 24 órás idővel. Begépelhető vagy naptárból választható; telefonon a natív választó nyílik." },
      { id: "rich-text-editor", title: "RichTextEditor", description: "Formázott szöveg HTML-értékkel. A szerveroldali HTML-szűrés továbbra is kötelező." },
      { id: "markdown-editor", title: "MarkdownEditor", sources: ["markdown-editor", "markdown-editor-content", "markdown-entity-link"], description: "Markdown-szerkesztő elemhivatkozásokkal: `[[` vagy `@` elemet keres, `/` blokktípust választ. Az érintetlen blokkok betűre azonosak maradnak." },
      { id: "image-upload", adminPreview: true, title: "ImageUpload", description: "Egy kép feltöltése, cseréje, alternatív szövege és fókuszpontja. A feltöltést az alkalmazás végzi." },
      { id: "image-focus-picker", adminPreview: true, title: "ImageFocusPicker", description: "Fókuszpont beállítása a teljes képen, kivágási előnézetekkel. Egérrel, érintéssel és nyilakkal is működik." },
      { id: "file-list-field", adminPreview: true, title: "FileListField", description: "Űrlaphoz csatolt fájlok listája. A darabszámot, a típust és a méretet a hívó és a szerver ellenőrzi." },
      { id: "read-only-field", title: "ReadOnlyField", description: "Látható és másolható, de nem szerkeszthető érték. Ne tiltott inputot használj helyette." },
      { id: "save-bar", adminPreview: true, title: "SaveBar", description: "Az űrlapoldal alján tapadó mentősáv. A Mentés csak valódi változásnál aktív. Magától mentődő piszkozathoz PublishBar kell." },
      { id: "publish-bar", adminPreview: true, title: "PublishBar", sources: ["publish-bar", "save-status"], description: "Magától mentődő piszkozat közzététele az oldal alján: mit látnak az olvasók, és mit lehet tenni. A mentést külön, az oldal tetején a SaveStatus jelzi. A példa mind a hat állapotot mutatja. A megerősítő párbeszédet az alkalmazás adja." },
    ],
  },
  {
    group: "Tartalom",
    entries: [
      { id: "card", title: "Card", description: "Keretezett tartalmi egység. A `tone` jelzi a teendőt, a sikert vagy a hírt." },
      { id: "list-editor", title: "ListEditor", adminPreview: true, sources: ["list-editor", "list-editor-order", "list-editor-move"], description: "Szerkeszthető lista. Az Enter új sort nyit az aktuális alatt, az üres sorból az Escape kilép. A hat ponttal egy elemet vagy egy egész csoportot mozgathatsz. A feladatlista és a fejezetes célok ugyanazt a komponenst használják." },
      { id: "list", title: "List", description: "Sorok címmel, kiegészítő adattal és rövid állapottal. Linkhez `asChild` kell." },
      { id: "table", title: "Table", description: "Egyszerű táblázat saját görgethető keretben. A számokat igazítsd jobbra." },
      { id: "data-table", title: "DataTable", description: "Sűrű munkatársi lista rendezéssel és lapozással; telefonon kártyalistává alakul. Az adatot, a rendezést és az oldalszámot az alkalmazás tartja." },
      { id: "filter-bar", title: "FilterBar", description: "Kereső, szűrőgomb és az aktív szűrők egy lista fölött. A FilterSheet a részletes szűrőpanel." },
      { id: "admin-layout", adminPreview: true, title: "Admin szakaszok", description: "Munkatársi részletoldal elemei: AdminPageHeader, AdminSection, DescriptionList, HistoryList és EmptyState." },
      { id: "separator", title: "Separator", description: "Vékony elválasztó vonal." },
    ],
  },
  {
    group: "Visszajelzés",
    entries: [
      { id: "alert", title: "Alert", description: "A figyelmeztetéshez használd a `warning` változatot. A `destructive` hibát azonnal felolvassa a képernyőolvasó. Más üzenethez a `role=\"status\"` udvarias, a `role=\"alert\"` azonnali felolvasást kér." },
      { id: "toast", title: "Toast", description: "Rövid üzenet egy művelet után. A hiba bezárásig marad, a többi hat másodperc után eltűnik." },
      { id: "badge", title: "Badge", description: "Rövid, nem kattintható címke. Admin módban színes háttér helyett kis jelet kap." },
      { id: "status-badge", title: "StatusBadge", description: "Állapot ikonnal és szóval. A jelentést a szó hordozza, a szín csak segíti." },
      { id: "sheet", adminPreview: true, title: "Sheet", description: "Párbeszédablak: telefonon alul nyíló lap, nagyobb képernyőn középre igazított ablak. Kezeli a fókuszt és az Escape-et." },
      { id: "action-dialog", adminPreview: true, title: "ActionDialog", sources: ["filter-bar"], description: "Megerősítést vagy indoklást kérő művelet. Elveszne a beírt adat? A `dirty` rákérdez bezárás előtt." },
      { id: "progress", title: "Progress", description: "A zöld sáv mellett szövegben is mutasd a haladást. Mindig adj neki `aria-label`-t." },
      { id: "skeleton", title: "Skeleton", description: "Helykitöltő, amíg az adat betöltődik." },
    ],
  },
  {
    group: "Tanulás",
    entries: [
      { id: "today", title: "Mai teendők", framed: true, sources: ["card", "badge", "button", "progress", "list", "sheet", "select", "skeleton", "admin-layout"], description: "Mobilos diáknézet. A nyilakkal ugyanazt a feladatot öt állapotban nézheted meg. A listából a szélső esetek is kiválaszthatók. A példa kitalált adatokkal működik." },
    ],
  },
  {
    group: "Navigáció és oldal",
    entries: [
      { id: "tabs", title: "Tabs", description: "Nézetek közti váltás egy oldalon. A TabsNav ugyanígy néz ki, de útvonalakra mutató linkekből áll." },
      { id: "navigation", title: "NavigationItem", description: "Egy menüpont az oldalsávban; router-linkhez `asChild`." },
      { id: "navigation-tree", title: "NavigationTree", description: "Többszintű fa az oldalsávban. Az aktuális elem ősei mindig nyitva vannak." },
      { id: "page", adminPreview: true, title: "Page", framed: true, description: "Az oldaltípusok kerete: overview, list, detail, workbench vagy editor. A részei kötött sorrendben jönnek: Header, Toolbar, Body." },
      { id: "page-header", adminPreview: true, title: "PageHeader", description: "Önálló képernyőcím felülcímmel, alcímmel és műveletekkel. Page-en belül a Page.Header kell." },
      { id: "app-frame", title: "AppFrame", framed: true, description: "Az alkalmazás kerete: fő navigáció, oldalsáv, tartalom és részletpanel. Az alkalmazás a `tabTitleSuffix` értékével adhatja meg, mi kerüljön a Page címe után a böngészőfülön." },
      { id: "admin-form-page", adminPreview: true, title: "AdminFormPage", framed: true, description: "Munkatársi űrlapoldal: fejléc, mezőoszlop, oldalpanel és mentősáv." },
      { id: "draft-and-publish", adminPreview: true, title: "Piszkozat és közzététel", framed: true, sources: ["publish-bar", "save-status", "split-button", "use-autosave", "admin-form-page"], description: "Teljes oldalminta: a piszkozat magától mentődik, ezt fent mindig jelzi a SaveStatus. A közzététel külön, megerősített döntés az alsó sávban. A `useAutosave` időzíti a mentést. A Kipróbálás résznél hibát és ütközést is kérhetsz." },
    ],
  },
];

export const entries = catalog.flatMap(({ entries }) => entries);
export const sourcesOf = (entry: CatalogEntry) => entry.sources ?? [entry.id];
/** Examples import the source here; a consumer imports the package. */
export const consumerCode = (code: string) =>
  code.replaceAll('"../../src"', '"@bps/ui/react"').trim();

export const usage = `import { Button, Field, Input } from "@bps/ui/react";

/* az alkalmazás CSS-ében */
@import "tailwindcss";
@import "@bps/ui/tailwind.css";`;

export const agentPrompt = `A felülethez a BPS UI könyvtárat használd (@bps/ui/react). A komponensek listája: ${SITE_URL}llms.txt
Mielőtt egy komponenst használsz, olvasd el a hozzá tartozó .md fájlt. Ne írj saját változatot olyanból, ami már van a könyvtárban.`;

export function componentMarkdown(
  entry: CatalogEntry,
  example: string,
  sources: { name: string; code: string }[],
) {
  return [
    `# ${entry.title}`,
    entry.description,
    `Élő példa: ${SITE_URL}#/${entry.id}`,
    `## Példa\n\n\`\`\`tsx\n${consumerCode(example)}\n\`\`\``,
    ...sources.map(
      ({ name, code }) =>
        `## Propok és forrás: src/${name}.tsx\n\n\`\`\`tsx\n${code.trim()}\n\`\`\``,
    ),
  ].join("\n\n") + "\n";
}

export function llmsIndex() {
  return [
    "# BPS UI (@bps/ui)",
    "> A Budapest School közös React 19 és Tailwind CSS 4 komponenskönyvtára. A MyBPS Next és a kurikulumszerkesztő is ezt használja.",
    `A csomag nincs fent az npm-en: a bps-platform repóban helyi \`file:\` függőség, a nyilvános forrása: ${SOURCE_URL}`,
    `\`\`\`tsx\n${usage}\n\`\`\``,
    "Az alábbi fájlokban a leírás, egy működő példa és a TypeScript-propokat tartalmazó forrás van.",
    ...catalog.map(
      ({ group, entries }) =>
        `## ${group}\n\n${entries
          .map((e) => `- [${e.title}](${SITE_URL}components/${e.id}.md): ${e.description}`)
          .join("\n")}`,
    ),
  ].join("\n\n") + "\n";
}
