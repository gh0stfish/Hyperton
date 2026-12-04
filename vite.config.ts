import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";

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
    {
      // Offline support: list every built file for the service worker to precache, and stamp the worker with a
      // build id so each deploy installs fresh and drops the previous cache.
      name: "offline-precache",
      apply: "build",
      closeBundle() {
        const dist = resolve(__dirname, "dist");
        if (!existsSync(join(dist, "sw.js"))) return;
        const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
        const files = walk(dist)
          .map((f) => relative(dist, f).split("\\").join("/"))
          .filter((f) => f !== "sw.js" && f !== "404.html" && f !== "precache.json" && !f.endsWith(".map"))
          .sort();
        const id = createHash("sha256").update(files.join("|")).digest("hex").slice(0, 10);
        writeFileSync(join(dist, "precache.json"), JSON.stringify(files));
        const sw = readFileSync(join(dist, "sw.js"), "utf8").replace('const CACHE = "hyperton-v1";', `const CACHE = "hyperton-${id}";`);
        writeFileSync(join(dist, "sw.js"), sw);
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
