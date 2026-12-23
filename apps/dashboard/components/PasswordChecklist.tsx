/** The password rules with a tick for each one already met (decision 0029). */
import { PASSWORD_RULES } from "@/lib/password";

export function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul aria-label="Password rules" className="grid grid-cols-1 gap-0.5 text-xs sm:grid-cols-2">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.id} className={met ? "text-green-700" : "text-slate-500"}>
            <span aria-hidden="true">{met ? "✓" : "○"}</span> {rule.label}
            <span className="sr-only">{met ? " (done)" : " (missing)"}</span>
          </li>
        );
      })}
    </ul>
  );
}
