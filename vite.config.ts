import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

// BASE_PATH lets the GitHub Pages workflow serve the game from /<repo>/.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    {
      // GitHub Pages has no SPA fallback: serving index.html as 404.html makes deep links (/game) work.
      name: "spa-404-fallback",
      closeBundle() {
        try {
          copyFileSync(resolve(__dirname, "dist/index.html"), resolve(__dirname, "dist/404.html"));
        } catch {
          /* dev / test runs have no dist */
        }
      },
    },
  ],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.spec.tsx"],
    setupFiles: ["src/test/setup.ts"],
  },
});
