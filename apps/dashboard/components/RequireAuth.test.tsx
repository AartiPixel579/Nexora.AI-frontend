import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { navigation, router } from "@/test/next-navigation";
import { OWNER, renderWithProviders } from "@/test/render";

import { RequireAuth } from "./RequireAuth";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

describe("RequireAuth", () => {
  it("sends a logged-out visitor to the login page, remembering where they were", async () => {
    navigation.pathname = "/settings/branding";
    mockFetch({ "POST /api/auth/refresh": () => apiError(401, "not_authenticated") });

    renderWithProviders(<RequireAuth>secret page</RequireAuth>);

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/login?next=%2Fsettings%2Fbranding"),
    );
    expect(screen.queryByText("secret page")).not.toBeInTheDocument();
  });

  it("shows the page when the refresh cookie still works (e.g. after a reload)", async () => {
    mockFetch({
      "POST /api/auth/refresh": () => json({ access: "access-1" }),
      "GET /api/core/v1/auth/me": () => json(OWNER),
    });

    renderWithProviders(<RequireAuth>secret page</RequireAuth>);

    expect(await screen.findByText("secret page")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
