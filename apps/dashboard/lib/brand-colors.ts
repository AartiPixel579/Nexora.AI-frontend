/**
 * Branding > Look (decision 0014, from the mockup): one brand colour and a Light or Dark theme;
 * the other three colours are worked out from them, and "Advanced colours" can still change
 * each one. The widget keeps using the same four colours (no backend change).
 */
import type { TenantSettings } from "./api";

type Colors = TenantSettings["colors"];
export type Theme = "light" | "dark";

export const THEMES: Record<Theme, { background: string; text: string }> = {
  light: { background: "#FFFFFF", text: "#0F1C24" },
  dark: { background: "#0B1D24", text: "#E6F0F3" },
};

function channels(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16)) as [number, number, number];
}

function toHex([red, green, blue]: [number, number, number]): string {
  return `#${[red, green, blue]
    .map((part) => Math.round(part).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** `amount` of the way from `from` to `to` (0 = from, 1 = to). */
export function mix(from: string, to: string, amount: number): string {
  const a = channels(from);
  const b = channels(to);
  return toHex([0, 1, 2].map((at) => a[at] + (b[at] - a[at]) * amount) as [number, number, number]);
}

/** The four colours for a brand colour and a theme: the bubble is a soft tint of the brand. */
export function deriveColors(brand: string, theme: Theme): Colors {
  const { background, text } = THEMES[theme];
  return {
    primary: brand.toUpperCase(),
    secondary: mix(brand, background, theme === "light" ? 0.86 : 0.7),
    background,
    text,
  };
}

/** The theme the colours match, or null when they were changed by hand (Advanced). */
export function themeOf(colors: Colors): Theme | null {
  const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
  for (const theme of ["light", "dark"] as const) {
    if (same(colors.background, THEMES[theme].background) && same(colors.text, THEMES[theme].text))
      return theme;
  }
  return null;
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((part) => {
    const value = part / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast ratio of two colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Is the text readable on the background and in the bubbles (WCAG AA, 4.5:1)? */
export function textContrastPasses(colors: Colors): boolean {
  return (
    contrast(colors.text, colors.background) >= 4.5 &&
    contrast(colors.text, colors.secondary) >= 4.5
  );
}
