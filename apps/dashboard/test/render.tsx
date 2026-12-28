/** Render a component with the app's providers (React Query + login session). */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";

import type { HiddenFeature, TenantSettings } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";

export function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{ui}</AuthProvider>
    </QueryClientProvider>,
  );
}

export const OWNER = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "asha@acme.test",
  name: "Asha",
  role: "owner" as const,
  must_change_password: false,
  hidden_features: [] as HiddenFeature[],
  tenant: { id: "22222222-2222-2222-2222-222222222222", name: "Acme" },
  available: false, // the "Available" switch for handed-over chats (decision 0035)
};

export const SETTINGS: TenantSettings = {
  version: 1,
  display_name: "Acme",
  logo_url: null,
  avatar: "mascot",
  colors: { primary: "#4F46E5", secondary: "#6366F1", background: "#FFFFFF", text: "#111827" },
  chatbot_name: "Assistant",
  welcome_message: "Hi! How can we help?",
  tagline: null,
  suggested_questions: [],
  languages: ["en"],
  default_language: "en",
  enabled_features: { voice: false, forms: false, human_handoff: false, learning: false },
  crawl: { max_pages: 200, max_depth: 10 },
  show_sources: false,
  updated_at: "2026-12-08T10:00:00Z",
  updated_by: null,
};

/** Fake-backend answers for "already logged in as <role>" (refresh cookie works, /me). */
export function sessionAs(
  role: "owner" | "admin" | "knowledge_editor" | "agent" | "viewer" | "custom",
  hiddenFeatures: HiddenFeature[] = [],
  /** e.g. { permissions: [...], custom_role: {...} } (decision 0033) */
  extra: Record<string, unknown> = {},
) {
  return {
    "POST /api/auth/refresh": () =>
      new Response(JSON.stringify({ access: "access-1" }), {
        headers: { "content-type": "application/json" },
      }),
    "GET /api/core/v1/auth/me": () =>
      new Response(JSON.stringify({ ...OWNER, role, hidden_features: hiddenFeatures, ...extra }), {
        headers: { "content-type": "application/json" },
      }),
  };
}
