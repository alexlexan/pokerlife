import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Slices are imported through their public API (index.ts), which also exports UI: next-intl's navigation then
    // imports "next/navigation", which Node's ESM resolver can't find without the extension. Bundle next-intl so
    // Vite resolves it.
    server: { deps: { inline: ["next-intl"] } },
  },
});
