// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { entries, sourcesOf } from "./catalog";

const root = join(import.meta.dirname, "..");

it("shows every public component module on the site", () => {
  const exported = [
    ...readFileSync(join(root, "src/index.ts"), "utf8").matchAll(/from "\.\/([^"]+)"/g),
  ].map((match) => match[1]);
  const shown = new Set(entries.flatMap(sourcesOf));
  expect(exported.filter((name) => name !== "utils" && !shown.has(name))).toEqual([]);
  for (const name of shown) expect(existsSync(join(root, `src/${name}.tsx`)), name).toBe(true);
});

it("has exactly one example file for every page", () => {
  const files = readdirSync(join(root, "examples/components")).map((f) => f.replace(".tsx", ""));
  expect(files.sort()).toEqual(entries.map(({ id }) => id).sort());
});
