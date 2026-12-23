/**
 * Live preview of the chat widget with the company's branding (F02).
 * Updates while the client types or picks colours, before anything is saved.
 */
import type { TenantSettings } from "@/lib/api";

export type PreviewBranding = Pick<
  TenantSettings,
  "display_name" | "chatbot_name" | "welcome_message" | "tagline" | "colors"
> & { logoUrl: string | null };

export function ChatPreview({ branding }: { branding: PreviewBranding }) {
  const { colors } = branding;
  return (
    <figure
      aria-label="Widget preview"
      className="nexora-preserve-light flex flex-col items-end gap-3"
    >
      <div
        className="w-72 overflow-hidden rounded-xl border border-slate-200 shadow-lg"
        style={{ backgroundColor: colors.background, color: colors.text }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3"
          style={{ backgroundColor: colors.primary, color: "#FFFFFF" }}
        >
          {branding.logoUrl ? (
            // A short-lived link from file storage, so the plain img tag is right here
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt={`${branding.display_name} logo`}
              className="h-8 w-8 rounded bg-white object-contain"
            />
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-semibold">{branding.chatbot_name || "Assistant"}</p>
            {branding.tagline ? (
              <p className="truncate text-xs opacity-90">{branding.tagline}</p>
            ) : null}
          </div>
        </div>
        <div className="flex min-h-32 flex-col gap-2 p-4 text-sm">
          {branding.welcome_message ? (
            <p
              className="max-w-[85%] rounded-lg rounded-tl-none px-3 py-2"
              style={{ backgroundColor: colors.secondary, color: colors.text }}
            >
              {branding.welcome_message}
            </p>
          ) : null}
          <p
            className="max-w-[85%] self-end rounded-lg rounded-tr-none px-3 py-2"
            style={{ backgroundColor: colors.primary, color: "#FFFFFF" }}
          >
            Hi! I have a question.
          </p>
        </div>
        <div className="border-t border-slate-200 px-4 py-3 text-xs opacity-60">
          Type your message…
        </div>
      </div>
      <div
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-full text-xl shadow-lg"
        style={{ backgroundColor: colors.primary, color: "#FFFFFF" }}
      >
        💬
      </div>
      <figcaption className="sr-only">
        How the chat widget will look on {branding.display_name}&apos;s website
      </figcaption>
    </figure>
  );
}
