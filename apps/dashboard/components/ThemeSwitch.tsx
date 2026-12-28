"use client";

/** Light / Dark / Device: the dashboard's colours (lib/theme.ts); sits in the navy menu. */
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
      className="inline-flex w-fit rounded-[10px] bg-[#12303a] p-[3px] text-xs"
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
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors ${
              active ? "bg-nx-cyan text-nx-navy" : "text-[#cfe3e8] hover:text-white"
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
