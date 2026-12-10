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
    <div className="min-h-screen bg-white arch-grid-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl border border-zinc-900 flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            className="w-6 h-6 text-zinc-900"
          >
            <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
            <path d="M9 21v-6h6v6" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-zinc-900">
          Taking a moment to wake up, please wait...
        </h2>
        <p className="text-sm text-zinc-600">
          Something interrupted the connection. Please try again in a second.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            onClick={() => reset()}
            className="flex-1 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-medium text-sm py-2.5 px-4 transition-colors cursor-pointer"
          >
            Retry
          </button>
          <Link
            href="/dashboard"
            className="flex-1 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-800 font-medium text-sm py-2.5 px-4 transition-colors text-center"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
