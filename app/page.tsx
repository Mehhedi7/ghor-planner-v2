import Link from "next/link";
import { ThemeControls } from "@/components/ThemeControls";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-glass-mesh flex flex-col">
      <header className="glass-strong mx-3 sm:mx-8 mt-3 h-15 rounded-2xl px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              className="w-4 h-4 text-zinc-900 dark:text-zinc-100"
            >
              <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
              <path d="M9 21v-6h6v6" />
            </svg>
          </span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight truncate">
            Ghor Planner{" "}
            <span className="text-xs font-semibold text-[#14532d] dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-md">
              V2
            </span>{" "}
            <span className="text-zinc-600 dark:text-zinc-300 font-normal hidden sm:inline">
              ঘর প্ল্যানার
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeControls compact />
          <Link
            href="/login"
            className="glass-subtle rounded-xl hover:brightness-95 px-3.5 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-100 transition"
          >
            Log in
          </Link>
          <Link
            href="/dashboard"
            className="btn-accent-gradient rounded-xl px-4 py-2 text-sm font-medium"
          >
            Open App
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-12 sm:py-20 flex flex-col lg:flex-row items-center gap-10">
        <div className="flex-1 space-y-6 text-center lg:text-left animate-glass-in">
          <div className="glass-subtle inline-flex items-center gap-2 rounded-full border border-emerald-500/30 px-3 py-1 text-xs font-medium text-[#14532d] dark:text-emerald-300">
            100% Free • Realistic PBR 3D • Bangladeshi Architecture
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
            Design your Bangladeshi home in 2D and realistic sunlight 3D.
          </h1>
          <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 max-w-xl mx-auto lg:mx-0">
            Convert Katha, Decimal, and Feet automatically. Plan every floor with
            readymade room objects, RCC columns, chajjas, veranda railings,
            window grills, time-of-day sunlight, and cutaway views.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
            <Link
              href="/dashboard"
              className="btn-accent-gradient w-full sm:w-auto min-h-11 inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm font-medium"
            >
              Start Planning Free
            </Link>
            <Link
              href="/login"
              className="glass-subtle w-full sm:w-auto min-h-11 inline-flex items-center justify-center rounded-xl hover:brightness-95 px-6 py-3 text-sm font-medium text-zinc-800 dark:text-zinc-100"
            >
              Sign in / Create Account
            </Link>
          </div>
        </div>

        <div className="glass animate-glass-in w-full max-w-md rounded-2xl p-6">
          <svg
            viewBox="0 0 320 260"
            fill="none"
            className="w-full h-auto"
            aria-label="3D Realistic House Preview Illustration"
          >
            {/* Sky & Ground */}
            <rect width="320" height="175" rx="12" fill="#eef6fb" />
            <rect y="160" width="320" height="100" rx="12" fill="#e5e7eb" />
            {/* House volume */}
            <polygon points="60,185 160,222 260,185 260,125 160,162 60,125" fill="#f5f4ef" stroke="#27272a" strokeWidth="1.5" />
            <polygon points="160,222 260,185 260,125 160,162" fill="#e6e1d6" stroke="#27272a" strokeWidth="1.5" />
            {/* Upper floor */}
            <polygon points="60,125 160,162 260,125 260,70 160,107 60,70" fill="#f5f4ef" stroke="#27272a" strokeWidth="1.5" />
            <polygon points="160,162 260,125 260,70 160,107" fill="#e6e1d6" stroke="#27272a" strokeWidth="1.5" />
            {/* Roof parapet */}
            <polygon points="60,70 160,33 260,70 160,107" fill="#cbd5e1" stroke="#27272a" strokeWidth="1.5" />
            {/* Windows with glass */}
            <polygon points="82,155 110,166 110,145 82,134" fill="#93c5fd" stroke="#27272a" strokeWidth="1.2" />
            <polygon points="82,102 110,113 110,92 82,81" fill="#93c5fd" stroke="#27272a" strokeWidth="1.2" />
            <polygon points="195,180 225,169 225,148 195,159" fill="#93c5fd" stroke="#27272a" strokeWidth="1.2" />
            {/* Door */}
            <polygon points="124,209 144,216 144,174 124,167" fill="#78350f" stroke="#27272a" strokeWidth="1.2" />
            {/* Overhead water tank */}
            <rect x="200" y="38" width="22" height="18" rx="3" fill="#18181b" />
            <text x="14" y="22" fontSize="10" fill="#14532d" fontWeight="600" fontFamily="monospace">
              V2 • PBR SUNLIGHT + BANGLADESHI DETAILS
            </text>
          </svg>
        </div>
      </main>
    </div>
  );
}
