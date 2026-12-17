import { BackendStatus } from "@/components/BackendStatus";
import { TryIt } from "@/components/TryIt";

export default function WidgetTestPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-10">
      <h1 className="text-3xl font-semibold">Nexora.AI Widget</h1>
      <p className="text-slate-600">
        Test page for the chat widget that client companies put on their websites.
      </p>
      <BackendStatus />
      <TryIt />
    </main>
  );
}
