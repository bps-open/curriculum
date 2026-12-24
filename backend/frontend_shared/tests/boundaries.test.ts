// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { expect, it } from "vitest";
it("keeps the public component library independent of app APIs, routing and auth", () => {
  const root = fileURLToPath(new URL("../src", import.meta.url));
  for (const file of readdirSync(root).filter(
    (name) =>
      /\.tsx?$/.test(name) &&
      !name.includes(".test.") &&
      name !== "test-setup.ts",
  )) {
    const source = readFileSync(join(root, file), "utf8");
    expect(source, file).not.toMatch(
      /from\s+['"](?:@tanstack\/|@\/|.*apps\/|.*curriculum\/|.*penzugyi_jelentes\/)/,
    );
    expect(source, file).not.toMatch(/\b(?:fetch|XMLHttpRequest)\s*\(/);
  }
});
