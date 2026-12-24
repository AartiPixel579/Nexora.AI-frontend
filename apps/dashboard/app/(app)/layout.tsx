import type { ReactNode } from "react";

import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { AppShell } from "@/components/AppShell";
import { RequireAuth } from "@/components/RequireAuth";

/** Every page of the dashboard that needs a login (F02): menu on the left, ☰ on phones. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AmbientBackdrop />
      <AppShell>{children}</AppShell>
    </RequireAuth>
  );
}
