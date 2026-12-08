import { describe, expect, it } from "vitest";

import { toHost } from "./api-keys";

describe("toHost", () => {
  it.each([
    ["shop.example.com", "shop.example.com"],
    ["  Shop.Example.COM ", "shop.example.com"],
    ["https://www.acme.com/contact?x=1", "www.acme.com"],
    ["http://acme.in", "acme.in"],
    ["acme.com.", "acme.com"],
  ])("turns %j into %j", (input, host) => {
    expect(toHost(input)).toBe(host);
  });

  it.each(["", "*.acme.com", "acme.com/path", "acme.com:8080", "not a domain", "-acme.com"])(
    "refuses %j (the backend would too)",
    (input) => {
      expect(toHost(input)).toBeNull();
    },
  );
});
