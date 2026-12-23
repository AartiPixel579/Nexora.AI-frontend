import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Nexora.AI Widget",
  description: "Test page for the chat widget",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      {/* Neutral on purpose: the chat page (/c/<key>) shows the client's own branding, so the
          Nexora dark look lives only on our test page (app/page.tsx). */}
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
