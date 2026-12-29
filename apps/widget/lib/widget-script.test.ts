/**
 * public/widget.js, the one line companies paste (decision 0019): the button shows the
 * company's logo when chosen, the Nexora.ai mascot otherwise or on any failure, takes the
 * Branding colour unless data-color is set, and has the hover ripple.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SOURCE = readFileSync(join(__dirname, "..", "public", "widget.js"), "utf8");
const KEY = "pk_" + "a".repeat(40);

function launcherAnswer(body: unknown, ok = true) {
  return vi.fn(async () => ({ ok, json: async () => body }) as Response);
}

/** Runs widget.js as if pasted with these attributes, and returns the button. */
async function load(attributes: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = "http://widget.test/widget.js";
  script.setAttribute("data-key", KEY);
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  document.body.appendChild(script);
  Object.defineProperty(document, "currentScript", { value: script, configurable: true });
  new Function(SOURCE)();
  await vi.waitFor(() => expect(document.querySelector("button.nexora-launcher")).not.toBeNull());
  return document.querySelector<HTMLButtonElement>("button.nexora-launcher")!;
}

/** jsdom loads no images: make every Image "load" at once. */
function imagesLoad() {
  Object.defineProperty(window.Image.prototype, "src", {
    configurable: true,
    set(this: HTMLImageElement, value: string) {
      this.setAttribute("src", value);
      queueMicrotask(() => this.onload?.(new Event("load")));
    },
  });
}

beforeEach(() => {
  delete (window as { __nexoraChatLoaded?: boolean }).__nexoraChatLoaded;
});

afterEach(() => {
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("widget.js launcher", () => {
  it("shows the company's logo and Branding colour when they chose a picture", async () => {
    imagesLoad();
    const fetch = launcherAnswer({
      avatar: "logo",
      logo_url: "https://files.test/logo.png",
      color: "#0F7C86",
    });
    vi.stubGlobal("fetch", fetch);

    const button = await load();

    expect(fetch).toHaveBeenCalledWith(`http://widget.test/api/launcher?key=${KEY}`);
    await vi.waitFor(() =>
      expect(button.querySelector("img.nexora-logo")?.getAttribute("src")).toBe(
        "https://files.test/logo.png",
      ),
    );
    expect(button.style.backgroundColor).toBe("rgb(15, 124, 134)");
    expect(button.style.getPropertyValue("--nexora-color")).toBe("#0F7C86");

    // Open shows ×, close brings the logo back (not the robot)
    button.click();
    expect(button.getAttribute("aria-label")).toBe("Close chat");
    button.click();
    expect(button.querySelector("img.nexora-logo")).not.toBeNull();
  });

  it("keeps the mascot for the mascot choice, a failed call or a broken logo", async () => {
    vi.stubGlobal("fetch", launcherAnswer({ avatar: "mascot", logo_url: null, color: "#0F7C86" }));
    let button = await load();
    await new Promise((done) => setTimeout(done, 0));
    expect(button.querySelector("svg.nexora-robot")).not.toBeNull();
    expect(button.querySelector("img")).toBeNull();

    document.body.innerHTML = "";
    delete (window as { __nexoraChatLoaded?: boolean }).__nexoraChatLoaded;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    button = await load();
    await new Promise((done) => setTimeout(done, 0));
    expect(button.querySelector("svg.nexora-robot")).not.toBeNull();

    document.body.innerHTML = "";
    delete (window as { __nexoraChatLoaded?: boolean }).__nexoraChatLoaded;
    Object.defineProperty(window.Image.prototype, "src", {
      configurable: true,
      set(this: HTMLImageElement, value: string) {
        this.setAttribute("src", value);
        queueMicrotask(() => this.onerror?.(new Event("error")));
      },
    });
    vi.stubGlobal(
      "fetch",
      launcherAnswer({ avatar: "logo", logo_url: "https://files.test/gone.png", color: null }),
    );
    button = await load();
    await new Promise((done) => setTimeout(done, 0));
    expect(button.querySelector("svg.nexora-robot")).not.toBeNull();
  });

  it("data-color in the pasted code wins over the Branding colour", async () => {
    vi.stubGlobal("fetch", launcherAnswer({ avatar: "mascot", logo_url: null, color: "#0F7C86" }));

    const button = await load({ "data-color": "#112233" });
    await new Promise((done) => setTimeout(done, 0));

    expect(button.style.backgroundColor).toBe("rgb(17, 34, 51)");
  });

  it("has the hover ripple, and no motion when the device asks for less", async () => {
    vi.stubGlobal("fetch", launcherAnswer(null, false));

    await load();

    const css = Array.from(document.head.querySelectorAll("style"))
      .map((style) => style.textContent)
      .join("");
    expect(css).toContain(".nexora-launcher:hover::before");
    expect(css).toContain("@keyframes nexora-ripple");
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{[^}]*\.nexora-launcher::before/);
  });
});
