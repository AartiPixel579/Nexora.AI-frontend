import type { ReactNode } from "react";

import { RequireAuth } from "@/components/RequireAuth";
import { TopBar } from "@/components/TopBar";

/** Every page of the dashboard that needs a login (F02). */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TopBar />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">{children}</main>
    </RequireAuth>
  );
}
