import { describe, expect, it } from "vitest";

import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps a page on this site", () => {
    expect(safeNextPath("/settings/branding")).toBe("/settings/branding");
  });

  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example", "javascript:x"])(
    "sends %s to the home page instead",
    (next) => {
      expect(safeNextPath(next)).toBe("/");
    },
  );
});
