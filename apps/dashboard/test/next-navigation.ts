/** Fake Next.js router for component tests: vi.mock("next/navigation", () => navigationMock) */
import { vi } from "vitest";

export const router = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

export const navigation = {
  pathname: "/",
  search: "",
};

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(navigation.search),
};
