import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // every test starts without a saved conversation (no window in server-route tests)
  if (typeof window !== "undefined") window.sessionStorage.clear();
});
