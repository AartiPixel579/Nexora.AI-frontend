/**
 * Ambient backdrop with coordinate grid, drifting radial glows and pulsing sparkles.
 * Soft and pale in light mode, deep space-navy in dark mode.
 */
export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#f4f7fb] dark:bg-[#060A14]"
    >
      {/* Coordinate grid */}
      <div className="nexora-grid-bg absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_20%,black_40%,transparent_100%)] dark:opacity-80" />

      {/* Ambient radial glow orbs */}
      <div className="animate-nexora-orb absolute -top-32 left-1/4 h-[420px] w-[420px] rounded-full bg-cyan-400/10 blur-[120px] dark:bg-cyan-500/12" />
      <div className="animate-nexora-orb absolute top-1/3 -right-24 h-[380px] w-[380px] rounded-full bg-indigo-400/10 blur-[130px] [animation-delay:3s] dark:bg-indigo-600/14" />
      <div className="animate-nexora-orb absolute -bottom-32 left-1/3 h-[340px] w-[340px] rounded-full bg-emerald-300/10 blur-[120px] [animation-delay:6s] dark:bg-emerald-400/10" />

      {/* Pulsing 4-point star sparkles (dark mode only) */}
      <div className="hidden dark:block">
        <Sparkle className="top-[14%] left-[18%]" delay="0s" />
        <Sparkle className="top-[28%] right-[22%]" delay="1.2s" />
        <Sparkle className="top-[52%] left-[10%]" delay="2.1s" />
        <Sparkle className="bottom-[22%] right-[14%]" delay="0.7s" />
        <Sparkle className="top-[18%] left-[58%]" delay="2.8s" />
      </div>
    </div>
  );
}

function Sparkle({ className, delay }: { className: string; delay: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      style={{ animationDelay: delay }}
      className={`animate-nexora-sparkle absolute h-4 w-4 text-cyan-300/80 ${className}`}
      fill="currentColor"
    >
      <path d="M12 0L14.2 9.8L24 12L14.2 14.2L12 24L9.8 14.2L0 12L9.8 9.8L12 0Z" />
    </svg>
  );
}
