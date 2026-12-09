/**
 * "This answer contains a phone number" (F07). A learned answer is shown to every end user,
 * so it must not contain one person's data. The backend already replaced the real values
 * with placeholders like <PHONE_NUMBER_1>; the editor rewrites those parts.
 */
import { personalDataLabel } from "@/lib/candidates";

export function PersonalDataWarning({ types }: { types: string[] }) {
  const found = types.length > 0 ? types.map(personalDataLabel).join(", ") : "personal data";
  return (
    <div role="note" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      <p className="font-medium">Contains personal data: {found}.</p>
      <p>
        Every end user could see a learned answer. Edit the parts in &lt;angle brackets&gt; out (for
        example, write &quot;our helpline&quot; instead of a phone number), then approve.
      </p>
    </div>
  );
}
