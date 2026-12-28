import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";

import { THEME_SCRIPT } from "@/lib/theme";

import "./globals.css";
import { Providers } from "./providers";

// Fonts of the mockup (decision 0010): Next.js downloads them at build time and serves them
// from our own site (no request to Google from the visitor's browser)
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nexora.AI Dashboard",
  description: "Set up and run your company's AI chatbot",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme class is set before the first paint (THEME_SCRIPT), so React may see it differ
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative min-h-screen font-sans antialiased selection:bg-nx-cyan/30">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
