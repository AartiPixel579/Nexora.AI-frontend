import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { router } from "@/test/next-navigation";
import { OWNER, renderWithProviders } from "@/test/render";

import { SignupForm } from "./SignupForm";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

async function fillIn() {
  const user = userEvent.setup();
  await screen.findByLabelText("Company name");
  await user.type(screen.getByLabelText("Company name"), "Acme");
  await user.type(screen.getByLabelText("Your name"), "Asha");
  await user.type(screen.getByLabelText("Work email"), "asha@acme.test");
  await user.type(screen.getByLabelText("Password"), "S3cure-password");
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

describe("SignupForm", () => {
  it("creates the account, starts the session and goes to onboarding", async () => {
    const backend = mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/register": () =>
        json({ user: OWNER, tenant: OWNER.tenant, access: "access-1" }, 201),
      "GET /api/core/v1/auth/me": () => json(OWNER),
    });
    renderWithProviders(<SignupForm />);

    await fillIn();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/onboarding"));
    expect(await backend.calls("POST /api/auth/register")[0].json()).toEqual({
      company_name: "Acme",
      name: "Asha",
      email: "asha@acme.test",
      password: "S3cure-password",
    });
    expect(backend.calls("GET /api/core/v1/auth/me")[0].headers.get("authorization")).toBe(
      "Bearer access-1",
    );
  });

  it("shows the backend's message next to the field it is about", async () => {
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/register": () =>
        apiError(400, "validation_error", {
          email: ["A user with this email already exists."],
          password: ["This password is too common."],
        }),
    });
    renderWithProviders(<SignupForm />);

    await fillIn();

    expect(await screen.findByText("A user with this email already exists.")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "This password is too common.",
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("says when the company is already registered (backend decision 0040)", async () => {
    const taken =
      "A company with this name is already registered. If it is yours, ask its owner to add you as a teammate.";
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/register": () => apiError(400, "validation_error", { company_name: [taken] }),
    });
    renderWithProviders(<SignupForm />);

    await fillIn();

    expect(await screen.findByLabelText("Company name")).toHaveAccessibleDescription(taken);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("keeps the button disabled until every field is filled in", async () => {
    mockFetch({ "POST /api/auth/refresh": () => apiError(401, "not_authenticated") });
    renderWithProviders(<SignupForm />);

    expect(await screen.findByRole("button", { name: "Create account" })).toBeDisabled();
  });
});
