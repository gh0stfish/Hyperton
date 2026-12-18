import { defineConfig } from "vitest/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Which PULSE commit is installed: read from the lockfile so the UI can show exactly what is being tested.
function pulseCommit(): string {
  try {
    const lock = JSON.parse(readFileSync(resolve(__dirname, "package-lock.json"), "utf8"));
    const resolved: string = lock.packages?.["node_modules/pulse-npc"]?.resolved ?? "";
    return resolved.split("#")[1] ?? "unknown";
  } catch {
    return "unknown";
  }
}

export default defineConfig({
  base: process.env.BASE_PATH ?? "./",
  define: { __PULSE_COMMIT__: JSON.stringify(pulseCommit()) },
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    testTimeout: 60000,
  },
});
