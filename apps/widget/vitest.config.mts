import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/** Component tests for the chat page: `npm test` (jsdom, at the widget's address). */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3001" } },
    setupFiles: ["./test/setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
  },
});
