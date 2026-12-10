"use client";

import { useParams } from "next/navigation";
import Link from "next/link";

export default function SharePage() {
  const params = useParams<{ slug: string }>();
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-3">
      <h1 className="text-lg font-semibold text-zinc-900">
        Shared Design: {params?.slug}
      </h1>
      <Link
        href="/"
        className="rounded-xl bg-[#14532d] text-white px-4 py-2 text-sm"
      >
        Home
      </Link>
    </div>
  );
}
