/** Links in the chatbot's answers (decision 0025). */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { withLinks } from "./links";

function show(text: string) {
  return render(<p data-testid="answer">{withLinks(text)}</p>);
}

describe("withLinks", () => {
  it("turns a Markdown link into a link with its words", () => {
    show("Open it here: [Open Studio](https://procyra.example.com/open).");

    const link = screen.getByRole("link", { name: "Open Studio" });
    expect(link).toHaveAttribute("href", "https://procyra.example.com/open");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(screen.getByTestId("answer")).toHaveTextContent("Open it here: Open Studio.");
  });

  it("turns a bare address into a link, without the full stop after it", () => {
    show("The price list: https://example.com/files/prices.pdf#page=3. Anything else?");

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "https://example.com/files/prices.pdf#page=3");
    expect(screen.getByTestId("answer")).toHaveTextContent(
      "The price list: https://example.com/files/prices.pdf#page=3. Anything else?",
    );
  });

  it("never links anything but http(s), and never inserts HTML", () => {
    show('Click [here](javascript:alert(1)) or <a href="https://x.example">this</a>');

    expect(screen.queryByRole("link", { name: "here" })).toBeNull();
    // the raw tag is shown as text, its address only as a plain https link
    expect(screen.getByTestId("answer")).toHaveTextContent('<a href="https://x.example">this</a>');
    expect(screen.getByTestId("answer").querySelector("a[href^='javascript']")).toBeNull();
  });

  it("keeps text without addresses as it is", () => {
    show("Procyra handles procure to pay.");

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByTestId("answer")).toHaveTextContent("Procyra handles procure to pay.");
  });
});
