/** The company's own hand-over switch (backend decision 0035, enabled_features.human_handoff). */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import { HandoffSwitch } from "./HandoffSwitch";

const GET = "GET /api/core/v1/tenant/settings";
const PATCH = "PATCH /api/core/v1/tenant/settings";
const OFF = {
  ...SETTINGS,
  enabled_features: { ...SETTINGS.enabled_features, human_handoff: false },
};
const ON = {
  ...OFF,
  version: OFF.version + 1,
  enabled_features: { ...OFF.enabled_features, human_handoff: true },
};

describe("HandoffSwitch", () => {
  it("says it is off and switches it on, keeping the other features", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [GET]: () => json(OFF),
      [PATCH]: () => json(ON),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffSwitch />);

    const toggle = await screen.findByRole("switch", { name: "Hand chats to a person" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("Hand-over to a person is off.")).toBeVisible();

    await user.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    expect(screen.getByText("Hand-over to a person is on.")).toBeVisible();
    const sent = await backend.calls(PATCH)[0].json();
    expect(sent.expected_version).toBe(OFF.version);
    expect(sent.enabled_features).toEqual({ ...OFF.enabled_features, human_handoff: true });
    expect(sent.change_note).toBe("Hand-over to a person switched on");
  });

  it("shows the backend's message when saving fails", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [GET]: () => json(OFF),
      [PATCH]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffSwitch />);

    await user.click(await screen.findByRole("switch"));

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("only owners and admins can change it", async () => {
    mockFetch({ ...sessionAs("knowledge_editor"), [GET]: () => json(OFF) });
    renderWithProviders(<HandoffSwitch />);

    expect(await screen.findByText("An owner or admin can switch it on.")).toBeVisible();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });
});
