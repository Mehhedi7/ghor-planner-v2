"use client";

import { useState, useMemo } from "react";
import { PlotUnit } from "@/lib/types";
import {
  DECIMAL_SQFT,
  KATHA_SQFT,
  round2,
  sqFtToAllUnits,
} from "@/lib/units";

export interface NewDesignPayload {
  name: string;
  plotLength: number;
  plotWidth: number;
  unit: PlotUnit;
  floors: number;
  floorHeight: number;
  wallThickness: number;
  futureFoundation: boolean;
}

export function NewDesignModal({
  open,
  onClose,
  onCreate,
  creating,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: NewDesignPayload) => Promise<void>;
  creating: boolean;
}) {
  const [name, setName] = useState("My Dhaka Home");
  const [unit, setUnit] = useState<PlotUnit>("feet");
  const [lengthFt, setLengthFt] = useState(40);
  const [widthFt, setWidthFt] = useState(30);
  const [areaInput, setAreaInput] = useState(3);
  const [floors, setFloors] = useState(2);
  const [floorHeight, setFloorHeight] = useState(10);
  const [wallThickness, setWallThickness] = useState<5 | 10>(5);
  const [futureFoundation, setFutureFoundation] = useState(false);

  const computed = useMemo(() => {
    if (unit === "feet") {
      const l = Math.max(10, lengthFt || 10);
      const w = Math.max(10, widthFt || 10);
      return {
        lengthFt: round2(l),
        widthFt: round2(w),
        ...sqFtToAllUnits(l * w),
      };
    }

    let sqft = Math.max(100, areaInput || 100);
    if (unit === "katha") sqft = Math.max(0.25, areaInput || 1) * KATHA_SQFT;
    if (unit === "decimal") sqft = Math.max(0.5, areaInput || 1) * DECIMAL_SQFT;

    const w = Math.max(10, widthFt || 30);
    const l = round2(sqft / w);
    return {
      lengthFt: l,
      widthFt: round2(w),
      ...sqFtToAllUnits(sqft),
    };
  }, [unit, lengthFt, widthFt, areaInput]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onCreate({
      name: name.trim() || "Untitled Design",
      plotLength: computed.lengthFt,
      plotWidth: computed.widthFt,
      unit,
      floors,
      floorHeight: Math.max(8, Math.min(20, floorHeight || 10)),
      wallThickness,
      futureFoundation,
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="glass-strong animate-glass-in w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto">
        <div className="glass-subtle sticky top-0 z-10 border-b border-black/10 dark:border-white/10 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
              New House Design (V2)
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-300">নতুন বাড়ির ডিজাইন সেটআপ</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glass-subtle w-9 h-9 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Design Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Uttara 3-Katha Duplex"
              className="glass-input w-full min-h-11 rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Plot Size Unit
            </label>
            <div className="glass-subtle grid grid-cols-4 gap-1.5 rounded-xl p-1">
              {(
                [
                  { id: "feet", label: "Feet" },
                  { id: "katha", label: "Katha" },
                  { id: "decimal", label: "Decimal" },
                  { id: "sqft", label: "Sq Ft" },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setUnit(u.id);
                    if (u.id === "katha")
                      setAreaInput(round2((lengthFt * widthFt) / KATHA_SQFT));
                    if (u.id === "decimal")
                      setAreaInput(round2((lengthFt * widthFt) / DECIMAL_SQFT));
                    if (u.id === "sqft")
                      setAreaInput(round2(lengthFt * widthFt));
                  }}
                  className={`py-2 text-xs sm:text-sm font-medium rounded-lg transition-all cursor-pointer ${
                    unit === u.id
                      ? "btn-accent-gradient"
                      : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>

            {unit === "feet" ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Width (ft) — প্রস্থ
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    step={0.5}
                    value={widthFt}
                    onChange={(e) => setWidthFt(Number(e.target.value))}
                    className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Length (ft) — দৈর্ঘ্য
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    step={0.5}
                    value={lengthFt}
                    onChange={(e) => setLengthFt(Number(e.target.value))}
                    className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Total Area ({unit})
                  </label>
                  <input
                    type="number"
                    min={0.25}
                    step={0.1}
                    value={areaInput}
                    onChange={(e) => setAreaInput(Number(e.target.value))}
                    className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-300 mb-1">
                    Plot Width (ft)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    step={0.5}
                    value={widthFt}
                    onChange={(e) => setWidthFt(Number(e.target.value))}
                    className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="glass-subtle rounded-xl px-3.5 py-2.5 text-xs text-zinc-800 dark:text-zinc-200 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong>
                  {computed.widthFt}&apos; × {computed.lengthFt}&apos;
                </strong>
              </span>
              <span>{computed.sqft.toLocaleString()} sq ft</span>
              <span>{computed.katha} Katha</span>
              <span>{computed.decimal} Decimal</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Floors (1–12)
              </label>
              <select
                value={floors}
                onChange={(e) => setFloors(Number(e.target.value))}
                className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "Floor (Ground)" : `Floors (G+${n - 1})`}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Floor Height (ft)
              </label>
              <input
                type="number"
                min={8}
                max={20}
                step={0.5}
                value={floorHeight}
                onChange={(e) => setFloorHeight(Number(e.target.value))}
                className="glass-input w-full min-h-11 rounded-xl px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Wall Thickness
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([5, 10] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setWallThickness(t)}
                  className={`min-h-11 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    wallThickness === t
                      ? "btn-accent-gradient"
                      : "glass-subtle text-zinc-800 dark:text-zinc-200 hover:brightness-95"
                  }`}
                >
                  {t} inch ({t === 5 ? "Standard" : "Outer/Load"})
                </button>
              ))}
            </div>
          </div>

          <label className="glass-subtle flex items-start gap-3 rounded-xl p-3.5 cursor-pointer hover:brightness-95">
            <input
              type="checkbox"
              checked={futureFoundation}
              onChange={(e) => setFutureFoundation(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#14532d]"
            />
            <div className="text-xs sm:text-sm">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                Build foundation for extra future floors
              </div>
              <div className="text-zinc-600 dark:text-zinc-300 text-xs">
                Adds exposed steel extension rods on top columns + ghost outline.
              </div>
            </div>
          </label>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="glass-subtle flex-1 min-h-11 rounded-xl hover:brightness-95 text-sm font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="btn-accent-gradient flex-1 min-h-11 rounded-xl disabled:opacity-60 text-sm font-medium cursor-pointer"
            >
              {creating ? "Creating..." : "Create Design"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
