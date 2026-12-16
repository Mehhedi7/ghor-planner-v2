"use client";

import { useState } from "react";
import { usePlannerStore } from "@/store/usePlannerStore";
import { computeFloorAreaSqFt, computeStairMetrics } from "@/lib/geometry";
import { feetInchesToFeet, formatFeetInches, round2 } from "@/lib/units";
import {
  DEFAULT_STRUCTURE_DETAILS,
  EXTERIOR_PAINTS,
  getFloorLabel,
  ROOM_LIBRARY,
  ROOM_STYLES,
  UI_TEXT,
} from "@/lib/constants";
import {
  CardinalDirection,
  ExteriorPaintId,
  StairType,
  VerandaRailingStyle,
  WindowGrillPattern,
} from "@/lib/types";

function FeetInchInputs({
  label,
  valueFt,
  onChange,
  minFeet = 0.5,
}: {
  label: string;
  valueFt: number;
  onChange: (nextFt: number) => void;
  minFeet?: number;
}) {
  const totalIn = Math.round(valueFt * 12);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  const minFtInput = minFeet === 0 ? 0 : 1;

  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">{label}</label>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="glass-input flex items-center rounded-lg px-2">
          <input
            type="number"
            min={minFtInput}
            max={200}
            value={ft}
            onChange={(e) =>
              onChange(
                feetInchesToFeet(
                  Math.max(minFtInput, Number(e.target.value) || 0),
                  inch,
                  minFeet
                )
              )
            }
            className="w-full bg-transparent py-1.5 text-xs focus:outline-none text-zinc-900 dark:text-zinc-100"
          />
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400">ft</span>
        </div>
        <div className="glass-input flex items-center rounded-lg px-2">
          <input
            type="number"
            min={0}
            max={11}
            value={inch}
            onChange={(e) =>
              onChange(
                feetInchesToFeet(
                  ft,
                  Math.max(0, Math.min(11, Number(e.target.value) || 0)),
                  minFeet
                )
              )
            }
            className="w-full bg-transparent py-1.5 text-xs focus:outline-none text-zinc-900 dark:text-zinc-100"
          />
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400">in</span>
        </div>
      </div>
    </div>
  );
}

