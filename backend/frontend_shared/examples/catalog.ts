/**
 * The Storybook pages' contents: read by the stories and, for llms.txt and the
 * Markdown files, by .storybook/main.ts. The texts are in catalog/.
 */
import { actions } from "./catalog/actions.ts";
import { data } from "./catalog/data.ts";
import { editors } from "./catalog/editors.ts";
import { experiences } from "./catalog/experiences.ts";
import { feedback } from "./catalog/feedback.ts";
import { foundations, principles } from "./catalog/foundations.ts";
import { guides } from "./catalog/guides.ts";
import { developers } from "./catalog/home.ts";
import { inputs } from "./catalog/inputs.ts";
import { layout } from "./catalog/layout.ts";
import { navigation } from "./catalog/navigation.ts";
import { overlays } from "./catalog/overlays.ts";
import { forms, patterns, saving, searching } from "./catalog/patterns.ts";
import { templates } from "./catalog/templates.ts";
import type { CatalogEntry, Category, Comparison, EntryKind, Guide } from "./catalog/types.ts";

export type { CatalogEntry, Category, Comparison, EntryKind, Guide };

export const SITE_URL = "https://bps-open.github.io/curriculum/ui/";
export const SOURCE_URL =
  "https://github.com/bps-open/curriculum/tree/main/backend/frontend_shared";

const HOME = "Kezdőlap";
const DEVELOPERS = "Fejlesztőknek és AI-ügynököknek";
const COMPONENTS = "02 Komponensek";
const PATTERNS = "03 Minták";

/** The menu, in order. */
export const catalog: Category[] = [
  { section: HOME, kind: "foundation", entries: principles },
  { section: HOME, group: DEVELOPERS, kind: "component", entries: developers },
  { section: "01 Alapok", kind: "foundation", entries: foundations },
  { section: COMPONENTS, group: "Műveletek", kind: "component", guide: guides.actions, entries: actions },
  { section: COMPONENTS, group: "Adatbevitel", kind: "component", guide: guides.inputs, entries: inputs },
  { section: COMPONENTS, group: "Szerkesztők és média", kind: "component", guide: guides.editors, entries: editors },
  { section: COMPONENTS, group: "Adatmegjelenítés", kind: "component", guide: guides.data, entries: data },
  { section: COMPONENTS, group: "Navigáció és keresés", kind: "component", guide: guides.navigation, entries: navigation },
  { section: COMPONENTS, group: "Visszajelzés", kind: "component", guide: guides.feedback, entries: feedback },
  { section: COMPONENTS, group: "Felugró felületek", kind: "component", guide: guides.overlays, entries: overlays },
  { section: COMPONENTS, group: "Elrendezés", kind: "component", guide: guides.layout, entries: layout },
  { section: PATTERNS, kind: "pattern", entries: forms },
  { section: PATTERNS, group: "Mentés és közzététel", kind: "pattern", entries: saving },
  { section: PATTERNS, group: "Keresés és szűrés", kind: "pattern", entries: searching },
  { section: PATTERNS, kind: "pattern", entries: patterns },
  { section: "04 Oldalsablonok", kind: "template", entries: templates },
  { section: "05 BPS-élmények", kind: "experience", entries: experiences },
];

export const entries = catalog.flatMap(({ entries }) => entries);
export const kindOf = (entry: CatalogEntry): EntryKind =>
  entry.kind ?? catalog.find(({ entries }) => entries.includes(entry))!.kind;
export const addressOf = (entry: CatalogEntry) => entry.address ?? entry.id;
export const sourcesOf = (entry: CatalogEntry) => entry.sources ?? [entry.id];
export const storyTitle = (entry: CatalogEntry) => {
  const { section, group } = catalog.find(({ entries }) => entries.includes(entry))!;
  return [section, group, entry.title].filter(Boolean).join("/");
};

/** Pages that are not catalogue entries: the .mdx files' titles and ids. */
export const pages: { id: string; address: string; menu: string; title: string; guide?: Guide }[] = [
  { id: "intro", address: "bevezetés", menu: `${HOME}/Bevezetés`, title: "Bevezetés" },
  { id: "gallery", address: "gallery", menu: `${HOME}/Komponensgaléria`, title: "Komponensgaléria" },
  { id: "install", address: "install", menu: `${HOME}/${DEVELOPERS}/Telepítés`, title: "Telepítés" },
  { id: "agents", address: "agents", menu: `${HOME}/${DEVELOPERS}/AI-ügynököknek`, title: "AI-ügynököknek" },
  { id: "contributing", address: "contributing", menu: `${HOME}/${DEVELOPERS}/Közreműködés`, title: "Közreműködés" },
  ...catalog.flatMap(({ section, group, guide }) =>
    guide
      ? [{ id: guide.id, address: guide.id, menu: `${section}/${group}/Melyiket válasszam?`, title: guide.title, guide }]
      : [],
  ),
];

const docsPath = (address: string) => `?path=/docs/${address}--docs`;
/** Storybook's address for every page. */
export const docsPaths = Object.fromEntries([
  ...pages.map(({ id, address }) => [id, docsPath(address)]),
  ...entries.map((entry) => [entry.id, docsPath(addressOf(entry))]),
]) as Record<string, string>;

/** Pages that were split up or moved: the old #/<id> hash and the old story id. */
export const oldHashes: Record<string, string> = {
  tokens: docsPaths.colors,
  "admin-layout": docsPaths["detail-page"],
};
export const movedStories: Record<string, string> = {
  "teljes-oldalak-oldalminták--workspace": "editor-workspace--scrolling",
  "teljes-oldalak-oldalminták--form": "navigáció-és-oldal-adminformpage--many-fields",
};

type Order = (string | Order)[];

/** In what order Storybook lists the menu: a name, then its children's order. */
export const menuOrder = (() => {
  const order: Order = [];
  const add = (level: Order, [name, ...rest]: string[]) => {
    let index = level.indexOf(name);
    if (index < 0) index = level.push(name) - 1;
    if (!rest.length) return;
    if (!Array.isArray(level[index + 1])) level.splice(index + 1, 0, []);
    add(level[index + 1] as Order, rest);
  };
  const [intro, ...home] = pages.filter(({ guide }) => !guide).map(({ menu }) => menu);
  for (const title of [intro, ...principles.map(storyTitle), ...home]) add(order, title.split("/"));
  for (const { guide, entries } of catalog) {
    // The choice comes first in its group.
    if (guide) add(order, pages.find(({ id }) => id === guide.id)!.menu.split("/"));
    for (const entry of entries) add(order, storyTitle(entry).split("/"));
  }
  return order;
})();

/** Examples import the source here; a consumer imports the package. */
export const consumerCode = (code: string) =>
  code.replaceAll(/"(\.\.\/)+src"/g, '"@bps/ui/react"').trim();

export const usage = `import { Button, Field, Input } from "@bps/ui/react";

/* az alkalmazás CSS-ében */
@import "tailwindcss";
@import "@bps/ui/tailwind.css";`;
