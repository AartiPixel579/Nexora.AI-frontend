/** Passwords and accounts in the dashboard (backend decision 0029). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProfilePage from "@/app/(app)/settings/profile/page";
import { RequireAuth } from "@/components/RequireAuth";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { navigation } from "@/test/next-navigation";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { LoginForm } from "./LoginForm";
import { ResetPasswordForm } from "./ResetPasswordForm";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

const ME = "GET /api/core/v1/auth/me";
const CHANGE = "POST /api/auth/change-password";
const STRONG = "Fresh#Start2026";

afterEach(() => {
  navigation.search = "";
});

async function fillNewPassword(user: ReturnType<typeof userEvent.setup>, current: string) {
  await user.type(screen.getByLabelText(/Current password|Password you got/), current);
  await user.type(screen.getByLabelText("New password"), STRONG);
  await user.type(screen.getByLabelText("New password again"), STRONG);
}

describe("temporary password", () => {
  it("shows only 'Choose your own password' until it is changed", async () => {
    const backend = mockFetch({
      ...sessionAs("agent"),
      [ME]: [
        () => json({ ...OWNER, role: "agent", must_change_password: true }),
        () => json({ ...OWNER, role: "agent", must_change_password: false }),
      ],
      [CHANGE]: () => json({ access: "access-2", user: { ...OWNER, must_change_password: false } }),
    });
    const user = userEvent.setup();
    renderWithProviders(
      <RequireAuth>
        <p>The dashboard</p>
      </RequireAuth>,
    );

    expect(await screen.findByText("Choose your own password")).toBeInTheDocument();
    expect(screen.queryByText("The dashboard")).toBeNull();
    const save = screen.getByRole("button", { name: "Save and continue" });
    expect(save).toBeDisabled();

    await fillNewPassword(user, "Temp#Pass42");
    await user.click(save);

    expect(await screen.findByText("The dashboard")).toBeInTheDocument();
    const sent = backend.calls(CHANGE)[0];
    expect(sent.headers.get("authorization")).toBe("Bearer access-1");
    expect(await sent.json()).toEqual({ current_password: "Temp#Pass42", new_password: STRONG });
  });

  it("shows the backend's message next to the field", async () => {
    mockFetch({
      ...sessionAs("agent"),
      [ME]: () => json({ ...OWNER, role: "agent", must_change_password: true }),
      [CHANGE]: () =>
        apiError(400, "validation_error", {
          current_password: ["The current password is wrong."],
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(
      <RequireAuth>
        <p>The dashboard</p>
      </RequireAuth>,
    );

    await screen.findByText("Choose your own password");
    await fillNewPassword(user, "Wrong#Pass1");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await screen.findByText("The current password is wrong.")).toBeInTheDocument();
  });

  it("asks for the new password twice", async () => {
    mockFetch({
      ...sessionAs("agent"),
      [ME]: () => json({ ...OWNER, role: "agent", must_change_password: true }),
    });
    const user = userEvent.setup();
    renderWithProviders(
      <RequireAuth>
        <p>x</p>
      </RequireAuth>,
    );

    await screen.findByText("Choose your own password");
    await user.type(screen.getByLabelText("Password you got"), "Temp#Pass42");
    await user.type(screen.getByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("New password again"), "Fresh#Start2025");

    expect(screen.getByText("The two passwords are not the same.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save and continue" })).toBeDisabled();
  });
});

describe("forgot password", () => {
  it("the login page links to it", async () => {
    mockFetch({ "POST /api/auth/refresh": () => apiError(401, "not_authenticated") });
    renderWithProviders(<LoginForm />);

    expect(await screen.findByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("sends the email and gives the same answer for every address", async () => {
    const backend = mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/core/v1/auth/forgot-password": () => json({ detail: "sent" }, 202),
    });
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), " ravi@acme.test ");
    await user.click(screen.getByRole("button", { name: "Send link" }));

    expect(
      await screen.findByText(/If ravi@acme.test has an account, we sent it a link/),
    ).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/auth/forgot-password")[0].json()).toEqual({
      email: "ravi@acme.test",
    });
  });

  it("says so when there were too many requests", async () => {
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/core/v1/auth/forgot-password": () => apiError(429, "rate_limited"),
    });
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), "ravi@acme.test");
    await user.click(screen.getByRole("button", { name: "Send link" }));

    expect(await screen.findByText("rate_limited message")).toBeInTheDocument();
  });
});

describe("reset password with the link", () => {
  it("sets the new password with the link's uid and token", async () => {
    navigation.search = "?uid=u-1&token=t-1";
    const backend = mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/core/v1/auth/reset-password": () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("New password again"), STRONG);
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    expect(await screen.findByText(/Your password was changed/)).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/auth/reset-password")[0].json()).toEqual({
      uid: "u-1",
      token: "t-1",
      new_password: STRONG,
    });
  });

  it("explains an expired or used link and offers a new one", async () => {
    navigation.search = "?uid=u-1&token=old";
    mockFetch({
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
      "POST /api/core/v1/auth/reset-password": () =>
        apiError(400, "validation_error", { token: ["This link is invalid or has expired."] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("New password"), STRONG);
    await user.type(screen.getByLabelText("New password again"), STRONG);
    await user.click(screen.getByRole("button", { name: "Save new password" }));

    const alert = await screen.findByText(/This link is invalid or has expired/);
    expect(within(alert).getByRole("link", { name: "Ask for a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("an incomplete link offers a new one", async () => {
    navigation.search = "?uid=u-1";
    mockFetch({ "POST /api/auth/refresh": () => apiError(401, "not_authenticated") });
    renderWithProviders(<ResetPasswordForm />);

    expect(await screen.findByText("This link is not complete. Ask for a new one.")).toBeVisible();
  });
});

describe("profile", () => {
  it("shows who you are and saves your name", async () => {
    const backend = mockFetch({
      ...sessionAs("agent"),
      "PATCH /api/core/v1/auth/me": () => json({ ...OWNER, role: "agent", name: "Asha G" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<ProfilePage />);

    expect(await screen.findByText("asha@acme.test")).toBeInTheDocument();
    expect(screen.getByText("Handoff specialist")).toBeInTheDocument(); // decision 0011
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Asha G");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Your name was saved.")).toBeInTheDocument();
    expect(await backend.calls("PATCH /api/core/v1/auth/me")[0].json()).toEqual({
      name: "Asha G",
    });
  });

  it("changes the password and stays logged in", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CHANGE]: () => json({ access: "access-2", user: OWNER }),
    });
    const user = userEvent.setup();
    renderWithProviders(<ProfilePage />);

    await screen.findByText("asha@acme.test");
    await fillNewPassword(user, "Old#Pass2026");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByText("Your password was changed.")).toBeInTheDocument();
    await waitFor(() => expect(backend.calls(CHANGE)).toHaveLength(1));
  });
});
