"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createDesign,
  deleteDesign,
  listUserDesigns,
  updateDesign,
} from "@/lib/firebase/designs";
import { DesignData, DesignRecord, Language } from "@/lib/types";
import {
  DEFAULT_STRUCTURE_DETAILS,
  getFloorLabel,
  UI_TEXT,
} from "@/lib/constants";
import { Header } from "./Header";
import { DesignThumbnail } from "./DesignThumbnail";
import { NewDesignModal, NewDesignPayload } from "./NewDesignModal";

function buildInitialData(
  floorsCount: number,
  futureFoundation: boolean
): DesignData {
  const floors = Array.from({ length: floorsCount }, (_, i) => ({
    floorIndex: i,
    name: getFloorLabel(i, "en"),
    rooms: [],
    stairs: [],
    furniture: [],
    openings: [],
  }));
  return {
    floors,
    notes: futureFoundation
      ? "Foundation planned for extra future floors."
      : "",
    details: { ...DEFAULT_STRUCTURE_DETAILS },
  };
}

export function DashboardClient({
  userId,
  userEmail,
}: {
  userId: string;
  userEmail?: string | null;
}) {
  const router = useRouter();
  const [lang, setLang] = useState<Language>("en");
  const t = UI_TEXT[lang];

  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchDesigns = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setWakingUp(false);
    try {
      const res = await listUserDesigns(userId, () => setWakingUp(true));
      setDesigns(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setErrorMsg(
        msg.toLowerCase().includes("permission")
          ? "Firestore permission denied. Please publish firestore.rules in Firebase Console."
          : "Taking a moment to wake up, please wait..."
      );
    } finally {
      setLoading(false);
      setWakingUp(false);
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    listUserDesigns(userId, () => {
      if (!cancelled) setWakingUp(true);
    })
      .then((res) => {
        if (!cancelled) setDesigns(res);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "";
        setErrorMsg(
          msg.toLowerCase().includes("permission")
            ? "Firestore permission denied. Please publish firestore.rules in Firebase Console."
            : "Taking a moment to wake up, please wait..."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setWakingUp(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleCreate(payload: NewDesignPayload) {
    setCreating(true);
    setErrorMsg(null);
    try {
      const data = buildInitialData(payload.floors, payload.futureFoundation);
      const created = await createDesign(
        {
          userId,
          name: payload.name,
          plotLength: payload.plotLength,
          plotWidth: payload.plotWidth,
          unit: payload.unit,
          floors: payload.floors,
          floorHeight: payload.floorHeight,
          wallThickness: payload.wallThickness,
          futureFoundation: payload.futureFoundation,
          data,
        },
        () => setWakingUp(true)
      );
      setShowNewModal(false);
      router.push(`/editor/${created.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setErrorMsg(
        msg.toLowerCase().includes("permission")
          ? "Firestore permission denied. Publish firestore.rules in Firebase Console first."
          : "Taking a moment to wake up, please wait... Please try again."
      );
    } finally {
      setCreating(false);
      setWakingUp(false);
    }
  }

  async function handleRename(id: string) {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      await updateDesign(id, { name: trimmed });
      setDesigns((prev) =>
        prev.map((d) => (d.id === id ? { ...d, name: trimmed } : d))
      );
      setRenamingId(null);
    } catch {
      setErrorMsg("Could not rename design. Please try again.");
    }
  }

  async function handleDuplicate(design: DesignRecord) {
    try {
      const copy = await createDesign({
        userId,
        name: `${design.name} (Copy)`,
        plotLength: design.plotLength,
        plotWidth: design.plotWidth,
        unit: design.unit,
        floors: design.data?.floors?.length || design.floors,
        floorHeight: design.floorHeight,
        wallThickness: design.wallThickness,
        futureFoundation: design.futureFoundation,
        data: design.data,
      });
      setDesigns((prev) => [copy, ...prev]);
    } catch {
      setErrorMsg("Could not duplicate design. Please try again.");
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteDesign(id);
      setDesigns((prev) => prev.filter((d) => d.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setErrorMsg("Could not delete design. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header
        userEmail={userEmail}
        rightContent={
          <button
            type="button"
            onClick={() => setLang((l) => (l === "en" ? "bn" : "en"))}
            className="min-h-9 rounded-xl border border-zinc-300 hover:bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 cursor-pointer"
          >
            {lang === "en" ? "বাংলা" : "EN"}
          </button>
        }
      />

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 tracking-tight">
              {t.myDesigns}
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Ghor Planner V2 • Realistic 3D • ঘর প্ল্যানার
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="min-h-11 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer self-start sm:self-auto"
          >
            {t.newDesign}
          </button>
        </div>

        {wakingUp && (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
            Taking a moment to wake up, please wait...
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => void fetchDesigns()}
              className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-50 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-64 rounded-2xl border border-zinc-200 bg-zinc-50 animate-pulse"
              />
            ))}
          </div>
        ) : designs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/40 p-10 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl border border-zinc-300 bg-white flex items-center justify-center text-zinc-700">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                className="w-6 h-6"
              >
                <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
                <path d="M9 21v-6h6v6" />
              </svg>
            </div>
            <p className="text-sm text-zinc-600">{t.emptyDesigns}</p>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="min-h-11 rounded-xl bg-[#14532d] hover:bg-[#166534] text-white font-medium text-sm px-5 py-2.5 transition-colors cursor-pointer"
            >
              {t.newDesign}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {designs.map((design) => {
              const areaSqFt = Math.round(
                Number(design.plotWidth) * Number(design.plotLength)
              );
              const editedDate = new Date(design.updatedAt).toLocaleDateString(
                undefined,
                { month: "short", day: "numeric", year: "numeric" }
              );

              return (
                <div
                  key={design.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs hover:border-zinc-400 transition-all flex flex-col gap-3"
                >
                  <Link href={`/editor/${design.id}`} className="block">
                    <DesignThumbnail design={design} />
                  </Link>

                  <div className="space-y-1 flex-1">
                    {renamingId === design.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRename(design.id);
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 min-w-0 rounded-lg border border-zinc-900 px-2.5 py-1 text-sm"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-zinc-900 text-white px-2.5 py-1 text-xs cursor-pointer"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <Link
                        href={`/editor/${design.id}`}
                        className="font-semibold text-zinc-900 hover:underline block truncate"
                      >
                        {design.name}
                      </Link>
                    )}

                    <div className="text-xs text-zinc-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        {t.floors}:{" "}
                        {design.data?.floors?.length || design.floors}
                      </span>
                      <span>
                        {t.plot}: {design.plotWidth}&apos; × {design.plotLength}
                        &apos; ({areaSqFt} sq ft)
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {t.edited}: {editedDate}
                    </div>
                  </div>

                  {confirmDeleteId === design.id ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-red-800">
                        {t.confirmDelete}
                      </span>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(design.id)}
                          className="rounded-lg bg-red-700 text-white px-2.5 py-1 text-xs cursor-pointer"
                        >
                          {t.delete}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 pt-1 border-t border-zinc-100">
                      <Link
                        href={`/editor/${design.id}`}
                        className="flex-1 min-h-9 inline-flex items-center justify-center rounded-xl bg-[#14532d] hover:bg-[#166534] text-white text-xs font-medium px-3 transition-colors"
                      >
                        {t.openEditor}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(design.id);
                          setRenameValue(design.name);
                        }}
                        className="min-h-9 rounded-xl border border-zinc-200 hover:bg-zinc-50 px-2.5 text-xs text-zinc-700 cursor-pointer"
                      >
                        {t.rename}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(design)}
                        className="min-h-9 rounded-xl border border-zinc-200 hover:bg-zinc-50 px-2.5 text-xs text-zinc-700 cursor-pointer"
                      >
                        {t.duplicate}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(design.id)}
                        className="min-h-9 rounded-xl border border-zinc-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 px-2.5 text-xs text-zinc-600 cursor-pointer"
                      >
                        {t.delete}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <NewDesignModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        onCreate={handleCreate}
        creating={creating}
      />
    </div>
  );
}
