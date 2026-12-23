import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AmbientBackdrop } from "@/components/AmbientBackdrop";

import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Nexora.AI Dashboard",
  description: "Set up and run your company's AI chatbot",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="nexora-dark relative min-h-screen bg-[#060A14] text-slate-100 antialiased selection:bg-cyan-400/30 selection:text-cyan-100">
        <AmbientBackdrop />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
