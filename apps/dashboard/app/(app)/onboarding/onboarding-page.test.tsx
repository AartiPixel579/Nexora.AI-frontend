/** Onboarding while Branding > Languages is hidden: one step, then the dashboard. */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import OnboardingPage from "./page";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

describe("onboarding", () => {
  it("has only the brand step and no language choice", async () => {
    mockFetch({
      ...sessionAs("owner"),
      "GET /api/core/v1/tenant/settings": () => json(SETTINGS),
    });
    renderWithProviders(<OnboardingPage />);

    expect(await screen.findByText("Step 1 of 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finish" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/^English/)).not.toBeInTheDocument();
  });
});
