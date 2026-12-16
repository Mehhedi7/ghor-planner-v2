"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Layers,
  Maximize2,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  Share2,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { ThemeControls } from "@/components/ThemeControls";
import { usePlannerStore } from "@/store/usePlannerStore";
import { updateDesign } from "@/lib/firebase/designs";
import { exportJsonDesign, exportPdfPlans, exportPng3D } from "@/lib/exportUtils";
import { getFloorLabel, UI_TEXT } from "@/lib/constants";
import { CutawayAxis } from "@/store/usePlannerStore";
import { DesignRecord, QualityTier, TimeOfDay } from "@/lib/types";
import { PlanCanvas2D } from "./PlanCanvas2D";
import { Realistic3D } from "./Realistic3D";
import { PathTracerModal } from "./PathTracerModal";
import { LeftPanel } from "./LeftPanel";
import { RightPanel } from "./RightPanel";

export function EditorClient({
  initialDesign,
  readOnly = false,
}: {
  initialDesign: DesignRecord;
  readOnly?: boolean;
}) {
  const {
    design,
    data,
    activeFloorIndex,
    selectedItems,
    viewMode,
    render2DMode,
    render3DMode,
    showRoof3D,
    showAllFloors3D,
    explodedGapFt,
    gridSnapFt,
    lang,
    saveStatus,
    sizeWarning,
    timeOfDay,
    qualityTier,
    isMobileDevice,
    cutawayPct,
    cutawayAxis,
    uiLeftOpen,
    uiRightOpen,
    uiHidden,
    past,
    future,
    initDesign,
    setViewMode,
    setRender2DMode,
    setRender3DMode,
    setShowRoof3D,
    setActiveFloor,
    setShowAllFloors3D,
    setExplodedGapFt,
    setGridSnapFt,
    setLang,
    setUiLeftOpen,
    setUiRightOpen,
    setUiHidden,
    updateDesignMeta,
    setTimeOfDay,
    setQualityTier,
    setCutawayPct,
    setCutawayAxis,
    addFloor,
    removeFloor,
    updateFloorSize,
    undo,
    redo,
    rotateSelected,
    deleteSelected,
  } = usePlannerStore();

  const [mobileSheet, setMobileSheet] = useState<"left" | "right" | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showFloorManager, setShowFloorManager] = useState(false);
  const [showFloorSizeModal, setShowFloorSizeModal] = useState(false);
  const [showPathTracer, setShowPathTracer] = useState(false);
  const [canRenderPhoto, setCanRenderPhoto] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [retryingSave, setRetryingSave] = useState(false);
  const [navigatingBack, setNavigatingBack] = useState(false);
  const router = useRouter();

  // Floor size modal draft state
  const [draftWidth, setDraftWidth] = useState("");
  const [draftLength, setDraftLength] = useState("");
  const [draftOffsetX, setDraftOffsetX] = useState("0");
  const [draftOffsetY, setDraftOffsetY] = useState("0");

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    document.documentElement.dataset.quality = qualityTier;
  }, [qualityTier]);

  useEffect(() => {
    router.prefetch(readOnly ? "/" : "/dashboard");
    return () => {
      if (backTimerRef.current) clearTimeout(backTimerRef.current);
    };
  }, [router, readOnly]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  useEffect(() => {
    initDesign(initialDesign);
  }, [initialDesign, initDesign]);

  useEffect(() => {
    if (isMobileDevice || typeof document === "undefined") {
      return;
    }
    const id = requestAnimationFrame(() => {
      try {
        const testCanvas = document.createElement("canvas");
        const gl2 = testCanvas.getContext("webgl2");
        if (gl2) setCanRenderPhoto(true);
      } catch {
        setCanRenderPhoto(false);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [isMobileDevice]);

  const performSave = useCallback(async () => {
    const state = usePlannerStore.getState();
    if (!state.design || readOnly) return;

    state.setSaveStatus("saving");
    setRetryingSave(false);
    try {
      const res = await updateDesign(
        state.design.id,
        {
          data: state.data,
          floors: Math.max(1, Math.min(15, state.data.floors.length)),
        },
        () => setRetryingSave(true)
      );
      state.setSizeWarning(res.nearLimit);
      state.setSaveStatus("saved");
    } catch (err) {
      console.error("Auto-save failed:", err);
      state.setSaveStatus("error");
      showToast(
        err instanceof Error
          ? err.message
          : "Auto-save failed. Tap Retry Save to try again."
      );
    } finally {
      setRetryingSave(false);
    }
  }, [readOnly, showToast]);

  // Debounced auto-save (~1.5s after any modification sets saveStatus = "unsaved")
  useEffect(() => {
    if (readOnly || !design?.id || saveStatus !== "unsaved") return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void performSave();
    }, 1500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [data, saveStatus, design?.id, readOnly, performSave]);

  // Desktop keyboard shortcuts: Delete, Ctrl+Z, Ctrl+Y, R to rotate
  useEffect(() => {
    if (readOnly) return;

    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (usePlannerStore.getState().selectedItems.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
        if (usePlannerStore.getState().selectedItems.length > 0) {
          e.preventDefault();
          rotateSelected();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [readOnly, undo, redo, deleteSelected, rotateSelected]);

  const activeDesign = design ?? initialDesign;
  const t = UI_TEXT[lang];
  const activeFloor = data.floors[activeFloorIndex];
  const plotW = Number(activeDesign.plotWidth) || 30;
  const plotL = Number(activeDesign.plotLength) || 40;
  const floorW = activeFloor?.floorWidth ?? plotW;
  const floorL = activeFloor?.floorLength ?? plotL;

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/share/${activeDesign.id}`;
  }, [activeDesign.id]);

  function openFloorSizeDialog() {
    if (readOnly || !activeFloor) return;
    setDraftWidth(String(activeFloor.floorWidth ?? plotW));
    setDraftLength(String(activeFloor.floorLength ?? plotL));
    setDraftOffsetX(String(activeFloor.offsetX ?? 0));
    setDraftOffsetY(String(activeFloor.offsetY ?? 0));
    setShowFloorSizeModal(true);
  }

  function applyFloorSize(e: React.FormEvent) {
    e.preventDefault();
    const w = Math.max(8, Math.min(200, Number(draftWidth) || plotW));
    const l = Math.max(8, Math.min(200, Number(draftLength) || plotL));
    const ox = Number(draftOffsetX) || 0;
    const oy = Number(draftOffsetY) || 0;
    updateFloorSize(activeFloorIndex, {
      floorWidth: Math.round(w * 10) / 10,
      floorLength: Math.round(l * 10) / 10,
      offsetX: Math.round(ox * 10) / 10,
      offsetY: Math.round(oy * 10) / 10,
    });
    setShowFloorSizeModal(false);
  }

  function resetFloorSizeToPlot() {
    updateFloorSize(activeFloorIndex, {
      floorWidth: plotW,
      floorLength: plotL,
      offsetX: 0,
      offsetY: 0,
    });
    setShowFloorSizeModal(false);
  }

  async function toggleShareLink(nextEnabled: boolean) {
    if (readOnly) return;
    setShareBusy(true);
    try {
      const slug = activeDesign.id;
      await updateDesign(activeDesign.id, {
        shareEnabled: nextEnabled,
        shareSlug: nextEnabled ? slug : null,
      });
      updateDesignMeta({
        shareEnabled: nextEnabled,
        shareSlug: nextEnabled ? slug : null,
      });
    } catch {
      showToast(
        lang === "bn"
          ? "শেয়ার সেটিং আপডেট করা যায়নি"
          : "Could not update share setting"
      );
    } finally {
      setShareBusy(false);
    }
  }

  async function handleCopyShareLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast(shareUrl);
    }
  }

  function handleExportPng() {
    setShowExportMenu(false);
    if (viewMode !== "3d") {
      showToast(
        lang === "bn"
          ? "PNG এক্সপোর্ট করতে আগে 3D ভিউ চালু করুন"
          : "Switch to 3D View to capture PNG"
      );
      return;
    }
    const ok = exportPng3D("ghor-3d-canvas", `${activeDesign.name}-3d`);
    if (!ok) {
      showToast("3D canvas is still loading...");
    }
  }

  async function handleGoBack() {
    if (navigatingBack) return;
    setNavigatingBack(true);
    const target = readOnly ? "/" : "/dashboard";

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const st = usePlannerStore.getState();
    if (!readOnly && st.saveStatus === "unsaved" && st.design) {
      await Promise.race([
        performSave(),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);
    }

    const prevPath =
      typeof window !== "undefined" ? window.location.pathname : "";
    router.push(target);

    if (typeof window !== "undefined") {
      backTimerRef.current = setTimeout(() => {
        if (window.location.pathname === prevPath) {
          window.location.assign(target);
        }
      }, 350);
    }
  }

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {/* Full-Screen Background 2D / 3D Canvas */}
      <main className="absolute inset-0 w-full h-full">
        {viewMode === "2d" ? (
          <PlanCanvas2D readOnly={readOnly} />
        ) : (
          <Realistic3D canvasId="ghor-3d-canvas" />
        )}
      </main>

      {/* Clean Preview "Show UI" Pill when UI is hidden */}
      {uiHidden && (
        <button
          type="button"
          onClick={() => setUiHidden(false)}
          className="glass-strong fixed top-3 right-3 z-40 h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-[#14532d] dark:text-emerald-400" />
          <span>{lang === "bn" ? "UI দেখান" : "Show UI"}</span>
        </button>
      )}

      {/* Floating Glass Top Bar */}
      <header
        className={`glass-strong fixed top-2.5 inset-x-2.5 sm:top-3 sm:inset-x-3 h-[52px] rounded-2xl px-2.5 sm:px-3.5 flex items-center justify-between gap-2 z-30 transition-all duration-200 ${
          uiHidden ? "-translate-y-20 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleGoBack()}
            disabled={navigatingBack}
            className="glass-subtle inline-flex items-center justify-center w-9 h-9 rounded-xl hover:brightness-95 text-zinc-800 dark:text-zinc-100 shrink-0 cursor-pointer disabled:opacity-60"
            title={readOnly ? "Home" : "Back to My Designs"}
            aria-label={readOnly ? "Home" : "Back to My Designs"}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate max-w-[90px] sm:max-w-[190px]">
                {activeDesign.name}
              </h1>
              {readOnly ? (
                <span className="glass-subtle rounded-full px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
                  {lang === "bn" ? "শুধু দেখার" : "Read-only"}
                </span>
              ) : (
                <>
                  {saveStatus === "saved" && (
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-medium text-[#14532d] dark:text-emerald-300 shrink-0">
                      <Check className="w-3 h-3" />
                      {t.saved}
                    </span>
                  )}
                  {(saveStatus === "saving" || retryingSave) && (
                    <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300 shrink-0">
                      {retryingSave ? "Waking up..." : t.saving}
                    </span>
                  )}
                  {saveStatus === "unsaved" && (
                    <span className="hidden md:inline-flex items-center rounded-full glass-subtle px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-300 shrink-0">
                      Unsaved
                    </span>
                  )}
                  {saveStatus === "error" && (
                    <button
                      type="button"
                      onClick={() => void performSave()}
                      className="rounded-full bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[10px] font-medium text-red-700 dark:text-red-300 hover:bg-red-500/25 shrink-0 cursor-pointer"
                    >
                      Retry Save
                    </button>
                  )}
                </>
              )}
            </div>
            {sizeWarning && (
              <div className="text-[10px] text-amber-700 dark:text-amber-300 font-medium truncate">
                Approaching Firestore 1 MB document limit
              </div>
            )}
          </div>
        </div>

        {/* Center View Mode Switcher */}
        <div className="glass-subtle flex items-center rounded-xl p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("2d")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              viewMode === "2d"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            {t.plan2d}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("3d")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              viewMode === "3d"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
            }`}
          >
            {t.wireframe3d}
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!readOnly && (
            <div className="hidden lg:flex items-center gap-1">
              <button
                type="button"
                onClick={undo}
                disabled={past.length === 0}
                title={`${t.undo} (Ctrl+Z)`}
                className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center text-zinc-800 dark:text-zinc-100 hover:brightness-95 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={future.length === 0}
                title={`${t.redo} (Ctrl+Y)`}
                className="glass-subtle w-8 h-8 rounded-xl flex items-center justify-center text-zinc-800 dark:text-zinc-100 hover:brightness-95 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="hidden sm:block">
            <ThemeControls compact />
          </div>

          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "bn" : "en")}
            className="glass-subtle h-8 px-2 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
          >
            {lang === "en" ? "বাংলা" : "EN"}
          </button>

          <button
            type="button"
            onClick={() => setUiHidden(true)}
            title={lang === "bn" ? "UI লুকান" : "Hide UI panels"}
            aria-label="Hide UI"
            className="glass-subtle w-8 h-8 rounded-xl hidden sm:inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:brightness-95 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu((v) => !v)}
              className="glass-subtle h-8 px-2.5 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export</span>
            </button>
            {showExportMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowExportMenu(false)}
                />
                <div className="glass-strong animate-glass-in absolute right-0 mt-2 w-44 rounded-2xl p-1.5 z-40 space-y-1">
                  <button
                    type="button"
                    onClick={handleExportPng}
                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs hover:bg-black/5 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-100 cursor-pointer"
                  >
                    {t.exportPng}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportPdfPlans(activeDesign, data);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs hover:bg-black/5 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-100 cursor-pointer"
                  >
                    {t.exportPdf}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportJsonDesign(activeDesign, data);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs hover:bg-black/5 dark:hover:bg-white/10 text-zinc-800 dark:text-zinc-100 cursor-pointer"
                  >
                    {t.exportJson}
                  </button>
                </div>
              </>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className={`h-8 px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
                activeDesign.shareEnabled
                  ? "glass-subtle border border-emerald-500/40 text-[#14532d] dark:text-emerald-300"
                  : "btn-accent-gradient"
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.share}</span>
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Floating Left Library Panel (Desktop) */}
      {!readOnly && !uiHidden && !uiLeftOpen && (
        <button
          type="button"
          onClick={() => setUiLeftOpen(true)}
          className="glass-strong hidden lg:inline-flex items-center gap-1.5 fixed left-3 top-[74px] z-20 h-9 px-3 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
          title="Expand Tools & Room Library"
        >
          <PanelLeft className="w-3.5 h-3.5 text-[#14532d] dark:text-emerald-400" />
          <span>{t.rooms}</span>
        </button>
      )}
      {!readOnly && (
        <aside
          className={`glass-strong hidden lg:flex flex-col fixed left-3 top-[74px] bottom-[74px] w-[264px] rounded-2xl z-20 overflow-hidden transition-all duration-200 ease-out ${
            !uiHidden && uiLeftOpen
              ? "translate-x-0 opacity-100"
              : "-translate-x-[290px] opacity-0 pointer-events-none"
          }`}
        >
          <div className="px-3 pt-2.5 pb-1 flex items-center justify-between shrink-0 border-b border-black/5 dark:border-white/10">
            <span className="text-[11px] font-semibold tracking-wide uppercase text-zinc-500 dark:text-zinc-400">
              Library
            </span>
            <button
              type="button"
              onClick={() => setUiLeftOpen(false)}
              className="w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center text-zinc-600 dark:text-zinc-300 cursor-pointer"
              title="Collapse library panel"
              aria-label="Collapse library panel"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <LeftPanel />
          </div>
        </aside>
      )}

      {/* Collapsible Floating Right Properties Panel (Desktop) */}
      {!uiHidden && !uiRightOpen && (
        <button
          type="button"
          onClick={() => setUiRightOpen(true)}
          className="glass-strong hidden lg:inline-flex items-center gap-1.5 fixed right-3 top-[74px] z-20 h-9 px-3 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
          title="Expand Properties & Summary"
        >
          <PanelRight className="w-3.5 h-3.5 text-[#14532d] dark:text-emerald-400" />
          <span>{t.properties}</span>
        </button>
      )}
      <aside
        className={`glass-strong hidden lg:flex flex-col fixed right-3 top-[74px] bottom-[74px] w-[304px] rounded-2xl z-20 overflow-hidden transition-all duration-200 ease-out ${
          !uiHidden && uiRightOpen
            ? "translate-x-0 opacity-100"
            : "translate-x-[330px] opacity-0 pointer-events-none"
        }`}
      >
        <div className="px-3 pt-2.5 pb-1 flex items-center justify-between shrink-0 border-b border-black/5 dark:border-white/10">
          <button
            type="button"
            onClick={() => setUiRightOpen(false)}
            className="w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center text-zinc-600 dark:text-zinc-300 cursor-pointer"
            title="Collapse properties panel"
            aria-label="Collapse properties panel"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-semibold tracking-wide uppercase text-zinc-500 dark:text-zinc-400">
            Inspector
          </span>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <RightPanel />
        </div>
      </aside>

      {/* Toast feedback */}
      {toastMsg && (
        <div className="glass-strong animate-glass-in fixed top-[74px] left-1/2 -translate-x-1/2 z-40 rounded-2xl px-4 py-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
          {toastMsg}
        </div>
      )}

      {/* Mobile Floating Action Controls (hidden while bottom sheet or Hide UI is active) */}
      {!uiHidden && !mobileSheet && (
        <div className="lg:hidden fixed bottom-[66px] left-2.5 z-20 flex items-center gap-1.5">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setMobileSheet("left")}
              className="btn-accent-gradient min-h-[44px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileSheet("right")}
            className="glass-strong min-h-[44px] px-3 rounded-xl text-zinc-900 dark:text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{readOnly ? t.summary : t.properties}</span>
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={undo}
              disabled={past.length === 0}
              className="glass-strong min-h-[44px] w-11 rounded-xl text-zinc-800 dark:text-zinc-100 inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              aria-label="Undo"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}
          {!readOnly && selectedItems.length > 0 && (
            <button
              type="button"
              onClick={deleteSelected}
              className="relative min-h-[44px] w-11 rounded-xl border border-red-300/70 bg-red-50/95 dark:bg-red-950/90 text-red-700 dark:text-red-300 shadow-md inline-flex items-center justify-center cursor-pointer"
              aria-label="Delete selected"
            >
              <Trash2 className="w-4 h-4" />
              {selectedItems.length > 1 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {selectedItems.length}
                </span>
              )}
            </button>
          )}
        </div>
      )}

      {/* Floating Bottom Center Glass Dock (Floors + Mode / Quality / Time / Cutaway) */}
      <div
        className={`glass-strong fixed bottom-2.5 sm:bottom-3 inset-x-2.5 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:max-w-[calc(100vw-24px)] rounded-2xl px-2.5 py-1.5 flex items-center gap-2 overflow-x-auto z-20 transition-all duration-200 ${
          uiHidden || mobileSheet
            ? "translate-y-24 opacity-0 pointer-events-none"
            : "translate-y-0 opacity-100"
        }`}
      >
        {/* Floor tabs */}
        <div className="flex items-center gap-1 shrink-0">
          {data.floors.map((fl, idx) => {
            const active = idx === activeFloorIndex;
            return (
              <div
                key={fl.floorIndex}
                className={`inline-flex items-center rounded-xl text-xs transition ${
                  active
                    ? "btn-accent-gradient"
                    : "glass-subtle text-zinc-800 dark:text-zinc-200 hover:brightness-95"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFloor(idx)}
                  className="px-2.5 py-1.5 font-medium whitespace-nowrap cursor-pointer"
                >
                  {getFloorLabel(idx, lang)}
                </button>
                {!readOnly && idx > 0 && data.floors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeFloor(idx)}
                    title={`Remove ${getFloorLabel(idx, lang)}`}
                    className={`pr-1.5 pl-0.5 py-1 hover:opacity-75 cursor-pointer ${
                      active ? "text-emerald-100" : "text-zinc-400"
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setShowFloorManager(true)}
                className="glass-subtle inline-flex items-center gap-1 rounded-xl border border-dashed px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>+ Floor</span>
              </button>

              <button
                type="button"
                onClick={openFloorSizeDialog}
                title="Adjust active floor size & offset"
                className="glass-subtle inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-mono text-zinc-800 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 text-zinc-500 dark:text-zinc-400" />
                <span>
                  {floorW}&apos;×{floorL}&apos;
                </span>
              </button>
            </>
          )}
        </div>

        <div className="h-4 w-px bg-black/15 dark:bg-white/15 shrink-0" />

        {/* 2D Controls */}
        {viewMode === "2d" && (
          <div className="flex items-center gap-2 shrink-0">
            <div className="glass-subtle flex items-center rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setRender2DMode("colored")}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  render2DMode === "colored"
                    ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900"
                    : "text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {lang === "bn" ? "রঙিন" : "Colored"}
              </button>
              <button
                type="button"
                onClick={() => setRender2DMode("line")}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  render2DMode === "line"
                    ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900"
                    : "text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {lang === "bn" ? "শুধু লাইন" : "Line only"}
              </button>
            </div>

            {!readOnly && (
              <div className="glass-subtle flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px]">
                <span className="text-zinc-600 dark:text-zinc-400">{t.snapGrid}:</span>
                <button
                  type="button"
                  onClick={() => setGridSnapFt(0.5)}
                  className={`px-1.5 py-0.5 rounded-lg cursor-pointer font-mono ${
                    gridSnapFt === 0.5
                      ? "btn-accent-gradient"
                      : "text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  6&quot;
                </button>
                <button
                  type="button"
                  onClick={() => setGridSnapFt(1)}
                  className={`px-1.5 py-0.5 rounded-lg cursor-pointer font-mono ${
                    gridSnapFt === 1
                      ? "btn-accent-gradient"
                      : "text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  1&apos;
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3D Controls */}
        {viewMode === "3d" && (
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="glass-subtle flex items-center rounded-xl p-0.5">
              {(["realistic", "wireframe", "both"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRender3DMode(m)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium capitalize cursor-pointer ${
                    render3DMode === m
                      ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900"
                      : "text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowRoof3D(!showRoof3D)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                showRoof3D
                  ? "btn-accent-gradient"
                  : "glass-subtle text-zinc-800 dark:text-zinc-200"
              }`}
            >
              {lang === "bn" ? "ছাদ" : "Roof"}
            </button>

            <button
              type="button"
              onClick={() => setShowAllFloors3D(!showAllFloors3D)}
              className="glass-subtle px-2.5 py-1 rounded-xl text-[11px] font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap cursor-pointer"
            >
              {showAllFloors3D ? t.showAllFloors : t.showOnlyThis}
            </button>

            {showAllFloors3D && data.floors.length > 1 && (
              <label className="glass-subtle flex items-center gap-1.5 rounded-xl px-2 py-1 text-[11px] text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                <span>{t.explodedView}</span>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={1}
                  value={explodedGapFt}
                  onChange={(e) => setExplodedGapFt(Number(e.target.value))}
                  className="w-16 accent-[#14532d]"
                />
              </label>
            )}

            <select
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
              aria-label="Time of day"
              className="glass-input rounded-xl px-2 py-1 text-[11px] font-medium cursor-pointer"
            >
              <option value="morning">Morning</option>
              <option value="noon">Noon</option>
              <option value="golden_hour">Golden Hour</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
            </select>

            <select
              value={qualityTier}
              onChange={(e) => setQualityTier(e.target.value as QualityTier)}
              aria-label="Render quality"
              className="glass-input rounded-xl px-2 py-1 text-[11px] font-medium cursor-pointer"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            <div className="glass-subtle flex items-center gap-1 rounded-xl px-2 py-1 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setCutawayAxis(
                    (cutawayAxis === "height" ? "front" : "height") as CutawayAxis
                  )
                }
                className="font-medium text-zinc-800 dark:text-zinc-100 hover:underline cursor-pointer whitespace-nowrap"
                title="Switch cutaway direction"
              >
                Cut ({cutawayAxis === "height" ? "Top" : "Front"}):
              </button>
              <input
                type="range"
                min={20}
                max={100}
                step={2}
                value={cutawayPct}
                onChange={(e) => setCutawayPct(Number(e.target.value))}
                className="w-16 accent-[#14532d]"
              />
              <span className="font-mono text-[10px] text-zinc-600 dark:text-zinc-300 w-7">
                {cutawayPct}%
              </span>
            </div>

            {canRenderPhoto && (
              <button
                type="button"
                onClick={() => setShowPathTracer(true)}
                className="btn-accent-gradient hidden md:inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer"
                title="Progressive GPU Path Traced photo render"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Render Photo</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheet && (
        <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end bg-black/40">
          <div
            className="flex-1"
            onClick={() => setMobileSheet(null)}
          />
          <div className="glass-strong animate-glass-in rounded-t-3xl max-h-[82vh] h-[72vh] flex flex-col overflow-hidden">
            <div className="pt-2 pb-1 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-zinc-400/60" />
            </div>
            <div className="px-4 py-2 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {mobileSheet === "left"
                  ? "Tools & Room Library"
                  : `${t.properties} / ${t.details} / ${t.summary}`}
              </span>
              <div className="flex items-center gap-2">
                <ThemeControls compact />
                <button
                  type="button"
                  onClick={() => setMobileSheet(null)}
                  className="glass-subtle w-9 h-9 rounded-xl inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  aria-label="Close panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              {mobileSheet === "left" ? (
                <LeftPanel onItemAdded={() => setMobileSheet(null)} />
              ) : (
                <RightPanel />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && !readOnly && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="glass-strong animate-glass-in w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {lang === "bn" ? "ডিজাইন শেয়ার করুন" : "Share Design"}
              </h2>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="glass-subtle w-8 h-8 rounded-xl inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="glass-subtle flex items-start gap-3 rounded-xl p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={activeDesign.shareEnabled}
                disabled={shareBusy}
                onChange={(e) => void toggleShareLink(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#14532d]"
              />
              <div>
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Enable public read-only link
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  Anyone with this link can view your 2D plan and 3D model,
                  without editing permissions.
                </p>
              </div>
            </label>

            {activeDesign.shareEnabled && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="glass-input flex-1 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="btn-accent-gradient rounded-xl px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedLink ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-xs text-[#14532d] dark:text-emerald-400 font-medium hover:underline"
                >
                  Open shared page in new tab →
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floor Manager Modal */}
      {showFloorManager && !readOnly && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="glass-strong animate-glass-in w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Manage Floors ({data.floors.length}/15)
              </h2>
              <button
                type="button"
                onClick={() => setShowFloorManager(false)}
                className="glass-subtle w-8 h-8 rounded-xl inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={data.floors.length >= 15}
                onClick={() => {
                  addFloor();
                  setShowFloorManager(false);
                }}
                className="btn-accent-gradient rounded-xl py-2.5 px-3 text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                + Add Blank Floor
              </button>
              <button
                type="button"
                disabled={data.floors.length >= 15}
                onClick={() => {
                  addFloor(activeFloorIndex);
                  setShowFloorManager(false);
                }}
                className="glass-subtle rounded-xl text-zinc-800 dark:text-zinc-100 py-2.5 px-3 text-xs font-medium hover:brightness-95 disabled:opacity-40 cursor-pointer"
              >
                + Copy Current Floor
              </button>
            </div>

            <div className="glass-subtle divide-y divide-black/5 dark:divide-white/10 rounded-xl max-h-60 overflow-y-auto">
              {data.floors.map((fl, idx) => (
                <div
                  key={fl.floorIndex}
                  className="px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {getFloorLabel(idx, lang)} ({fl.rooms.length} rooms)
                  </span>
                  {idx === 0 ? (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Base floor</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => removeFloor(idx)}
                      className="text-red-600 dark:text-red-400 hover:underline font-medium cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Floor Size Modal */}
      {showFloorSizeModal && !readOnly && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={applyFloorSize}
            className="glass-strong animate-glass-in w-full max-w-sm rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {getFloorLabel(activeFloorIndex, lang)} Size
              </h2>
              <button
                type="button"
                onClick={() => setShowFloorSizeModal(false)}
                className="glass-subtle w-8 h-8 rounded-xl inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              Full plot is {plotW}&apos; × {plotL}&apos;. Customize this floor for
              setbacks or cantilevered upper floors.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Width (ft)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={8}
                  max={200}
                  value={draftWidth}
                  onChange={(e) => setDraftWidth(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Length (ft)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={8}
                  max={200}
                  value={draftLength}
                  onChange={(e) => setDraftLength(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Offset X (ft)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-50}
                  max={100}
                  value={draftOffsetX}
                  onChange={(e) => setDraftOffsetX(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Offset Y (ft)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-50}
                  max={100}
                  value={draftOffsetY}
                  onChange={(e) => setDraftOffsetY(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={resetFloorSizeToPlot}
                className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer"
              >
                Reset to plot
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFloorSizeModal(false)}
                  className="glass-subtle rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="btn-accent-gradient rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Desktop-only Progressive GPU Path Tracer Modal */}
      {showPathTracer && (
        <PathTracerModal
          designName={activeDesign.name}
          onClose={() => setShowPathTracer(false)}
        />
      )}
    </div>
  );
}
