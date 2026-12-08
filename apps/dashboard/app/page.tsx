import { BackendStatus } from "@/components/BackendStatus";

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-10">
      <h1 className="text-3xl font-semibold">Nexora.AI Dashboard</h1>
      <p className="text-slate-600">
        Set up your company&apos;s chatbot: branding, API keys and knowledge sources.
      </p>
      <BackendStatus />
    </main>
  );
}
