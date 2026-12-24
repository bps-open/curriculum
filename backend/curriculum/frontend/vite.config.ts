/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
export default defineConfig({
  resolve: { dedupe: ["react", "react-dom"] },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "curriculum-source-boundary",
      moduleParsed(info) {
        const path = info.id.replaceAll("\\", "/");
        if (
          path.includes("/data/curriculum/") ||
          path.includes("/formats/schema/") ||
          /\.(md|ya?ml|sqlite)$/.test(path)
        ) {
          this.error(
            "Curriculum data and backend schemas must be served by Django, not bundled: " +
              path,
          );
        }
      },
    },
  ],
  publicDir: false,
  // The same build can be served by Django or under the GitHub Pages project path.
  base: "./",
  build: {
    outDir: "../static/curriculum",
    emptyOutDir: true,
    manifest: "manifest.json",
    sourcemap: false,
    rollupOptions: { input: resolve(import.meta.dirname, "src/main.tsx") },
  },
  test: {
    // Evaluate the linked UI bundle here so React resolves to this consumer.
    server: { deps: { inline: [/frontend_shared/] } },
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
