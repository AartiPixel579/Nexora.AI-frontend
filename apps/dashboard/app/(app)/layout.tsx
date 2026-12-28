import type { ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";

/** Every page of the dashboard that needs a login (F02): navy menu on the left, ☰ on phones
 * (flat page background as in the mockup, decision 0010). */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AppShell>{children}</AppShell>
    </RequireAuth>
  );
}
