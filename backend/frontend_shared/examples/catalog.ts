/**
 * The Storybook pages' contents: read by the stories and, for llms.txt and the
 * Markdown files, by .storybook/main.ts. The texts are in catalog/.
 */
import { actions } from "./catalog/actions.ts";
import { data } from "./catalog/data.ts";
import { editors } from "./catalog/editors.ts";
import { experiences } from "./catalog/experiences.ts";
import { feedback } from "./catalog/feedback.ts";
import { foundations } from "./catalog/foundations.ts";
import { developers } from "./catalog/home.ts";
import { inputs } from "./catalog/inputs.ts";
import { layout } from "./catalog/layout.ts";
import { navigation } from "./catalog/navigation.ts";
import { overlays } from "./catalog/overlays.ts";
import { patterns, saving, searching } from "./catalog/patterns.ts";
import { templates } from "./catalog/templates.ts";
import type { CatalogEntry, Category, EntryKind } from "./catalog/types.ts";

export type { CatalogEntry, Category, EntryKind };

export const SITE_URL = "https://bps-open.github.io/curriculum/ui/";
export const SOURCE_URL =
  "https://github.com/bps-open/curriculum/tree/main/backend/frontend_shared";

const HOME = "Kezdőlap";
const DEVELOPERS = "Fejlesztőknek és AI-ügynököknek";
const COMPONENTS = "02 Komponensek";
const PATTERNS = "03 Minták";

/** The menu, in order. */
export const catalog: Category[] = [
  { section: HOME, group: DEVELOPERS, kind: "component", entries: developers },
  { section: "01 Alapok", kind: "foundation", entries: foundations },
  { section: COMPONENTS, group: "Műveletek", kind: "component", entries: actions },
  { section: COMPONENTS, group: "Adatbevitel", kind: "component", entries: inputs },
  { section: COMPONENTS, group: "Szerkesztők és média", kind: "component", entries: editors },
  { section: COMPONENTS, group: "Adatmegjelenítés", kind: "component", entries: data },
  { section: COMPONENTS, group: "Navigáció és keresés", kind: "component", entries: navigation },
  { section: COMPONENTS, group: "Visszajelzés", kind: "component", entries: feedback },
  { section: COMPONENTS, group: "Felugró felületek", kind: "component", entries: overlays },
  { section: COMPONENTS, group: "Elrendezés", kind: "component", entries: layout },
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
export const pages: { id: string; address: string; menu: string; title: string }[] = [
  { id: "intro", address: "bevezetés", menu: `${HOME}/Bevezetés`, title: "Bevezetés" },
  { id: "install", address: "install", menu: `${HOME}/${DEVELOPERS}/Telepítés`, title: "Telepítés" },
  { id: "agents", address: "agents", menu: `${HOME}/${DEVELOPERS}/AI-ügynököknek`, title: "AI-ügynököknek" },
  { id: "contributing", address: "contributing", menu: `${HOME}/${DEVELOPERS}/Közreműködés`, title: "Közreműködés" },
];

const docsPath = (address: string) => `?path=/docs/${address}--docs`;
/** Storybook's address for every page. */
export const docsPaths = Object.fromEntries([
  ...pages.map(({ id, address }) => [id, docsPath(address)]),
  ...entries.map((entry) => [entry.id, docsPath(addressOf(entry))]),
]) as Record<string, string>;

/** Pages that were split up or moved: the old #/<id> hash and the old story id. */
export const oldHashes: Record<string, string> = {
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
  for (const { menu } of pages) add(order, menu.split("/"));
  for (const entry of entries) add(order, storyTitle(entry).split("/"));
  return order;
})();

/** Examples import the source here; a consumer imports the package. */
export const consumerCode = (code: string) =>
  code.replaceAll(/"(\.\.\/)+src"/g, '"@bps/ui/react"').trim();

export const usage = `import { Button, Field, Input } from "@bps/ui/react";

/* az alkalmazás CSS-ében */
@import "tailwindcss";
@import "@bps/ui/tailwind.css";`;
