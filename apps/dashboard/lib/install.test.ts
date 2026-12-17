import { describe, expect, it } from "vitest";

import { WIDGET_URL, chatLink, websiteCode, widgetHost } from "./install";

const KEY = "pk_" + "a".repeat(40);

describe("chat link and website code", () => {
  it("defaults to the local widget app", () => {
    expect(WIDGET_URL).toBe("http://localhost:3001");
    expect(widgetHost()).toBe("localhost");
  });

  it("builds the hosted chat page link", () => {
    expect(chatLink(KEY)).toBe(`http://localhost:3001/c/${KEY}`);
    expect(chatLink(KEY, "https://chat.nexora.ai")).toBe(`https://chat.nexora.ai/c/${KEY}`);
  });

  it("builds the one-line website code", () => {
    expect(websiteCode(KEY, "https://chat.nexora.ai")).toBe(
      `<script src="https://chat.nexora.ai/widget.js" data-key="${KEY}" async></script>`,
    );
  });

  it("reads the widget's host name", () => {
    expect(widgetHost("https://chat.nexora.ai")).toBe("chat.nexora.ai");
    expect(widgetHost("not a url")).toBe("localhost");
  });
});
