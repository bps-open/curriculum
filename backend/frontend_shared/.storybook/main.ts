import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineMain } from "@storybook/react-vite/node";
import type { Plugin } from "vite";
import {
  entryMarkdown,
  guideMarkdown,
  guidePath,
  guides,
  llmsIndex,
  markdownPath,
  movedFiles,
} from "../examples/agent-docs.ts";
import { docsPaths, entries, menuOrder, movedStories, oldHashes } from "../examples/catalog.ts";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

/** llms.txt and one Markdown file per page, for coding agents. */
const agentDocs: Plugin = {
  name: "agent-docs",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "llms.txt", source: llmsIndex() });
    for (const [fileName, source] of Object.entries(movedFiles)) this.emitFile({ type: "asset", fileName, source });
    for (const guide of guides)
      this.emitFile({ type: "asset", fileName: guidePath(guide), source: guideMarkdown(guide) });
    for (const entry of entries)
      this.emitFile({
        type: "asset",
        fileName: markdownPath(entry),
        source: entryMarkdown(entry, read),
      });
  },
};

export default defineMain({
  framework: "@storybook/react-vite",
  stories: ["../stories/*.mdx", "../stories/*.stories.tsx"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  storySorts: [menuOrder],
  core: { disableTelemetry: true },
  // Shared links keep working: the #/<id> addresses from before Storybook, and the stories that moved.
  managerHead: (head) => `${head}
<script>
  const moved = ${JSON.stringify(movedStories)};
  const story = moved[(new URLSearchParams(location.search).get("path") || "").replace("/story/", "")];
  const target = story ? "?path=/story/" + story : ${JSON.stringify({ ...docsPaths, ...oldHashes })}[location.hash.slice(2)];
  if (target) location.replace(location.pathname + target);
</script>`,
  previewHead: (head) => `${head}
<script>
  const params = new URLSearchParams(location.search);
  const moved = ${JSON.stringify(movedStories)}[params.get("id")];
  if (moved) {
    params.set("id", moved);
    location.replace(location.pathname + "?" + params);
  }
</script>`,
  viteFinal: (config) => ({ ...config, plugins: [...(config.plugins ?? []), agentDocs] }),
});
