// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { storiesOf } from "../examples/agent-docs";
import { addressOf, entries, movedStories, pages, storyTitle } from "../examples/catalog";
import published from "./published-addresses.json";

const read = (file: string) => readFileSync(join(import.meta.dirname, file), "utf8");

it("has exactly one stories file for every catalogue entry", () => {
  const files = readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".stories.tsx"))
    .map((file) => file.replace(".stories.tsx", ""));
  expect(files.sort()).toEqual(entries.map(({ id }) => id).sort());
});

// Storybook reads both from the source, so they cannot come from the catalogue at runtime.
it("stands in the menu where the catalogue says, at its own address", () => {
  for (const entry of entries) {
    const source = read(`${entry.id}.stories.tsx`);
    expect(source).toContain(`title: "${storyTitle(entry)}"`);
    expect(source).toContain(`id: "${addressOf(entry)}"`);
    expect(source).toContain(`describe("${entry.id}")`);
  }
  for (const { id, address, menu } of pages)
    expect(read(`${id}.mdx`)).toContain(`<Meta title="${menu}" id="${address}" />`);
});

it("starts with the live example and names every state", () => {
  for (const entry of entries) {
    const stories = storiesOf(read(`${entry.id}.stories.tsx`));
    expect(stories[0]?.id, entry.id).toBe("example");
    for (const { title } of stories) expect(title, entry.id).not.toMatch(/^Példa/);
    if (entry.preview) expect(stories.map(({ id }) => id)).toContain(entry.preview);
  }
});

it("keeps every published address", () => {
  const current = new Set([
    ...pages.map(({ address }) => `${address}--docs`),
    ...entries.flatMap((entry) => [
      `${addressOf(entry)}--docs`,
      ...storiesOf(read(`${entry.id}.stories.tsx`)).map(({ id }) => `${addressOf(entry)}--${id}`),
    ]),
  ]);
  expect(published.filter((address) => !current.has(movedStories[address] ?? address))).toEqual([]);
});

it("explains every state of the publish bar", () => {
  const rules = read("draft-and-publish.rules.md");
  for (const state of ["published", "saving", "draft", "paused", "failed"])
    expect(rules).toContain(`| \`${state}\` |`);
});
