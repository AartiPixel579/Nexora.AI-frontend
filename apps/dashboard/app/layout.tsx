import type { Metadata } from "next";
import type { ReactNode } from "react";

import { THEME_SCRIPT } from "@/lib/theme";

import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Nexora.AI Dashboard",
  description: "Set up and run your company's AI chatbot",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme class is set before the first paint (THEME_SCRIPT), so React may see it differ
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative min-h-screen antialiased selection:bg-cyan-400/30">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
