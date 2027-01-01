import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    ...(mode === "obs" ? { include: ["tests/itu/*.live.ts"], testTimeout: 90_000 } : {}),
  },
}));
