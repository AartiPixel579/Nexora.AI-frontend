/**
 * Animated 3D-styled AI robot mascot inspired by futuristic glassmorphism:
 * pearl-white spheroid shell, glossy black visor, warm amber-orange glowing eyes,
 * copper accents, dual antennae, concentric floor ripples, and floating speech bubble.
 */
export function NexoraBot({
  bubbleText = "Hi! Can I help you?",
  subText = "AI Assistant Ready",
  compact = false,
}: {
  bubbleText?: string;
  subText?: string;
  compact?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative flex flex-col items-center justify-center select-none ${
        compact ? "h-44 w-44" : "h-64 w-64 sm:h-72 sm:w-72"
      }`}
    >
      {/* Ambient cyan-purple-amber halo behind mascot */}
      <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-cyan-400/25 via-purple-500/20 to-amber-400/20 blur-2xl" />

      {/* Floating glassmorphic speech bubble */}
      {bubbleText ? (
        <div className="animate-nexora-float-delayed nexora-glass absolute -top-1 -right-2 z-20 rounded-2xl rounded-bl-sm px-3.5 dark:border-white/25 py-2 text-left sm:right-0">
          <p className="text-xs font-semibold text-cyan-800 dark:text-cyan-200">{bubbleText}</p>
          {subText ? (
            <p className="text-[11px] text-slate-600 dark:text-slate-300">{subText}</p>
          ) : null}
        </div>
      ) : null}

      {/* Levitating 3D-styled AI bot SVG */}
      <div className="animate-nexora-float relative z-10">
        <svg
          viewBox="0 0 180 180"
          className={compact ? "h-34 w-34" : "h-44 w-44 sm:h-48 sm:w-48"}
          fill="none"
        >
          <defs>
            <linearGradient
              id="nexoraShell"
              x1="34"
              y1="24"
              x2="146"
              y2="162"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient
              id="nexoraVisor"
              x1="45"
              y1="52"
              x2="135"
              y2="104"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#050814" />
              <stop offset="100%" stopColor="#111827" />
            </linearGradient>
            <linearGradient
              id="nexoraCopper"
              x1="40"
              y1="45"
              x2="140"
              y2="155"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <radialGradient id="nexoraAmberGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDBA74" stopOpacity="1" />
              <stop offset="55%" stopColor="#F97316" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Dual antennae */}
          <rect
            x="66"
            y="18"
            width="4"
            height="18"
            rx="2"
            transform="rotate(-12 66 18)"
            fill="url(#nexoraShell)"
          />
          <circle cx="65" cy="16" r="4.5" fill="#FBBF24" />
          <rect
            x="78"
            y="15"
            width="4"
            height="19"
            rx="2"
            transform="rotate(-5 78 15)"
            fill="url(#nexoraShell)"
          />
          <circle cx="79" cy="13" r="4.5" fill="#22D3EE" />

          {/* Glowing orange ear rings */}
          <rect x="24" y="64" width="14" height="32" rx="7" fill="url(#nexoraCopper)" />
          <circle cx="31" cy="80" r="4" fill="#FEF3C7" />
          <rect x="142" y="64" width="14" height="32" rx="7" fill="url(#nexoraCopper)" />
          <circle cx="149" cy="80" r="4" fill="#FEF3C7" />

          {/* Pearl-white spheroid head */}
          <rect x="34" y="34" width="112" height="82" rx="38" fill="url(#nexoraShell)" />

          {/* Glossy black visor with copper trim */}
          <rect
            x="45"
            y="48"
            width="90"
            height="52"
            rx="24"
            fill="url(#nexoraVisor)"
            stroke="url(#nexoraCopper)"
            strokeWidth="2.5"
          />

          {/* Warm amber-orange circular digital eyes */}
          <circle cx="71" cy="74" r="16" fill="url(#nexoraAmberGlow)" opacity="0.55" />
          <circle cx="109" cy="74" r="16" fill="url(#nexoraAmberGlow)" opacity="0.55" />
          <circle cx="71" cy="74" r="9.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1.5" />
          <circle cx="109" cy="74" r="9.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1.5" />
          <circle cx="68.5" cy="71" r="2.8" fill="#FFFBEB" />
          <circle cx="106.5" cy="71" r="2.8" fill="#FFFBEB" />

          {/* Compact torso + arms + copper core port */}
          <rect
            x="40"
            y="122"
            width="14"
            height="24"
            rx="7"
            transform="rotate(14 40 122)"
            fill="url(#nexoraShell)"
          />
          <rect
            x="126"
            y="122"
            width="14"
            height="24"
            rx="7"
            transform="rotate(-14 126 122)"
            fill="url(#nexoraShell)"
          />
          <rect x="52" y="118" width="76" height="42" rx="21" fill="url(#nexoraShell)" />
          <rect x="73" y="126" width="34" height="10" rx="5" fill="#1E293B" />
          <circle
            cx="90"
            cy="147"
            r="7"
            fill="#0F172A"
            stroke="url(#nexoraCopper)"
            strokeWidth="2"
          />
          <circle cx="90" cy="147" r="3" fill="#22D3EE" />
        </svg>
      </div>

      {/* Concentric glowing floor ripples */}
      <div className="relative -mt-4 flex items-center justify-center">
        <div className="h-6 w-36 rounded-full border border-cyan-400/50 bg-purple-500/15 blur-[1px]" />
        <div className="animate-nexora-ripple absolute h-8 w-44 rounded-full border border-cyan-400/50" />
        <div className="animate-nexora-ripple absolute h-8 w-44 rounded-full border border-purple-400/40 [animation-delay:1.5s]" />
      </div>
    </div>
  );
}
