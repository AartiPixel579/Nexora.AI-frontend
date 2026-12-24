"use client";

/**
 * Login and sign-up pages: futuristic split hero with animated AI mascot,
 * stacked glassmorphic feature cards, and frosted-glass auth card. Always dark.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { NexoraBot } from "@/components/NexoraBot";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";

const HERO_FEATURES = [
  {
    title: "Boost Productivity",
    subtitle: "Automate support, focus on what matters.",
    badgeClass: "from-sky-400 to-indigo-500 shadow-[0_0_16px_rgba(56,189,248,0.45)]",
    icon: "⚡",
  },
  {
    title: "Brand Freedom",
    subtitle: "Customize tone, colors, and live preview.",
    badgeClass: "from-purple-400 to-fuchsia-500 shadow-[0_0_16px_rgba(168,85,247,0.45)]",
    icon: "✦",
  },
  {
    title: "Safe & Secure",
    subtitle: "Verified sources, role-based team control.",
    badgeClass: "from-cyan-400 to-teal-400 shadow-[0_0_16px_rgba(34,211,238,0.45)]",
    icon: "🛡",
  },
] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  // Becomes true once the form was shown to a logged-out visitor, and stays true
  const [formShown, setFormShown] = useState(false);
  if (status === "anonymous" && !formShown) setFormShown(true);

  useEffect(() => {
    if (status === "authenticated" && !formShown) router.replace("/");
  }, [status, formShown, router]);

  if (!formShown) return <Spinner />;
  // Login and sign-up always use the dark look (the light/dark choice is for the dashboard)
  return (
    <div className="nexora-dark min-h-screen text-slate-100">
      <AmbientBackdrop />
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center gap-10 px-6 py-10 lg:grid lg:grid-cols-12 lg:gap-12">
        {/* Left futuristic AI showcase */}
        <section className="hidden flex-col gap-6 lg:col-span-7 lg:flex">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-300/30 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-cyan-100 backdrop-blur-md">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-cyan-300" fill="currentColor">
              <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
            </svg>
            Next Generation AI Assistant
          </span>

          <h1 className="text-4xl leading-[1.12] font-bold tracking-tight text-white xl:text-5xl">
            Smarter{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-purple-400 bg-clip-text text-transparent">
              AI
            </span>{" "}
            for a Brighter{" "}
            <span className="bg-gradient-to-r from-white to-sky-200 bg-clip-text text-transparent">
              Customer Experience
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-300">
            Your intelligent companion for instant answers, knowledge curation, and branded chat.
            Let AI handle the repetitive questions so your team can focus on what truly matters.
          </p>

          <div className="flex items-center gap-6 pt-1">
            <NexoraBot bubbleText="Hi! Ready to assist." subText="24/7 Knowledge AI" />
            <div className="flex flex-1 flex-col gap-3">
              {HERO_FEATURES.map((item) => (
                <div
                  key={item.title}
                  className="nexora-glass flex items-center justify-between gap-3 rounded-2xl border-white/20 px-4 py-3 transition-transform duration-200 hover:-translate-y-0.5 hover:border-cyan-300/45"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm text-white ${item.badgeClass}`}
                    >
                      {item.icon}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-slate-300">{item.subtitle}</p>
                    </div>
                  </div>
                  <span aria-hidden="true" className="text-sm text-slate-300">
                    →
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom floating trust bar */}
          <div className="nexora-glass flex w-fit items-center gap-4 rounded-2xl border-white/20 px-4 py-2.5">
            <div className="flex -space-x-2" aria-hidden="true">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-cyan-400 to-sky-600 text-[10px] font-bold text-white">
                A
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-purple-400 to-indigo-600 text-[10px] font-bold text-white">
                K
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-amber-400 to-orange-600 text-[10px] font-bold text-white">
                N
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-emerald-400 to-teal-600 text-[10px] font-bold text-white">
                +
              </span>
            </div>
            <div className="text-xs">
              <p className="font-semibold text-white">Trusted by modern support teams</p>
              <p className="text-slate-400">Multi-tenant knowledge, branding &amp; analytics</p>
            </div>
          </div>
        </section>

        {/* Right auth card */}
        <section className="flex w-full max-w-md flex-col justify-center gap-6 lg:col-span-5">
          <div className="flex items-center justify-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-purple-500 text-white shadow-[0_0_20px_rgba(34,211,238,0.45)]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
              </svg>
            </span>
            <p className="text-center text-2xl font-bold tracking-tight text-white">Nexora.AI</p>
          </div>
          {children}
        </section>
      </main>
    </div>
  );
}
