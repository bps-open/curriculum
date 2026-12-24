import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { componentMarkdown, entries, llmsIndex, sourcesOf } from "./examples/catalog";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, path), "utf8");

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

export default defineConfig({
  // Relative URLs: the site is served from a subdirectory.
  base: "./",
  plugins: [react(), tailwindcss(), agentDocs],
  build: {
    rollupOptions: {
      input: ["index.html", "gallery.html"].map((file) => resolve(import.meta.dirname, file)),
    },
  },
  test: { environment: "jsdom", setupFiles: ["./src/test-setup.ts"] },
  resolve: { dedupe: ["react", "react-dom"] },
});
