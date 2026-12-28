import { describe, expect, it } from "vitest";

import { THEMES, contrast, deriveColors, mix, textContrastPasses, themeOf } from "./brand-colors";

describe("brand colours (decision 0014)", () => {
  it("works out the other colours from the brand colour and the theme", () => {
    const light = deriveColors("#0e7c86", "light");
    expect(light.primary).toBe("#0E7C86");
    expect(light.background).toBe(THEMES.light.background);
    expect(light.text).toBe(THEMES.light.text);
    expect(light.secondary).not.toBe(light.primary); // a soft tint for the bubbles
    expect(themeOf(light)).toBe("light");
    expect(themeOf(deriveColors("#0e7c86", "dark"))).toBe("dark");
  });

  it("knows when the colours were changed by hand", () => {
    expect(themeOf({ ...deriveColors("#123456", "light"), background: "#FAFAFA" })).toBeNull();
  });

  it("mixes two colours", () => {
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });

  it("checks that text is readable (WCAG 4.5:1)", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21);
    expect(textContrastPasses(deriveColors("#0E7C86", "light"))).toBe(true);
    expect(
      textContrastPasses({
        primary: "#000000",
        secondary: "#EEEEEE",
        background: "#FFFFFF",
        text: "#CCCCCC",
      }),
    ).toBe(false);
  });
});
