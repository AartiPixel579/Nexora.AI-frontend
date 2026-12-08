import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Unit and component tests (F02): `npm test`.
 * Browser-like environment (jsdom) at the dashboard's address; files that test the
 * server routes switch to Node with a "@vitest-environment node" comment.
 */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000" } },
    setupFiles: ["./test/setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
  },
});
