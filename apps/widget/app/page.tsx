import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { BackendStatus } from "@/components/BackendStatus";
import { NexoraBot } from "@/components/NexoraBot";
import { TryIt } from "@/components/TryIt";

export default function WidgetTestPage() {
  return (
    // The dark Nexora look belongs to this test page only (not to the clients' chat page)
    <div className="relative isolate min-h-screen bg-[#060A14] text-slate-100 selection:bg-cyan-400/30 selection:text-cyan-100">
      <AmbientBackdrop />
      <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-8 px-6 py-12">
        <section className="nexora-glass animate-nexora-fade-up rounded-3xl border-white/20 p-8 sm:p-10">
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
            <div className="flex max-w-xl flex-col gap-4">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-300/30 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-cyan-100">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-cyan-300" fill="currentColor">
                  <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
                </svg>
                Next Generation AI Widget
              </span>
              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
                <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-purple-400 bg-clip-text text-transparent">
                  Nexora.AI
                </span>{" "}
                Widget
              </h1>
              <p className="text-base leading-relaxed text-slate-300">
                Test page for the chat widget that client companies put on their websites. Launch
                the hosted chat view or inject the live floating bubble right here.
              </p>
              <div className="text-sm text-slate-400">
                <BackendStatus />
              </div>
            </div>
            <div className="shrink-0">
              <NexoraBot bubbleText="Hi! Ask me anything." subText="Live AI Widget" />
            </div>
          </div>
        </section>

        <TryIt />
      </main>
    </div>
  );
}
