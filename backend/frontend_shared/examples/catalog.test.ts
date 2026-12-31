// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { entryMarkdown, guideMarkdown, guidePath, guides, llmsIndex, markdownPath } from "./agent-docs";
import { docsPaths, entries, sourcesOf } from "./catalog";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

it("shows every public component module on the site", () => {
  const exported = [...read("src/index.ts").matchAll(/from "\.\/([^"]+)"/g)].map((match) => match[1]);
  const shown = new Set(entries.flatMap(sourcesOf));
  expect(exported.filter((name) => name !== "utils" && !shown.has(name))).toEqual([]);
  for (const name of shown) expect(existsSync(join(root, `src/${name}.tsx`)), name).toBe(true);
});

it("has exactly one example file for every page", () => {
  const files = readdirSync(join(root, "examples/components")).map((f) => f.replace(".tsx", ""));
  expect(files.sort()).toEqual(entries.map(({ id }) => id).sort());
});

it("links only to existing pages and tells when to use a component", () => {
  for (const entry of entries) {
    // An unknown {id} in a text throws.
    expect(entryMarkdown(entry, read), entry.id).toContain(`# ${entry.title}`);
    for (const id of [...(entry.related ?? []), ...(entry.parts ?? [])])
      expect(docsPaths[id], `${entry.id} → ${id}`).toBeDefined();
    expect(entry.related, `${entry.id} links to itself`).not.toContain(entry.id);
    if (markdownPath(entry).startsWith("components/")) {
      expect(entry.use?.length, `${entry.id}: when to use it`).toBeGreaterThan(0);
      expect(entry.avoid?.length, `${entry.id}: when to choose something else`).toBeGreaterThan(0);
    }
  }
});

it("lists every page's Markdown file in llms.txt", () => {
  const index = llmsIndex();
  for (const entry of entries) expect(index).toContain(`/${markdownPath(entry)})`);
  for (const guide of guides) expect(index).toContain(`/${guidePath(guide)})`);
});

it("compares only components that have a working example", () => {
  const compared = [...guides.flatMap(({ comparisons }) => comparisons), ...entries.flatMap(({ comparison }) => comparison ?? [])];
  for (const { title, options } of compared)
    for (const { id } of options) expect(entries.map((entry) => entry.id), title).toContain(id);
  for (const guide of guides) expect(guideMarkdown(guide)).toContain(`# ${guide.title}`);
});

// The rules an agent needs most; both come from the catalogue.
it("lets an agent decide between similar components", () => {
  const markdown = (id: string) => entryMarkdown(entries.find((entry) => entry.id === id)!, read);
  for (const [id, other] of [
    ["select", "SearchSelect"],
    ["search-select", "Select"],
    ["table", "DataTable"],
    ["data-table", "Table"],
    ["save-bar", "PublishBar"],
    ["publish-bar", "SaveBar"],
  ])
    expect(markdown(id).split("## Mikor válassz mást")[1].split("## ")[0], id).toContain(`[${other}]`);
});
