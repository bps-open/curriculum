import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineMain } from "@storybook/react-vite/node";
import type { Plugin } from "vite";
import {
  catalog,
  componentMarkdown,
  docsPaths,
  entries,
  llmsIndex,
  sourcesOf,
} from "../examples/catalog.ts";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

/** llms.txt and one Markdown file per component, for coding agents. */
const agentDocs: Plugin = {
  name: "agent-docs",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "llms.txt", source: llmsIndex() });
    for (const entry of entries)
      this.emitFile({
        type: "asset",
        fileName: `components/${entry.id}.md`,
        source: componentMarkdown(
          entry,
          read(`examples/components/${entry.id}.tsx`),
          sourcesOf(entry).map((name) => ({ name, code: read(`src/${name}.tsx`) })),
        ),
      });
  },
};

export default defineMain({
  framework: "@storybook/react-vite",
  stories: ["../stories/*.mdx", "../stories/*.stories.tsx"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  storySorts: [["Bevezetés", ...catalog.map(({ group }) => group), "Teljes oldalak"]],
  core: { disableTelemetry: true },
  // The site used #/<id> addresses before Storybook; keep the shared links working.
  managerHead: (head) => `${head}
<script>
  const docsPath = ${JSON.stringify(docsPaths)}[location.hash.slice(2)];
  if (docsPath) location.replace(docsPath);
</script>`,
  viteFinal: (config) => ({ ...config, plugins: [...(config.plugins ?? []), agentDocs] }),
});
