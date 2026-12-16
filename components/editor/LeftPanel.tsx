"use client";

import { useState } from "react";
import {
  AppWindow,
  Bath,
  BedDouble,
  BedSingle,
  Car,
  CookingPot,
  DoorOpen,
  Package,
  Sofa,
  Sun,
  UtensilsCrossed,
} from "lucide-react";
import { usePlannerStore } from "@/store/usePlannerStore";
import {
  FURNITURE_LIBRARY,
  ROOM_LIBRARY,
  ROOM_STYLES,
  UI_TEXT,
} from "@/lib/constants";
import { RoomType, StairType } from "@/lib/types";
import { Svg2DFurniture } from "./Svg2DFurniture";

function RoomTypeIcon({ type, color }: { type: RoomType; color: string }) {
  const cls = "w-4 h-4 shrink-0";
  const style = { color };
  switch (type) {
    case "bedroom":
      return <BedSingle className={cls} style={style} />;
    case "master_bedroom":
      return <BedDouble className={cls} style={style} />;
    case "drawing":
      return <Sofa className={cls} style={style} />;
    case "dining":
      return <UtensilsCrossed className={cls} style={style} />;
    case "kitchen":
      return <CookingPot className={cls} style={style} />;
    case "bathroom":
      return <Bath className={cls} style={style} />;
    case "veranda":
      return <Sun className={cls} style={style} />;
    case "staircase":
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <path d="M2.5 13.5h3v-3h3v-3h3v-3h2" />
          <path d="M4.5 6.5l5-4M9.5 2.5H7M9.5 2.5V5" />
        </svg>
      );
    case "prayer":
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <path d="M3 13.5V8.2c0-2.7 2-4.6 5-6 3 1.4 5 3.3 5 6v5.3H3z" />
          <path d="M6.8 6.4a1.9 1.9 0 002.4 2.3 1.5 1.5 0 01-2.4-2.3z" />
        </svg>
      );
    case "store":
      return <Package className={cls} style={style} />;
    case "corridor":
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <line x1="2" y1="4" x2="14" y2="4" />
          <line x1="2" y1="12" x2="14" y2="12" />
          <path d="M4 8h8M10.5 6.2L12.5 8l-2 1.8M5.5 6.2L3.5 8l2 1.8" />
        </svg>
      );
    case "garage":
      return <Car className={cls} style={style} />;
    case "lift":
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={cls}>
          <rect x="3" y="2.5" width="10" height="11" rx="1.5" />
          <path d="M8 5.2L6.2 7h3.6L8 5.2zM8 10.8L6.2 9h3.6L8 10.8z" fill={color} stroke="none" />
        </svg>
      );
  }
}

function StairTypeIcon({ type }: { type: StairType }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#18181b" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
      {type === "straight" && (
        <>
          <rect x="7" y="3" width="10" height="18" rx="1" fill="#f4f4f5" />
          <line x1="7" y1="7" x2="17" y2="7" />
          <line x1="7" y1="10.5" x2="17" y2="10.5" />
          <line x1="7" y1="14" x2="17" y2="14" />
          <line x1="7" y1="17.5" x2="17" y2="17.5" />
          <path d="M12 19V5M9.5 7.5L12 5l2.5 2.5" stroke="#14532d" strokeWidth={1.6} />
        </>
      )}
      {type === "l_shape" && (
        <>
          <path d="M5 4h14v7h-7v9H5V4z" fill="#f4f4f5" />
          <line x1="5" y1="14" x2="12" y2="14" />
          <line x1="5" y1="17" x2="12" y2="17" />
          <line x1="14" y1="4" x2="14" y2="11" />
          <line x1="16.5" y1="4" x2="16.5" y2="11" />
          <path d="M8.5 18.5V7.5h8.5" stroke="#14532d" strokeWidth={1.5} />
          <polyline points="15,5.5 17.2,7.5 15,9.5" stroke="#14532d" strokeWidth={1.5} />
        </>
      )}
      {type === "u_shape" && (
        <>
          <rect x="4" y="4" width="16" height="16" rx="1" fill="#f4f4f5" />
          <line x1="12" y1="9.5" x2="12" y2="20" stroke="#18181b" strokeWidth={1.5} />
          <line x1="4" y1="9.5" x2="20" y2="9.5" />
          <line x1="4" y1="13" x2="12" y2="13" />
          <line x1="4" y1="16.5" x2="12" y2="16.5" />
          <line x1="12" y1="13" x2="20" y2="13" />
          <line x1="12" y1="16.5" x2="20" y2="16.5" />
          <path d="M8 18V6.5h8V18" stroke="#14532d" strokeWidth={1.5} />
          <polyline points="14.2,16 16,18 17.8,16" stroke="#14532d" strokeWidth={1.5} />
        </>
      )}
    </svg>
  );
}

