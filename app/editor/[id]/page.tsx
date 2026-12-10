"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { AuthGuard } from "@/components/AuthGuard";

export default function EditorPage() {
  const params = useParams<{ id: string }>();

  return (
    <AuthGuard>
      {() => (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-3">
          <h1 className="text-lg font-semibold text-zinc-900">
            Editor Loading (Design: {params?.id})
          </h1>
          <Link
            href="/dashboard"
            className="rounded-xl bg-[#14532d] text-white px-4 py-2 text-sm"
          >
            Back to Dashboard
          </Link>
        </div>
      )}
    </AuthGuard>
  );
}
