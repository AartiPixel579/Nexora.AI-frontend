"use client";

/**
 * Light and dark mode for the dashboard. The first visit follows the device (computer or
 * phone setting); a choice in the menu ("Light", "Dark", "Device") is remembered in this
 * browser. The class "nexora-dark" on <html> switches every page: the dark styles in
 * globals.css and Tailwind's `dark:` variants both key on it.
 *
 * THEME_SCRIPT runs before the page is painted (root layout), so there is no white flash.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "nexora-theme";
const DARK_CLASS = "nexora-dark";
const CHANGED = "nexora-theme-changed";

function stored(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system"; // storage blocked: follow the device
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab changed it
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function deviceIsDark(): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;
}

export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === "dark" || (choice === "system" && deviceIsDark());
  document.documentElement.classList.toggle(DARK_CLASS, dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

/** The current choice (the server renders "system") and a setter that saves it. */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, stored, () => "system" as ThemeChoice);

  useEffect(() => {
    applyTheme(choice);
    if (choice !== "system" || typeof window.matchMedia !== "function") return;
    // "Device": follow the device when it switches (e.g. dark mode at night)
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyTheme("system");
    media.addEventListener?.("change", follow);
    return () => media.removeEventListener?.("change", follow);
  }, [choice]);

  const choose = useCallback((next: ThemeChoice) => {
    try {
      if (next === "system") window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // storage blocked: nothing is remembered; the device setting stays in use
    }
    applyTheme(next);
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  return [choice, choose];
}

/** Inline in <head>: the saved choice (or the device) before the first paint. */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem("${THEME_KEY}");var d=c==="dark"||(c!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;if(d){e.classList.add("${DARK_CLASS}")}e.style.colorScheme=d?"dark":"light"}catch(_){}})();`;
