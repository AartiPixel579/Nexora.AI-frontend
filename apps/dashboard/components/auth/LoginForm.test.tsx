import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { navigation, router } from "@/test/next-navigation";
import { OWNER, renderWithProviders } from "@/test/render";

import { LoginForm } from "./LoginForm";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

async function logIn(password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "asha@acme.test");
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

beforeEach(() => {
  navigation.search = "";
});

describe("LoginForm", () => {
  it("logs in and goes back to the page the user wanted", async () => {
    navigation.search = "?next=%2Fsettings%2Fbranding";
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/login": () => json({ access: "access-1", user: OWNER }),
      "GET /api/core/v1/auth/me": () => json(OWNER),
    });
    renderWithProviders(<LoginForm />);

    await logIn("right-password");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/settings/branding"));
  });

  it("never follows ?next= to another website", async () => {
    navigation.search = "?next=https%3A%2F%2Fevil.example";
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/login": () => json({ access: "access-1", user: OWNER }),
      "GET /api/core/v1/auth/me": () => json(OWNER),
    });
    renderWithProviders(<LoginForm />);

    await logIn("right-password");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });

  it("says so when the email or password is wrong", async () => {
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/auth/login": () => apiError(401, "not_authenticated"),
    });
    renderWithProviders(<LoginForm />);

    await logIn("wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong email or password.");
    expect(router.replace).not.toHaveBeenCalled();
  });
});
