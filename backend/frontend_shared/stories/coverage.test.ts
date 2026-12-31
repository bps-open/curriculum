// @vitest-environment node
import { readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { entries } from "../examples/catalog";

it("has exactly one stories file for every catalogue entry", () => {
  const files = readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".stories.tsx"))
    .map((file) => file.replace(".stories.tsx", ""))
    // Whole-page samples, not a component.
    .filter((id) => id !== "layouts");
  expect(files.sort()).toEqual(entries.map(({ id }) => id).sort());
});
