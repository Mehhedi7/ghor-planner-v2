"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/config";
import { ThemeControls } from "./ThemeControls";

export function Header({
  userEmail,
  rightContent,
}: {
  userEmail?: string | null;
  rightContent?: React.ReactNode;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut(getFirebaseAuth());
    } finally {
      router.push("/login");
    }
  }

  return (
    <header className="glass-strong mx-3 sm:mx-6 mt-3 h-15 rounded-2xl px-4 sm:px-5 flex items-center justify-between gap-3 shrink-0 z-20">
      <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-xl glass-subtle flex items-center justify-center shrink-0">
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
        <div className="truncate">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight text-sm sm:text-base">
            Ghor Planner
          </span>
          <span className="ml-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#14532d] dark:text-emerald-300">
            V2 3D
          </span>
          <span className="hidden sm:inline text-zinc-400 mx-1.5">•</span>
          <span className="hidden sm:inline text-xs text-zinc-600 dark:text-zinc-300">
            ঘর প্ল্যানার
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {rightContent}
        <ThemeControls compact />
        {userEmail && (
          <span className="hidden md:inline text-xs text-zinc-600 dark:text-zinc-300 max-w-44 truncate">
            {userEmail}
          </span>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="glass-subtle min-h-9 rounded-xl hover:brightness-95 px-3 py-1.5 text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-100 transition cursor-pointer disabled:opacity-60"
        >
          {loggingOut ? "..." : "Log out"}
        </button>
      </div>
    </header>
  );
}
