import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Relative URLs: Storybook is served from a subdirectory.
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: resolve(import.meta.dirname, "gallery.html"),
    },
  },
  test: { environment: "jsdom", setupFiles: ["./src/test-setup.ts"] },
  resolve: { dedupe: ["react", "react-dom"] },
});
