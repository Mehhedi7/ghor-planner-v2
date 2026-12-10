"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { EditorClient } from "@/components/editor/EditorClient";
import { getSharedDesign } from "@/lib/firebase/designs";
import { DesignRecord } from "@/lib/types";

function resolveRouteSlug(paramVal: string | undefined): string {
  if (paramVal && paramVal !== "_") return paramVal;
  if (typeof window !== "undefined") {
    const parts = window.location.pathname.split("/").filter(Boolean);
    return parts[1] || "";
  }
  return "";
}

export function ShareRouteClient() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";

  const [design, setDesign] = useState<DesignRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const effectiveSlug = resolveRouteSlug(slug);

    if (!effectiveSlug) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setError("This shared design is unavailable or sharing is turned off.");
          setLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    getSharedDesign(effectiveSlug, () => {
      if (!cancelled) setRetrying(true);
    })
      .then((rec) => {
        if (cancelled) return;
        if (!rec) {
          setError("This shared design is unavailable or sharing is turned off.");
          setDesign(null);
        } else {
          setError(null);
          setDesign(rec);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load shared design."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRetrying(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-zinc-200 border-t-[#14532d] animate-spin" />
        <p className="text-sm font-medium text-zinc-700">
          {retrying
            ? "Taking a moment to wake up, please wait..."
            : "Loading shared house plan..."}
        </p>
      </div>
    );
  }

  if (error || !design) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6 max-w-sm space-y-3">
          <h1 className="text-base font-semibold text-zinc-900">
            Shared Plan Unavailable
          </h1>
          <p className="text-xs text-zinc-600">{error}</p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                setReloadKey((k) => k + 1);
              }}
              className="rounded-xl bg-[#14532d] text-white px-4 py-2 text-xs font-medium hover:bg-[#166534] cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/"
              className="rounded-xl border border-zinc-300 bg-white text-zinc-700 px-4 py-2 text-xs font-medium hover:bg-zinc-50"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <EditorClient initialDesign={design} readOnly />;
}
