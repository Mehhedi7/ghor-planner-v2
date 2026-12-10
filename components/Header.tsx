"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/config";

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
    <header className="h-16 border-b border-zinc-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-lg border border-zinc-900 flex items-center justify-center bg-white shrink-0">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            className="w-4 h-4 text-zinc-900"
          >
            <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
            <path d="M9 21v-6h6v6" />
          </svg>
        </span>
        <div className="truncate">
          <span className="font-semibold text-zinc-900 tracking-tight text-sm sm:text-base">
            Ghor Planner
          </span>
          <span className="ml-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#14532d]">
            V2 3D
          </span>
          <span className="hidden sm:inline text-zinc-400 mx-1.5">•</span>
          <span className="hidden sm:inline text-xs text-zinc-500">
            ঘর প্ল্যানার
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {rightContent}
        {userEmail && (
          <span className="hidden md:inline text-xs text-zinc-500 max-w-44 truncate">
            {userEmail}
          </span>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="min-h-9 rounded-xl border border-zinc-300 hover:bg-zinc-50 px-3 py-1.5 text-xs sm:text-sm font-medium text-zinc-800 transition-colors cursor-pointer disabled:opacity-60"
        >
          {loggingOut ? "..." : "Log out"}
        </button>
      </div>
    </header>
  );
}
