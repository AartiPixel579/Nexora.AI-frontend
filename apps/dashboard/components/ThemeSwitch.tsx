"use client";

/** Light / Dark / Device: the dashboard's colours (lib/theme.ts). */
import { useTheme, type ThemeChoice } from "@/lib/theme";

const CHOICES: { value: ThemeChoice; label: string; icon: string }[] = [
  { value: "light", label: "Light", icon: "☀" },
  { value: "dark", label: "Dark", icon: "☾" },
  { value: "system", label: "Device", icon: "◐" },
];

export function ThemeSwitch() {
  const [choice, choose] = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-white/12 dark:bg-white/5"
    >
      {CHOICES.map((item) => {
        const active = choice === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => choose(item.value)}
            className={`flex items-center gap-1 rounded-md px-2 py-1 transition-colors ${
              active
                ? "bg-slate-900 text-white dark:bg-cyan-400/20 dark:text-cyan-100"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
