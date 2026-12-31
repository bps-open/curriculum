import { expect, it } from "vitest";
import { rules } from "./draft-and-publish.docs";

it("shows the README's rules, up to the next chapter", () => {
  for (const state of ["published", "saving", "draft", "paused", "failed"])
    expect(rules).toContain(`| \`${state}\` |`);
  expect(rules).toContain("**`SaveBar`**");
  expect(rules).not.toMatch(/^## |#\/draft-and-publish/m);
});
