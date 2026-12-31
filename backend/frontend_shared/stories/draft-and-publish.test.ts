import { expect, it } from "vitest";
import { rules } from "./draft-and-publish.docs";

it("shows the rules of every state", () => {
  for (const state of ["published", "saving", "draft", "paused", "failed"])
    expect(rules).toContain(`| \`${state}\` |`);
  expect(rules).toContain("**`SaveBar`**");
});
