"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-glass-mesh flex items-center justify-center p-4">
      <div className="glass-strong animate-glass-in w-full max-w-md rounded-2xl p-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl border border-zinc-900/20 dark:border-white/20 glass-subtle flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            className="w-6 h-6 text-zinc-900 dark:text-zinc-100"
          >
            <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
            <path d="M9 21v-6h6v6" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
          Taking a moment to wake up, please wait...
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Something interrupted the connection. Please try again in a second.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            onClick={() => reset()}
            className="flex-1 min-h-11 rounded-xl btn-accent-gradient font-medium text-sm py-2.5 px-4 cursor-pointer"
          >
            Retry
          </button>
          <Link
            href="/dashboard"
            className="flex-1 min-h-11 inline-flex items-center justify-center rounded-xl glass-subtle text-zinc-800 dark:text-zinc-100 font-medium text-sm py-2.5 px-4 hover:brightness-95"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