export function LeftPanel({ onItemAdded }: { onItemAdded?: () => void }) {
  const {
    design,
    data,
    activeFloorIndex,
    selected,
    includeCommonObjects,
    lang,
    setIncludeCommonObjects,
    addRoom,
    addStair,
    addFurniture,
    addOpening,
  } = usePlannerStore();

  const [tab, setTab] = useState<"rooms" | "stairs" | "furniture" | "openings">(
    "rooms"
  );
  const t = UI_TEXT[lang];
  const floor = data.floors[activeFloorIndex];
  const plotW = Number(design?.plotWidth) || 30;
  const plotL = Number(design?.plotLength) || 40;

  function handleAddStair(type: StairType) {
    addStair({
      type,
      x: Math.max(1, Math.round(plotW / 2 - 2)),
      y: Math.max(1, Math.round(plotL / 2 - 4)),
      width: 3.5,
      riserHeightIn: 6.5,
      treadDepthIn: 10,
      direction: "north",
      connectFromFloor: activeFloorIndex,
      connectToFloor: activeFloorIndex + 1,
    });
    onItemAdded?.();
  }

  function handleAddOpening(type: "door" | "window") {
    const rooms = floor?.rooms || [];
    const targetRoom =
      selected?.kind === "room"
        ? rooms.find((r) => r.id === selected.id) || rooms[0]
        : rooms[0];

    if (!targetRoom) return;

    addOpening({
      roomId: targetRoom.id,
      wall: "south",
      type,
      offsetFt: 1,
      widthFt: type === "door" ? 3 : 4,
      heightFt: type === "door" ? 7 : 4,
      sillFt: type === "door" ? 0 : 3,
    });
    onItemAdded?.();
  }

  return (
    <div className="flex flex-col h-full bg-transparent text-zinc-900 dark:text-zinc-100">
      <div className="px-2.5 pt-2.5 shrink-0">
        <div className="glass-subtle grid grid-cols-4 p-1 gap-1 rounded-xl">
          {(
            [
              { id: "rooms", label: t.rooms },
              { id: "stairs", label: t.stairs },
              { id: "furniture", label: t.furniture },
              { id: "openings", label: lang === "bn" ? "দরজা" : "Doors" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-2 px-1 text-[11px] font-medium rounded-lg transition-all cursor-pointer truncate ${
                tab === item.id
                  ? "btn-accent-gradient shadow-xs"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-white/40 dark:hover:bg-white/10"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {tab === "rooms" && (
          <div className="space-y-2">
            <label className="glass-subtle flex items-center gap-2 rounded-xl px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCommonObjects}
                onChange={(e) => setIncludeCommonObjects(e.target.checked)}
                className="h-4 w-4 accent-[#14532d]"
              />
              <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                {lang === "bn"
                  ? "প্রয়োজনীয় আসবাবপত্রসহ যোগ করুন"
                  : "Include readymade objects"}
              </span>
            </label>

            <div className="grid grid-cols-1 gap-1.5">
              {ROOM_LIBRARY.map((tmpl) => {
                const style = ROOM_STYLES[tmpl.type];
                return (
                  <button
                    key={tmpl.type}
                    type="button"
                    onClick={() => {
                      const count = (floor?.rooms.length || 0) % 5;
                      addRoom({
                        type: tmpl.type,
                        name: lang === "bn" ? tmpl.bn : tmpl.en,
                        x: 2 + count * 2,
                        y: 2 + count * 2,
                        width: Math.min(tmpl.defaultWidth, plotW),
                        length: Math.min(tmpl.defaultLength, plotL),
                        rotation: 0,
                      });
                      onItemAdded?.();
                    }}
                    className="glass-subtle min-h-12 w-full rounded-xl hover:-translate-y-0.5 hover:border-[#14532d]/60 hover:shadow-md px-2.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.99]"
                  >
                    <span
                      className="w-8 h-8 rounded-lg border shrink-0 flex items-center justify-center shadow-2xs"
                      style={{
                        backgroundColor: style.fill,
                        borderColor: style.accent,
                      }}
                    >
                      <RoomTypeIcon type={tmpl.type} color={style.accent} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {lang === "bn" ? tmpl.bn : tmpl.en}{" "}
                        <span className="font-normal text-zinc-500 dark:text-zinc-400 text-[10px]">
                          ({lang === "bn" ? tmpl.en : tmpl.bn})
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-600 dark:text-zinc-400 truncate">
                        {includeCommonObjects
                          ? lang === "bn"
                            ? tmpl.presetBn
                            : tmpl.presetEn
                          : `${tmpl.defaultWidth}' × ${tmpl.defaultLength}'`}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                      {tmpl.defaultWidth}&apos;×{tmpl.defaultLength}&apos;
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "stairs" && (
          <div className="space-y-2">
            {(
              [
                { type: "straight", en: "Straight Stair", bn: "সোজা সিঁড়ি" },
                { type: "l_shape", en: "L-Shape Stair", bn: "L-শেপ সিঁড়ি" },
                { type: "u_shape", en: "U-Shape Stair", bn: "U-শেপ সিঁড়ি" },
              ] as const
            ).map((s) => (
              <button
                key={s.type}
                type="button"
                onClick={() => handleAddStair(s.type)}
                className="glass-subtle min-h-12 w-full rounded-xl hover:-translate-y-0.5 hover:border-[#14532d]/60 hover:shadow-md px-3 py-2.5 text-left transition-all cursor-pointer flex items-center gap-3 active:scale-[0.99]"
              >
                <span className="w-8 h-8 rounded-lg border border-zinc-200/80 bg-white/90 flex items-center justify-center shrink-0">
                  <StairTypeIcon type={s.type} />
                </span>
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {lang === "bn" ? s.bn : s.en}
                  </div>
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {lang === "bn" ? s.en : s.bn} • 6.5&quot; / 10&quot;
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === "furniture" && (
          <div className="grid grid-cols-1 gap-1.5">
            {FURNITURE_LIBRARY.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => {
                  addFurniture({
                    type: item.type,
                    label: lang === "bn" ? item.bn : item.en,
                    x: Math.max(1, Math.round(plotW / 2 - item.defaultWidth / 2)),
                    y: Math.max(1, Math.round(plotL / 2 - item.defaultLength / 2)),
                    width: item.defaultWidth,
                    length: item.defaultLength,
                    height: item.defaultHeight,
                    rotation: 0,
                  });
                  onItemAdded?.();
                }}
                className="glass-subtle min-h-12 w-full rounded-xl hover:-translate-y-0.5 hover:border-[#14532d]/60 hover:shadow-md px-2.5 py-2 text-left transition-all cursor-pointer flex items-center gap-2.5 active:scale-[0.99]"
              >
                <span className="w-8 h-8 rounded-lg border border-zinc-200/80 bg-white/90 flex items-center justify-center p-1 shrink-0">
                  <svg
                    viewBox={`-1 -1 ${item.defaultWidth + 2} ${item.defaultLength + 2}`}
                    className="w-full h-full"
                  >
                    <Svg2DFurniture
                      item={{
                        id: "preview",
                        type: item.type,
                        label: item.en,
                        x: 0,
                        y: 0,
                        width: item.defaultWidth,
                        length: item.defaultLength,
                        height: item.defaultHeight,
                        rotation: 0,
                      }}
                      colored
                    />
                  </svg>
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {lang === "bn" ? item.bn : item.en}
                  </div>
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                    {lang === "bn" ? item.en : item.bn}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                  {item.defaultWidth}&apos;×{item.defaultLength}&apos;
                </span>
              </button>
            ))}
          </div>
        )}

        {tab === "openings" && (
          <div className="space-y-2.5">
            {(!floor || floor.rooms.length === 0) ? (
              <p className="glass-subtle rounded-xl text-xs text-zinc-600 dark:text-zinc-300 p-3">
                Add a room first, then tap Door or Window to place it on a wall.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleAddOpening("door")}
                  className="glass-subtle min-h-12 w-full rounded-xl hover:-translate-y-0.5 hover:border-[#14532d]/60 hover:shadow-md px-3 py-2 text-left cursor-pointer flex items-center gap-2.5 active:scale-[0.99]"
                >
                  <span className="w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 flex items-center justify-center shrink-0">
                    <DoorOpen className="w-4 h-4 text-[#78350f]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      + {lang === "bn" ? "দরজা যোগ করুন" : "Add Door (3' × 7')"}
                    </div>
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                      Places on selected or first room
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddOpening("window")}
                  className="glass-subtle min-h-12 w-full rounded-xl hover:-translate-y-0.5 hover:border-[#14532d]/60 hover:shadow-md px-3 py-2 text-left cursor-pointer flex items-center gap-2.5 active:scale-[0.99]"
                >
                  <span className="w-8 h-8 rounded-lg border border-sky-200 bg-sky-50 flex items-center justify-center shrink-0">
                    <AppWindow className="w-4 h-4 text-[#0284c7]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      + {lang === "bn" ? "জানালা যোগ করুন" : "Add Window (4' × 4')"}
                    </div>
                    <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                      Places on selected or first room
                    </div>
                  </div>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