export function RightPanel() {
  const {
    design,
    data,
    activeFloorIndex,
    selected,
    selectedItems,
    gridSnapFt,
    lang,
    removeFloor,
    updateFloorSize,
    populateRoomPreset,
    updateRoom,
    updateStair,
    updateFurniture,
    updateOpening,
    updateDetails,
    setSelected,
    nudgeSelectedItems,
    rotateSelected,
    deleteSelected,
  } = usePlannerStore();

  const [tab, setTab] = useState<"props" | "details" | "summary">("props");
  if (!design) return null;

  const t = UI_TEXT[lang];
  const floor = data.floors[activeFloorIndex];
  const details = { ...DEFAULT_STRUCTURE_DETAILS, ...(data.details || {}) };
  const plotArea = round2(Number(design.plotWidth) * Number(design.plotLength));
  const activeBuiltArea = floor ? round2(computeFloorAreaSqFt(floor)) : 0;
  const totalBuiltArea = round2(
    data.floors.reduce((sum, f) => sum + computeFloorAreaSqFt(f), 0)
  );
  const groundArea = data.floors[0] ? computeFloorAreaSqFt(data.floors[0]) : 0;
  const groundCoverage =
    plotArea > 0 ? Math.min(100, round2((groundArea / plotArea) * 100)) : 0;

  const multiCount = selectedItems.length;
  const isSingle = multiCount === 1;
  const selectedRoom =
    isSingle && selected?.kind === "room"
      ? floor?.rooms.find((r) => r.id === selected.id)
      : null;
  const selectedStair =
    isSingle && selected?.kind === "stair"
      ? floor?.stairs.find((s) => s.id === selected.id)
      : null;
  const selectedFurniture =
    isSingle && selected?.kind === "furniture"
      ? floor?.furniture.find((f) => f.id === selected.id)
      : null;
  const selectedOpening =
    isSingle && selected?.kind === "opening"
      ? floor?.openings.find((o) => o.id === selected.id)
      : null;

  const groupCounts = {
    rooms: selectedItems.filter((x) => x.kind === "room").length,
    furniture: selectedItems.filter((x) => x.kind === "furniture").length,
    stairs: selectedItems.filter((x) => x.kind === "stair").length,
    openings: selectedItems.filter((x) => x.kind === "opening").length,
  };

  return (
    <div className="flex flex-col h-full bg-transparent text-zinc-900 dark:text-zinc-100">
      <div className="px-2.5 pt-2.5 shrink-0">
        <div className="glass-subtle grid grid-cols-3 p-1 gap-1 rounded-xl">
          <button
            type="button"
            onClick={() => setTab("props")}
            className={`py-2 text-[11px] font-medium rounded-lg cursor-pointer truncate transition ${
              tab === "props"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            {t.properties}
          </button>
          <button
            type="button"
            onClick={() => setTab("details")}
            className={`py-2 text-[11px] font-medium rounded-lg cursor-pointer truncate transition ${
              tab === "details"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            {t.details}
          </button>
          <button
            type="button"
            onClick={() => setTab("summary")}
            className={`py-2 text-[11px] font-medium rounded-lg cursor-pointer truncate transition ${
              tab === "summary"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
            }`}
          >
            {t.summary}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === "props" && (
          <>
            {multiCount === 0 && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {t.selectHint}
                </p>

                {floor && (
                  <div className="glass-subtle rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {getFloorLabel(activeFloorIndex, lang)} Size
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateFloorSize(activeFloorIndex, {
                            floorWidth: Number(design.plotWidth),
                            floorLength: Number(design.plotLength),
                            offsetX: 0,
                            offsetY: 0,
                          })
                        }
                        className="text-[11px] font-medium text-[#14532d] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Match Plot
                      </button>
                    </div>
                    <FeetInchInputs
                      label="Floor Width (X)"
                      valueFt={floor.floorWidth ?? Number(design.plotWidth)}
                      onChange={(w) =>
                        updateFloorSize(activeFloorIndex, { floorWidth: w })
                      }
                    />
                    <FeetInchInputs
                      label="Floor Length (Y)"
                      valueFt={floor.floorLength ?? Number(design.plotLength)}
                      onChange={(l) =>
                        updateFloorSize(activeFloorIndex, { floorLength: l })
                      }
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[10px] text-zinc-600 dark:text-zinc-400 mb-0.5">
                          Offset X (ft)
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          value={floor.offsetX ?? 0}
                          onChange={(e) =>
                            updateFloorSize(activeFloorIndex, {
                              offsetX: Number(e.target.value) || 0,
                            })
                          }
                          className="glass-input w-full rounded-lg px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-zinc-600 dark:text-zinc-400 mb-0.5">
                          Offset Y (ft)
                        </label>
                        <input
                          type="number"
                          step={0.5}
                          value={floor.offsetY ?? 0}
                          onChange={(e) =>
                            updateFloorSize(activeFloorIndex, {
                              offsetY: Number(e.target.value) || 0,
                            })
                          }
                          className="glass-input w-full rounded-lg px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                    {activeFloorIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => removeFloor(activeFloorIndex)}
                        className="w-full min-h-8 rounded-lg border border-red-300/70 bg-red-50/80 dark:bg-red-950/60 dark:border-red-800/60 hover:bg-red-100/80 text-[11px] font-medium text-red-700 dark:text-red-300 cursor-pointer"
                      >
                        {lang === "bn"
                          ? `${getFloorLabel(activeFloorIndex, lang)} মুছুন`
                          : `Remove ${getFloorLabel(activeFloorIndex, lang)}`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedRoom && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={selectedRoom.name}
                    onChange={(e) =>
                      updateRoom(selectedRoom.id, { name: e.target.value })
                    }
                    className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <FeetInchInputs
                  label="Width (X)"
                  valueFt={selectedRoom.width}
                  onChange={(w) => updateRoom(selectedRoom.id, { width: w }, true)}
                />
                <FeetInchInputs
                  label="Length (Y)"
                  valueFt={selectedRoom.length}
                  onChange={(l) => updateRoom(selectedRoom.id, { length: l }, true)}
                />
                <div className="glass-subtle text-xs text-zinc-700 dark:text-zinc-200 rounded-lg p-2 font-mono">
                  Area: {round2(selectedRoom.width * selectedRoom.length)} sq ft •{" "}
                  {getFloorLabel(activeFloorIndex, lang)}
                </div>
                <button
                  type="button"
                  onClick={() => populateRoomPreset(selectedRoom.id)}
                  className="glass-subtle w-full min-h-9 rounded-xl border border-[#14532d]/40 hover:border-[#14532d] text-xs font-medium text-[#14532d] dark:text-emerald-300 cursor-pointer transition-colors"
                >
                  {lang === "bn"
                    ? "+ সাধারণ আসবাব ও দরজা যোগ করুন"
                    : "+ Add Common Objects"}
                </button>
              </div>
            )}

            {selectedStair && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    Stair Type
                  </label>
                  <select
                    value={selectedStair.type}
                    onChange={(e) =>
                      updateStair(
                        selectedStair.id,
                        { type: e.target.value as StairType },
                        true
                      )
                    }
                    className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="straight">Straight</option>
                    <option value="l_shape">L-Shape</option>
                    <option value="u_shape">U-Shape</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    Direction (UP)
                  </label>
                  <select
                    value={selectedStair.direction}
                    onChange={(e) =>
                      updateStair(
                        selectedStair.id,
                        { direction: e.target.value as CardinalDirection },
                        true
                      )
                    }
                    className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="north">North (Up • 0°)</option>
                    <option value="east">East (Right • 90°)</option>
                    <option value="south">South (Down • 180°)</option>
                    <option value="west">West (Left • 270°)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-700 dark:text-zinc-300 mb-1">
                      Riser (in)
                    </label>
                    <input
                      type="number"
                      step={0.25}
                      min={5}
                      max={8.5}
                      value={selectedStair.riserHeightIn}
                      onChange={(e) =>
                        updateStair(
                          selectedStair.id,
                          { riserHeightIn: Number(e.target.value) || 6.5 },
                          true
                        )
                      }
                      className="glass-input w-full rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-700 dark:text-zinc-300 mb-1">
                      Tread (in)
                    </label>
                    <input
                      type="number"
                      step={0.5}
                      min={8}
                      max={14}
                      value={selectedStair.treadDepthIn}
                      onChange={(e) =>
                        updateStair(
                          selectedStair.id,
                          { treadDepthIn: Number(e.target.value) || 10 },
                          true
                        )
                      }
                      className="glass-input w-full rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <FeetInchInputs
                  label="Flight Width"
                  valueFt={selectedStair.width}
                  onChange={(w) =>
                    updateStair(
                      selectedStair.id,
                      { width: Math.max(2.5, w) },
                      true
                    )
                  }
                />

                {(() => {
                  const m = computeStairMetrics(
                    selectedStair,
                    Number(design.floorHeight) || 10
                  );
                  return (
                    <div className="glass-subtle rounded-lg p-2.5 text-xs font-mono text-zinc-700 dark:text-zinc-200 space-y-0.5">
                      <div>Steps (Risers): {m.numRisers}</div>
                      <div>Treads: {m.numTreads}</div>
                      <div>Floor Height: {design.floorHeight}&apos;</div>
                    </div>
                  );
                })()}
              </div>
            )}

            {selectedFurniture && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    Label
                  </label>
                  <input
                    type="text"
                    value={selectedFurniture.label}
                    onChange={(e) =>
                      updateFurniture(selectedFurniture.id, {
                        label: e.target.value,
                      })
                    }
                    className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <FeetInchInputs
                  label="Width"
                  valueFt={selectedFurniture.width}
                  onChange={(w) =>
                    updateFurniture(selectedFurniture.id, { width: w }, true)
                  }
                />
                <FeetInchInputs
                  label="Length"
                  valueFt={selectedFurniture.length}
                  onChange={(l) =>
                    updateFurniture(selectedFurniture.id, { length: l }, true)
                  }
                />
              </div>
            )}

            {selectedOpening &&
              (() => {
                const opRoom = floor?.rooms.find(
                  (r) => r.id === selectedOpening.roomId
                );
                const wallLen = opRoom
                  ? selectedOpening.wall === "north" ||
                    selectedOpening.wall === "south"
                    ? opRoom.width
                    : opRoom.length
                  : 10;
                const maxOffset = Math.max(
                  0,
                  round2(wallLen - selectedOpening.widthFt)
                );

                return (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                        Room
                      </label>
                      <select
                        value={selectedOpening.roomId}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            { roomId: e.target.value, offsetFt: 0.5 },
                            true
                          )
                        }
                        className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        {floor?.rooms.map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            {rm.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                        Wall
                      </label>
                      <select
                        value={selectedOpening.wall}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            { wall: e.target.value as CardinalDirection },
                            true
                          )
                        }
                        className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <option value="north">North (Top)</option>
                        <option value="south">South (Bottom)</option>
                        <option value="west">West (Left)</option>
                        <option value="east">East (Right)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-700 dark:text-zinc-300">
                        <span className="font-medium">Position along wall</span>
                        <span className="font-mono">
                          {formatFeetInches(
                            Math.min(selectedOpening.offsetFt, maxOffset)
                          )}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.5, maxOffset)}
                        step={0.5}
                        value={Math.min(selectedOpening.offsetFt, maxOffset)}
                        onChange={(e) =>
                          updateOpening(selectedOpening.id, {
                            offsetFt: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#14532d]"
                      />
                    </div>

                    <FeetInchInputs
                      label="Offset along wall"
                      valueFt={Math.min(selectedOpening.offsetFt, maxOffset)}
                      minFeet={0}
                      onChange={(offsetFt) =>
                        updateOpening(
                          selectedOpening.id,
                          { offsetFt: Math.min(offsetFt, maxOffset) },
                          true
                        )
                      }
                    />

                    <FeetInchInputs
                      label="Opening Width"
                      valueFt={selectedOpening.widthFt}
                      onChange={(widthFt) =>
                        updateOpening(selectedOpening.id, { widthFt }, true)
                      }
                    />

                    {selectedOpening.type === "door" && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateOpening(
                              selectedOpening.id,
                              { swingOut: !selectedOpening.swingOut },
                              true
                            )
                          }
                          className="glass-subtle min-h-8 rounded-lg text-[11px] font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        >
                          Flip In/Out
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateOpening(
                              selectedOpening.id,
                              { hingeEnd: !selectedOpening.hingeEnd },
                              true
                            )
                          }
                          className="glass-subtle min-h-8 rounded-lg text-[11px] font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        >
                          Flip Hinge
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

            {multiCount > 1 && (
              <div className="space-y-3 text-xs">
                <div className="glass-subtle rounded-xl border border-emerald-400/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#14532d] dark:text-emerald-300">
                      {multiCount}{" "}
                      {lang === "bn" ? "টি আইটেম নির্বাচিত" : "Items Selected"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer"
                    >
                      {lang === "bn" ? "বাদ দিন" : "Clear"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                    {groupCounts.rooms > 0 && (
                      <span className="glass-subtle rounded-md px-1.5 py-0.5 text-zinc-800 dark:text-zinc-100 font-medium">
                        {groupCounts.rooms} Room{groupCounts.rooms > 1 ? "s" : ""}
                      </span>
                    )}
                    {groupCounts.furniture > 0 && (
                      <span className="glass-subtle rounded-md px-1.5 py-0.5 text-zinc-800 dark:text-zinc-100 font-medium">
                        {groupCounts.furniture} Object{groupCounts.furniture > 1 ? "s" : ""}
                      </span>
                    )}
                    {groupCounts.stairs > 0 && (
                      <span className="glass-subtle rounded-md px-1.5 py-0.5 text-zinc-800 dark:text-zinc-100 font-medium">
                        {groupCounts.stairs} Stair{groupCounts.stairs > 1 ? "s" : ""}
                      </span>
                    )}
                    {groupCounts.openings > 0 && (
                      <span className="glass-subtle rounded-md px-1.5 py-0.5 text-zinc-800 dark:text-zinc-100 font-medium">
                        {groupCounts.openings} Opening{groupCounts.openings > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 pt-1">
                    {lang === "bn"
                      ? "নির্বাচিত যেকোনো ঘর বা বস্তু টেনে একসাথে সরান।"
                      : "Drag any highlighted item on the 2D plan to move the whole group together."}
                  </p>
                </div>

                {(groupCounts.rooms > 0 ||
                  groupCounts.furniture > 0 ||
                  groupCounts.stairs > 0) && (
                  <div className="glass-subtle rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {lang === "bn" ? "একসাথে সরান" : "Move Group"}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                        step {gridSnapFt}ft
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 max-w-[165px] mx-auto">
                      <div />
                      <button
                        type="button"
                        onClick={() => nudgeSelectedItems(0, -gridSnapFt)}
                        className="glass-subtle h-8 rounded-lg text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        title="Move Up"
                      >
                        ↑
                      </button>
                      <div />
                      <button
                        type="button"
                        onClick={() => nudgeSelectedItems(-gridSnapFt, 0)}
                        className="glass-subtle h-8 rounded-lg text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        title="Move Left"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelectedItems(0, gridSnapFt)}
                        className="glass-subtle h-8 rounded-lg text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        title="Move Down"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelectedItems(gridSnapFt, 0)}
                        className="glass-subtle h-8 rounded-lg text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                        title="Move Right"
                      >
                        →
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={rotateSelected}
                    className="glass-subtle flex-1 min-h-9 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                  >
                    {lang === "bn" ? "সব ঘোরান" : "Rotate All"}
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="flex-1 min-h-9 rounded-xl border border-red-300/70 bg-red-50/85 dark:bg-red-950/65 dark:border-red-800/60 hover:bg-red-100/90 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer"
                  >
                    {lang === "bn" ? `মুছুন (${multiCount})` : `Delete All (${multiCount})`}
                  </button>
                </div>
              </div>
            )}

            {selected && isSingle && (
              <div className="flex gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={rotateSelected}
                  className="glass-subtle flex-1 min-h-9 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
                >
                  {selected.kind === "opening" ? "Next Wall" : t.rotate}
                </button>
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="flex-1 min-h-9 rounded-xl border border-red-300/70 bg-red-50/85 dark:bg-red-950/65 dark:border-red-800/60 hover:bg-red-100/90 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer"
                >
                  {t.deleteItem}
                </button>
              </div>
            )}
          </>
        )}

        {tab === "details" && (
          <div className="space-y-3 text-xs">
            <div className="glass-subtle rounded-xl p-3 space-y-2">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                Exterior Paint Color
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(EXTERIOR_PAINTS) as ExteriorPaintId[]).map((id) => {
                  const p = EXTERIOR_PAINTS[id];
                  const active = details.exteriorColor === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updateDetails({ exteriorColor: id })}
                      className={`glass-subtle rounded-lg p-1.5 text-center cursor-pointer transition-all ${
                        active
                          ? "border-[#14532d] ring-2 ring-[#14532d]/60"
                          : "hover:brightness-95"
                      }`}
                    >
                      <span
                        className="block w-full h-4 rounded-xs border border-zinc-300/80 mb-1"
                        style={{ backgroundColor: p.hex }}
                      />
                      <span className="block text-[10px] text-zinc-700 dark:text-zinc-200 truncate">
                        {lang === "bn" ? p.bn : p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="glass-subtle rounded-xl p-3 space-y-2">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                Grills &amp; Railings
              </div>
              <div>
                <label className="block text-[11px] text-zinc-700 dark:text-zinc-300 mb-1">
                  Window Grill Pattern
                </label>
                <select
                  value={details.windowGrillPattern}
                  onChange={(e) =>
                    updateDetails({
                      windowGrillPattern: e.target.value as WindowGrillPattern,
                    })
                  }
                  className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="grid">Square Grid (গ্রিড)</option>
                  <option value="vertical">Vertical Bars (লম্বা বার)</option>
                  <option value="diamond">Diamond / Thai (ডায়মন্ড)</option>
                  <option value="none">No Grill</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-700 dark:text-zinc-300 mb-1">
                  Veranda Railing Style
                </label>
                <select
                  value={details.verandaRailingStyle}
                  onChange={(e) =>
                    updateDetails({
                      verandaRailingStyle: e.target.value as VerandaRailingStyle,
                    })
                  }
                  className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="ms_pipe">MS Pipe + Handrail</option>
                  <option value="grille">Ornamental Grille</option>
                </select>
              </div>
            </div>

            <div className="glass-subtle rounded-xl p-3 space-y-2">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                Bangladeshi Structure Details
              </div>
              {(
                [
                  { key: "showColumns", label: "RCC Columns & Beams" },
                  { key: "showParapet", label: "3 ft Roof Parapet Wall" },
                  { key: "showRooftopExtras", label: "Water Tank, Headroom & Clothesline" },
                  { key: "showChajja", label: "Window/Door Sunshades (Chajja)" },
                  { key: "showBoundaryWall", label: "Boundary Wall, Gate & Driveway" },
                  { key: "showTrees", label: "Trees & Shrubs" },
                  { key: "showRoad", label: "Front Road & Walkway" },
                  { key: "showElectrical", label: "Ceiling Fans, Lights & Switches" },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 py-0.5 cursor-pointer"
                >
                  <span className="text-zinc-800 dark:text-zinc-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(details[item.key])}
                    onChange={(e) =>
                      updateDetails({ [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#14532d]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {tab === "summary" && (
          <div className="space-y-3 text-xs">
            <div className="glass-subtle rounded-xl p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">{t.plotArea}</span>
                <span className="font-mono font-medium">{plotArea} sq ft</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">{t.floorBuiltArea}</span>
                <span className="font-mono font-medium">
                  {activeBuiltArea} sq ft
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">{t.totalBuiltArea}</span>
                <span className="font-mono font-medium">
                  {totalBuiltArea} sq ft
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">{t.groundCoverage}</span>
                <span className="font-mono font-medium">{groundCoverage}%</span>
              </div>
            </div>

            {design.futureFoundation && (
              <div className="glass-subtle rounded-xl border border-emerald-400/40 p-2.5 text-[11px] text-[#14532d] dark:text-emerald-300">
                Foundation planned for extra future floors (exposed vertical steel
                rods shown on top columns in 3D).
              </div>
            )}

            <div className="space-y-1">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                {getFloorLabel(activeFloorIndex, lang)} — {t.rooms}
              </div>
              {floor?.rooms.length === 0 ? (
                <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">No rooms yet.</div>
              ) : (
                <div className="glass-subtle divide-y divide-black/5 dark:divide-white/10 rounded-xl overflow-hidden">
                  {floor?.rooms.map((r) => (
                    <div
                      key={r.id}
                      className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-zinc-800 dark:text-zinc-100">{r.name}</span>
                      <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400 shrink-0">
                        {formatFeetInches(r.width)}×{formatFeetInches(r.length)} (
                        {Math.round(r.width * r.length)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-subtle rounded-xl p-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-100">
                {lang === "bn" ? "ঘরের রঙের তালিকা" : "Room Color Legend"}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ROOM_LIBRARY.slice(0, 10).map((r) => {
                  const st = ROOM_STYLES[r.type];
                  return (
                    <div key={r.type} className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs border shrink-0"
                        style={{
                          backgroundColor: st.fill,
                          borderColor: st.accent,
                        }}
                      />
                      <span className="text-[10px] text-zinc-700 dark:text-zinc-300 truncate">
                        {lang === "bn" ? r.bn : r.en}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed pt-2 border-t border-black/10 dark:border-white/10">
              {t.disclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
