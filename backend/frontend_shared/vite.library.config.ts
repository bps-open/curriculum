import { defineConfig, esmExternalRequirePlugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Bundle implementation dependencies, keep the consumer's React runtime external.
export default defineConfig({
  plugins: [
    react(),
    // CJS editor dependencies must also resolve the consumer's React peer.
    esmExternalRequirePlugin({ external: [/^react(?:-dom)?(?:\/|$)/] }),
    {
      name: "react-peer-boundary",
      generateBundle(_options, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type !== "chunk") continue;
          if (
            Object.keys(file.modules).some((id) =>
              /node_modules\/react(?:-dom)?\//.test(id),
            )
          ) {
            this.error("React and React DOM must stay external in @bps/ui.");
          }
        }
      },
    },
  ],
  build: {
    target: "es2022",
    lib: {
      entry: resolve(import.meta.dirname, "src/index.ts"),
      formats: ["es"],
      fileName: () => "react.js",
    },
  },
});
