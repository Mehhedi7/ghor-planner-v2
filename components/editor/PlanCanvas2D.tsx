"use client";

import { useRef, useState } from "react";
import { CheckSquare } from "lucide-react";
import { SelectedEntry, usePlannerStore } from "@/store/usePlannerStore";
import {
  computeStairMetrics,
  findOverlappingRoomIds,
  snapValue,
} from "@/lib/geometry";
import { formatFeetInches } from "@/lib/units";
import { ROOM_STYLES, UI_TEXT } from "@/lib/constants";
import { Svg2DPatterns } from "./Svg2DPatterns";
import { Svg2DFurniture } from "./Svg2DFurniture";
import { CardinalDirection, FurnitureItem, Room } from "@/lib/types";

type DragState =
  | { mode: "move-room"; id: string; startXFt: number; startYFt: number; origX: number; origY: number }
  | { mode: "resize-room"; id: string; handle: "se" | "e" | "s"; startXFt: number; startYFt: number; origW: number; origL: number }
  | { mode: "move-stair"; id: string; startXFt: number; startYFt: number; origX: number; origY: number }
  | { mode: "move-furniture"; id: string; startXFt: number; startYFt: number; origX: number; origY: number }
  | { mode: "resize-furniture"; id: string; startXFt: number; startYFt: number; origW: number; origL: number }
  | { mode: "move-opening"; id: string; widthFt: number }
  | {
      mode: "move-multi";
      startXFt: number;
      startYFt: number;
      origRooms: Array<{ id: string; origX: number; origY: number }>;
      origStairs: Array<{ id: string; origX: number; origY: number }>;
      origFurn: Array<{ id: string; origX: number; origY: number }>;
    }
  | {
      mode: "marquee";
      startXFt: number;
      startYFt: number;
      curXFt: number;
      curYFt: number;
      additive: boolean;
    }
  | null;

function rectsIntersect(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number
): boolean {
  return ax1 <= bx2 && ax2 >= bx1 && ay1 <= by2 && ay2 >= by1;
}

function findNearestRoomWall(
  px: number,
  py: number,
  rooms: Room[],
  openingWidthFt: number,
  snapFt: number
): { roomId: string; wall: CardinalDirection; offsetFt: number } | null {
  let best: { dist: number; roomId: string; wall: CardinalDirection; offsetFt: number } | null = null;

  for (const r of rooms) {
    const walls: { wall: CardinalDirection; dist: number; rawOffset: number; maxLen: number }[] = [
      { wall: "north", dist: Math.hypot(px - Math.max(r.x, Math.min(r.x + r.width, px)), py - r.y), rawOffset: px - r.x - openingWidthFt / 2, maxLen: r.width },
      { wall: "south", dist: Math.hypot(px - Math.max(r.x, Math.min(r.x + r.width, px)), py - (r.y + r.length)), rawOffset: px - r.x - openingWidthFt / 2, maxLen: r.width },
      { wall: "west", dist: Math.hypot(px - r.x, py - Math.max(r.y, Math.min(r.y + r.length, py))), rawOffset: py - r.y - openingWidthFt / 2, maxLen: r.length },
      { wall: "east", dist: Math.hypot(px - (r.x + r.width), py - Math.max(r.y, Math.min(r.y + r.length, py))), rawOffset: py - r.y - openingWidthFt / 2, maxLen: r.length },
    ];

    for (const cand of walls) {
      if (!best || cand.dist < best.dist) {
        const maxOffset = Math.max(0, cand.maxLen - openingWidthFt);
        const snapped = Math.max(0, Math.min(maxOffset, snapValue(cand.rawOffset, snapFt)));
        best = { dist: cand.dist, roomId: r.id, wall: cand.wall, offsetFt: Math.round(snapped * 100) / 100 };
      }
    }
  }

  return best ? { roomId: best.roomId, wall: best.wall, offsetFt: best.offsetFt } : null;
}

interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function findRoomLabelPos(
  room: Room,
  furniture: FurnitureItem[],
  placedLabels: LabelBox[]
): LabelBox {
  const chipW = Math.min(Math.max(4.5, room.width * 0.72), room.width - 0.6);
  const chipH = Math.min(2.6, Math.max(1.8, room.length * 0.35));

  const candidates: LabelBox[] = [
    { x: room.x + (room.width - chipW) / 2, y: room.y + (room.length - chipH) / 2, w: chipW, h: chipH },
    { x: room.x + 0.4, y: room.y + 0.4, w: chipW, h: chipH },
    { x: room.x + room.width - chipW - 0.4, y: room.y + room.length - chipH - 0.4, w: chipW, h: chipH },
    { x: room.x + room.width - chipW - 0.4, y: room.y + 0.4, w: chipW, h: chipH },
    { x: room.x + 0.4, y: room.y + room.length - chipH - 0.4, w: chipW, h: chipH },
  ];

  const furnBoxes: LabelBox[] = furniture.map((f) => ({ x: f.x, y: f.y, w: f.width, h: f.length }));

  for (const c of candidates) {
    const hitsFurn = furnBoxes.some((fb) => boxesOverlap(c, fb));
    const hitsLabel = placedLabels.some((lb) => boxesOverlap(c, lb));
    if (!hitsFurn && !hitsLabel) return c;
  }
  return candidates[0];
}

export function PlanCanvas2D({ readOnly = false }: { readOnly?: boolean }) {
  const {
    design,
    data,
    activeFloorIndex,
    selectedItems,
    render2DMode,
    gridSnapFt,
    lang,
    uiLeftOpen,
    uiHidden,
    setSelected,
    setSelectedItems,
    toggleSelectItem,
    moveSelectedGroup,
    updateRoom,
    updateStair,
    updateFurniture,
    updateOpening,
    rotateSelected,
    pushSnapshot,
  } = usePlannerStore();

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [hoveredFurnId, setHoveredFurnId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [multiSelectMode, setMultiSelectMode] = useState(false);

  if (!design) return null;

  const t = UI_TEXT[lang];
  const colored = render2DMode === "colored";
  const plotW = Number(design.plotWidth) || 30;
  const plotL = Number(design.plotLength) || 40;
  const wallFt = Math.max(0.25, (Number(design.wallThickness) || 5) / 12);

  const floor = data.floors[activeFloorIndex] || {
    floorIndex: activeFloorIndex,
    name: "Floor",
    rooms: [],
    stairs: [],
    furniture: [],
    openings: [],
  };

  const floorW = floor.floorWidth ?? plotW;
  const floorL = floor.floorLength ?? plotL;
  const floorOx = floor.offsetX ?? 0;
  const floorOy = floor.offsetY ?? 0;
  const hasCustomFloorSize =
    floorW !== plotW || floorL !== plotL || floorOx !== 0 || floorOy !== 0;

  const minBoundX = Math.min(0, floorOx);
  const minBoundY = Math.min(0, floorOy);
  const maxBoundX = Math.max(plotW, floorOx + floorW);
  const maxBoundY = Math.max(plotL, floorOy + floorL);
  const totalSpanW = maxBoundX - minBoundX;
  const totalSpanL = maxBoundY - minBoundY;

  const overlappingIds = findOverlappingRoomIds(floor.rooms);
  const pad = 4;
  const vbW = (totalSpanW + pad * 2) / zoom;
  const vbH = (totalSpanL + pad * 2) / zoom;
  const vbX = minBoundX - pad + (totalSpanW + pad * 2 - vbW) / 2;
  const vbY = minBoundY - pad + (totalSpanL + pad * 2 - vbH) / 2;

  function clientToFeet(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / vbW, rect.height / vbH);
    const drawnW = vbW * scale;
    const drawnH = vbH * scale;
    const offsetX = rect.left + (rect.width - drawnW) / 2;
    const offsetY = rect.top + (rect.height - drawnH) / 2;
    return { x: vbX + (clientX - offsetX) / scale, y: vbY + (clientY - offsetY) / scale };
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag) return;
    const pt = clientToFeet(e.clientX, e.clientY);

    if (drag.mode === "marquee") {
      setDrag({ ...drag, curXFt: pt.x, curYFt: pt.y });
      return;
    }

    if (readOnly) return;

    if (drag.mode === "move-opening") {
      const snapped = findNearestRoomWall(pt.x, pt.y, floor.rooms, drag.widthFt, gridSnapFt);
      if (snapped) updateOpening(drag.id, snapped);
      return;
    }

    const dx = pt.x - drag.startXFt;
    const dy = pt.y - drag.startYFt;

    if (drag.mode === "move-multi") {
      moveSelectedGroup({
        dx,
        dy,
        origRooms: drag.origRooms,
        origStairs: drag.origStairs,
        origFurn: drag.origFurn,
      });
    } else if (drag.mode === "move-room") {
      updateRoom(drag.id, { x: snapValue(drag.origX + dx, gridSnapFt), y: snapValue(drag.origY + dy, gridSnapFt) });
    } else if (drag.mode === "resize-room") {
      const nextW = drag.handle === "s" ? drag.origW : Math.max(2, snapValue(drag.origW + dx, gridSnapFt));
      const nextL = drag.handle === "e" ? drag.origL : Math.max(2, snapValue(drag.origL + dy, gridSnapFt));
      updateRoom(drag.id, { width: nextW, length: nextL });
    } else if (drag.mode === "move-stair") {
      updateStair(drag.id, {
        x: Math.max(floorOx, Math.min(floorOx + floorW - 2, snapValue(drag.origX + dx, gridSnapFt))),
        y: Math.max(floorOy, Math.min(floorOy + floorL - 2, snapValue(drag.origY + dy, gridSnapFt))),
      });
    } else if (drag.mode === "move-furniture") {
      updateFurniture(drag.id, {
        x: Math.max(floorOx, Math.min(floorOx + floorW - 1, snapValue(drag.origX + dx, gridSnapFt))),
        y: Math.max(floorOy, Math.min(floorOy + floorL - 1, snapValue(drag.origY + dy, gridSnapFt))),
      });
    } else if (drag.mode === "resize-furniture") {
      updateFurniture(drag.id, {
        width: Math.max(1, snapValue(drag.origW + dx, gridSnapFt)),
        length: Math.max(1, snapValue(drag.origL + dy, gridSnapFt)),
      });
    }
  }

  function handlePointerUp() {
    if (drag?.mode === "marquee") {
      const bx1 = Math.min(drag.startXFt, drag.curXFt);
      const by1 = Math.min(drag.startYFt, drag.curYFt);
      const bx2 = Math.max(drag.startXFt, drag.curXFt);
      const by2 = Math.max(drag.startYFt, drag.curYFt);

      if (bx2 - bx1 < 0.35 && by2 - by1 < 0.35) {
        if (!drag.additive) setSelected(null);
      } else {
        const hits: SelectedEntry[] = [];
        for (const r of floor.rooms) {
          if (rectsIntersect(r.x, r.y, r.x + r.width, r.y + r.length, bx1, by1, bx2, by2)) {
            hits.push({ kind: "room", id: r.id });
          }
        }
        for (const f of floor.furniture) {
          if (rectsIntersect(f.x, f.y, f.x + f.width, f.y + f.length, bx1, by1, bx2, by2)) {
            hits.push({ kind: "furniture", id: f.id });
          }
        }
        for (const st of floor.stairs) {
          const m = computeStairMetrics(st, Number(design?.floorHeight) || 10);
          if (rectsIntersect(st.x, st.y, st.x + m.boxWidth, st.y + m.boxLength, bx1, by1, bx2, by2)) {
            hits.push({ kind: "stair", id: st.id });
          }
        }
        for (const op of floor.openings) {
          const rm = floor.rooms.find((r) => r.id === op.roomId);
          if (!rm) continue;
          let ox = rm.x;
          let oy = rm.y;
          if (op.wall === "north") {
            ox = rm.x + op.offsetFt + op.widthFt / 2;
            oy = rm.y;
          } else if (op.wall === "south") {
            ox = rm.x + op.offsetFt + op.widthFt / 2;
            oy = rm.y + rm.length;
          } else if (op.wall === "west") {
            ox = rm.x;
            oy = rm.y + op.offsetFt + op.widthFt / 2;
          } else {
            ox = rm.x + rm.width;
            oy = rm.y + op.offsetFt + op.widthFt / 2;
          }
          if (ox >= bx1 && ox <= bx2 && oy >= by1 && oy <= by2) {
            hits.push({ kind: "opening", id: op.id });
          }
        }
        setSelectedItems(drag.additive ? [...selectedItems, ...hits] : hits);
      }
    }
    setDrag(null);
  }

  const selKeys = new Set(selectedItems.map((x) => `${x.kind}:${x.id}`));
  const isSingleSelected = selectedItems.length === 1;

  function beginMultiDrag(e: React.PointerEvent, startXFt: number, startYFt: number) {
    pushSnapshot();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({
      mode: "move-multi",
      startXFt,
      startYFt,
      origRooms: floor.rooms
        .filter((r) => selKeys.has(`room:${r.id}`))
        .map((r) => ({ id: r.id, origX: r.x, origY: r.y })),
      origStairs: floor.stairs
        .filter((st) => selKeys.has(`stair:${st.id}`))
        .map((st) => ({ id: st.id, origX: st.x, origY: st.y })),
      origFurn: floor.furniture
        .filter((fn) => selKeys.has(`furniture:${fn.id}`))
        .map((fn) => ({ id: fn.id, origX: fn.x, origY: fn.y })),
    });
  }

  function handleCanvasItemDown(
    e: React.PointerEvent,
    entry: SelectedEntry,
    startSingleDrag: () => void
  ) {
    e.stopPropagation();
    const additive = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode;
    const alreadySelected = selKeys.has(`${entry.kind}:${entry.id}`);

    if (additive) {
      toggleSelectItem(entry);
      return;
    }

    if (readOnly) {
      setSelected(entry);
      return;
    }

    if (alreadySelected && selectedItems.length > 1) {
      const pt = clientToFeet(e.clientX, e.clientY);
      beginMultiDrag(e, pt.x, pt.y);
      return;
    }

    setSelected(entry);
    startSingleDrag();
  }

  const gridLinesX = [];
  for (let x = floorOx; x <= floorOx + floorW; x += gridSnapFt) gridLinesX.push(x);
  const gridLinesY = [];
  for (let y = floorOy; y <= floorOy + floorL; y += gridSnapFt) gridLinesY.push(y);

  const placedLabels: LabelBox[] = [];

  const topOffsetClass = uiHidden ? "top-3" : "top-[74px]";
  const leftOffsetClass = uiHidden
    ? "left-3"
    : uiLeftOpen
      ? "left-3 lg:left-[284px]"
      : "left-3 lg:left-24";
  const bottomZoomClass = uiHidden
    ? "bottom-3 right-3"
    : "bottom-[66px] right-3 lg:bottom-[72px] lg:right-[320px]";

  return (
    <div
      className={`relative w-full h-full flex flex-col overflow-hidden select-none ${
        colored ? "bg-[#f3f3f0] dark:bg-[#0d1412]" : "bg-white dark:bg-[#101614]"
      }`}
    >
      {overlappingIds.size > 0 && (
        <div
          className={`absolute ${topOffsetClass} left-1/2 -translate-x-1/2 z-10 rounded-full border border-red-300/70 bg-red-50/90 dark:bg-red-950/85 dark:border-red-700/60 backdrop-blur-md px-3.5 py-1 text-xs font-medium text-red-800 dark:text-red-200 shadow-sm`}
        >
          {t.overlapWarning}
        </div>
      )}

      {!readOnly && (
        <div className={`absolute ${topOffsetClass} ${leftOffsetClass} z-10 flex items-center gap-1.5 transition-all duration-200`}>
          <button
            type="button"
            onClick={() => setMultiSelectMode((v) => !v)}
            title={
              lang === "bn"
                ? "একাধিক ঘর বা বস্তু নির্বাচন করুন (অথবা Shift+ক্লিক / বক্স ড্র্যাগ)"
                : "Select multiple rooms or objects (or Shift+Click / drag box)"
            }
            className={`min-h-9 h-9 px-2.5 rounded-xl text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
              multiSelectMode
                ? "btn-accent-gradient border border-transparent"
                : "glass text-zinc-800 dark:text-zinc-100 hover:brightness-95"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{lang === "bn" ? "মাল্টি-সিলেক্ট" : "Multi-Select"}</span>
          </button>

          {selectedItems.length > 0 && (
            <div className="glass h-9 px-2.5 rounded-xl text-[11px] font-medium text-[#14532d] dark:text-emerald-300 inline-flex items-center gap-2">
              <span>
                {selectedItems.length} {lang === "bn" ? "নির্বাচিত" : "selected"}
              </span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white underline cursor-pointer"
              >
                {lang === "bn" ? "বাতিল" : "Clear"}
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className={`glass absolute ${bottomZoomClass} z-10 flex items-center gap-1 rounded-xl p-1 transition-all duration-200`}
      >
        <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-sm font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer" aria-label="Zoom out">−</button>
        <span className="px-1.5 text-xs font-mono text-zinc-700 dark:text-zinc-200">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))} className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-sm font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer" aria-label="Zoom in">+</button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-full touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerDown={(e) => {
          if (e.target === svgRef.current) {
            const pt = clientToFeet(e.clientX, e.clientY);
            const additive = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode;
            svgRef.current?.setPointerCapture?.(e.pointerId);
            setDrag({
              mode: "marquee",
              startXFt: pt.x,
              startYFt: pt.y,
              curXFt: pt.x,
              curYFt: pt.y,
              additive,
            });
          }
        }}
      >
        <Svg2DPatterns />

        {hasCustomFloorSize && (
          <rect x={0} y={0} width={plotW} height={plotL} fill="none" stroke="#a1a1aa" strokeWidth={0.14} strokeDasharray="0.5 0.35" pointerEvents="none" />
        )}

        <rect x={floorOx} y={floorOy} width={floorW} height={floorL} fill="#ffffff" stroke={hasCustomFloorSize ? "#14532d" : "#18181b"} strokeWidth={0.22} pointerEvents="none" />

        <g pointerEvents="none">
          {gridLinesX.map((x) => (
            <line key={`gx_${x}`} x1={x} y1={floorOy} x2={x} y2={floorOy + floorL} stroke="#09090b" strokeWidth={x % 5 === 0 ? 0.045 : 0.02} opacity={x % 5 === 0 ? 0.16 : 0.07} />
          ))}
          {gridLinesY.map((y) => (
            <line key={`gy_${y}`} x1={floorOx} y1={y} x2={floorOx + floorW} y2={y} stroke="#09090b" strokeWidth={y % 5 === 0 ? 0.045 : 0.02} opacity={y % 5 === 0 ? 0.16 : 0.07} />
          ))}
        </g>

        <text x={floorOx + floorW / 2} y={floorOy - 0.8} textAnchor="middle" fontSize={0.95} fontWeight={600} fill="#3f3f46" fontFamily="monospace">
          {formatFeetInches(floorW)}
        </text>
        <text x={floorOx - 1.1} y={floorOy + floorL / 2} textAnchor="middle" fontSize={0.95} fontWeight={600} fill="#3f3f46" fontFamily="monospace" transform={`rotate(-90 ${floorOx - 1.1} ${floorOy + floorL / 2})`}>
          {formatFeetInches(floorL)}
        </text>

        {floor.rooms.map((room) => {
          const isSelected = selKeys.has(`room:${room.id}`);
          const isOverlap = overlappingIds.has(room.id);
          const style = ROOM_STYLES[room.type] || ROOM_STYLES.bedroom;

          return (
            <g key={room.id}>
              <rect
                x={room.x}
                y={room.y}
                width={room.width}
                height={room.length}
                fill={isOverlap ? "#fee2e2" : colored ? `url(#pat-${style.pattern})` : "#ffffff"}
                stroke={isOverlap ? "#dc2626" : isSelected ? "#14532d" : colored ? "#27272a" : "#09090b"}
                strokeWidth={isSelected ? Math.max(wallFt, 0.35) : colored ? wallFt : 0.16}
                className={readOnly ? "" : "cursor-move"}
                onPointerDown={(e) =>
                  handleCanvasItemDown(e, { kind: "room", id: room.id }, () => {
                    pushSnapshot();
                    const pt = clientToFeet(e.clientX, e.clientY);
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                    setDrag({ mode: "move-room", id: room.id, startXFt: pt.x, startYFt: pt.y, origX: room.x, origY: room.y });
                  })
                }
              />

              {isSelected && isSingleSelected && !readOnly && (
                <>
                  <rect x={room.x + room.width - 0.55} y={room.y + room.length - 0.55} width={1.1} height={1.1} fill="#14532d" stroke="#ffffff" strokeWidth={0.12} className="cursor-nwse-resize" onPointerDown={(e) => { e.stopPropagation(); pushSnapshot(); const pt = clientToFeet(e.clientX, e.clientY); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag({ mode: "resize-room", id: room.id, handle: "se", startXFt: pt.x, startYFt: pt.y, origW: room.width, origL: room.length }); }} />
                  <rect x={room.x + room.width - 0.4} y={room.y + room.length / 2 - 0.5} width={0.8} height={1.0} fill="#14532d" stroke="#ffffff" strokeWidth={0.1} className="cursor-ew-resize" onPointerDown={(e) => { e.stopPropagation(); pushSnapshot(); const pt = clientToFeet(e.clientX, e.clientY); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag({ mode: "resize-room", id: room.id, handle: "e", startXFt: pt.x, startYFt: pt.y, origW: room.width, origL: room.length }); }} />
                  <rect x={room.x + room.width / 2 - 0.5} y={room.y + room.length - 0.4} width={1.0} height={0.8} fill="#14532d" stroke="#ffffff" strokeWidth={0.1} className="cursor-ns-resize" onPointerDown={(e) => { e.stopPropagation(); pushSnapshot(); const pt = clientToFeet(e.clientX, e.clientY); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag({ mode: "resize-room", id: room.id, handle: "s", startXFt: pt.x, startYFt: pt.y, origW: room.width, origL: room.length }); }} />
                </>
              )}
            </g>
          );
        })}

        {floor.stairs.map((stair) => {
          const isSelected = selKeys.has(`stair:${stair.id}`);
          const m = computeStairMetrics(stair, Number(design.floorHeight) || 10);
          const stepLines = Math.min(18, m.numTreads);
          const cx = stair.x + m.boxWidth / 2;
          const cy = stair.y + m.boxLength / 2;

          return (
            <g
              key={stair.id}
              className={readOnly ? "" : "cursor-move"}
              onPointerDown={(e) =>
                handleCanvasItemDown(e, { kind: "stair", id: stair.id }, () => {
                  pushSnapshot();
                  const pt = clientToFeet(e.clientX, e.clientY);
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                  setDrag({ mode: "move-stair", id: stair.id, startXFt: pt.x, startYFt: pt.y, origX: stair.x, origY: stair.y });
                })
              }
            >
              <g transform={`translate(${cx}, ${cy}) rotate(${m.rotDeg}) translate(${-m.rawWidth / 2}, ${-m.rawLength / 2})`}>
                <rect x={0} y={0} width={m.rawWidth} height={m.rawLength} fill={colored ? "#e4e4e7" : "#ffffff"} stroke={isSelected ? "#14532d" : "#27272a"} strokeWidth={isSelected ? 0.24 : 0.14} />
                {Array.from({ length: stepLines }, (_, idx) => {
                  const treadH = m.rawLength / stepLines;
                  return (
                    <rect key={idx} x={0.08} y={idx * treadH} width={Math.max(0.2, m.rawWidth - 0.16)} height={treadH} fill={colored ? (idx % 2 === 0 ? "#f4f4f5" : "#d4d4d8") : "#ffffff"} stroke="#52525b" strokeWidth={0.04} />
                  );
                })}
                {stair.type !== "straight" && (
                  <rect x={0.1} y={m.rawLength - stair.width} width={Math.max(0.5, m.rawWidth - 0.2)} height={Math.min(stair.width, m.rawLength * 0.4)} fill={colored ? "#cbd5e1" : "#f4f4f5"} stroke="#3f3f46" strokeWidth={0.06} />
                )}
                <line x1={0.25} y1={0.2} x2={0.25} y2={m.rawLength - 0.2} stroke="#18181b" strokeWidth={0.1} />
                <line x1={m.rawWidth / 2} y1={m.rawLength - 0.6} x2={m.rawWidth / 2} y2={0.6} stroke="#14532d" strokeWidth={0.12} />
                <polyline points={`${m.rawWidth / 2 - 0.35},1.1 ${m.rawWidth / 2},0.5 ${m.rawWidth / 2 + 0.35},1.1`} fill="none" stroke="#14532d" strokeWidth={0.12} />
                <text x={m.rawWidth / 2} y={m.rawLength - 0.8} textAnchor="middle" fontSize={0.65} fontWeight={700} fill="#14532d" pointerEvents="none">UP</text>
              </g>

              <g pointerEvents="none">
                <rect x={stair.x} y={stair.y - 1.35} width={Math.max(4.8, m.boxWidth)} height={1.15} rx={0.25} fill="#ffffff" stroke="#d4d4d8" strokeWidth={0.06} />
                <text x={stair.x + Math.max(4.8, m.boxWidth) / 2} y={stair.y - 0.58} textAnchor="middle" fontSize={0.62} fontWeight={600} fill="#18181b">Stair • {m.numRisers} steps</text>
              </g>

              {isSelected && isSingleSelected && !readOnly && (
                <g className="cursor-pointer" onPointerDown={(e) => { e.stopPropagation(); rotateSelected(); }}>
                  <circle cx={stair.x + Math.max(4.8, m.boxWidth) + 0.75} cy={stair.y - 0.78} r={0.62} fill="#14532d" stroke="#ffffff" strokeWidth={0.1} />
                  <text x={stair.x + Math.max(4.8, m.boxWidth) + 0.75} y={stair.y - 0.54} textAnchor="middle" fontSize={0.78} fontWeight={700} fill="#ffffff" pointerEvents="none">↻</text>
                </g>
              )}
            </g>
          );
        })}

        {floor.furniture.map((item) => {
          const isSelected = selKeys.has(`furniture:${item.id}`);
          const isHovered = hoveredFurnId === item.id;

          return (
            <g key={item.id} onPointerEnter={() => setHoveredFurnId(item.id)} onPointerLeave={() => setHoveredFurnId((id) => (id === item.id ? null : id))}>
              <g
                transform={`translate(${item.x}, ${item.y})`}
                className={readOnly ? "" : "cursor-move"}
                onPointerDown={(e) =>
                  handleCanvasItemDown(e, { kind: "furniture", id: item.id }, () => {
                    pushSnapshot();
                    const pt = clientToFeet(e.clientX, e.clientY);
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                    setDrag({ mode: "move-furniture", id: item.id, startXFt: pt.x, startYFt: pt.y, origX: item.x, origY: item.y });
                  })
                }
              >
                <Svg2DFurniture item={item} colored={colored} />
                {isSelected && <rect x={-0.08} y={-0.08} width={item.width + 0.16} height={item.length + 0.16} fill="none" stroke="#14532d" strokeWidth={0.16} pointerEvents="none" />}
              </g>

              {((isSelected && isSingleSelected) || isHovered) && (
                <g pointerEvents="none">
                  <rect x={item.x + item.width / 2 - 2.6} y={item.y - 1.35} width={5.2} height={1.1} rx={0.25} fill="#18181b" />
                  <text x={item.x + item.width / 2} y={item.y - 0.62} textAnchor="middle" fontSize={0.58} fontWeight={500} fill="#ffffff">{item.label}</text>
                </g>
              )}

              {isSelected && isSingleSelected && !readOnly && (
                <rect x={item.x + item.width - 0.45} y={item.y + item.length - 0.45} width={0.9} height={0.9} fill="#14532d" stroke="#ffffff" strokeWidth={0.1} className="cursor-nwse-resize" onPointerDown={(e) => { e.stopPropagation(); pushSnapshot(); const pt = clientToFeet(e.clientX, e.clientY); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag({ mode: "resize-furniture", id: item.id, startXFt: pt.x, startYFt: pt.y, origW: item.width, origL: item.length }); }} />
              )}
            </g>
          );
        })}

        {floor.openings.map((op) => {
          const room = floor.rooms.find((r) => r.id === op.roomId);
          if (!room) return null;
          const isSelected = selKeys.has(`opening:${op.id}`);

          let x1 = room.x;
          let y1 = room.y;
          let x2 = room.x;
          let y2 = room.y;
          let arcPath = "";
          let leafX1 = x1;
          let leafY1 = y1;
          let leafX2 = x1;
          let leafY2 = y1;
          const out = Boolean(op.swingOut);

          if (op.wall === "north") {
            const w = Math.min(op.widthFt, room.width);
            x1 = room.x + Math.min(op.offsetFt, Math.max(0, room.width - w));
            y1 = room.y;
            x2 = x1 + w;
            y2 = room.y;
            leafX1 = op.hingeEnd ? x2 : x1;
            leafY1 = y1;
            leafX2 = leafX1;
            leafY2 = out ? y1 - w : y1 + w;
            const sweep = out ? (op.hingeEnd ? 1 : 0) : op.hingeEnd ? 0 : 1;
            arcPath = `M ${op.hingeEnd ? x1 : x2} ${y2} A ${w} ${w} 0 0 ${sweep} ${leafX2} ${leafY2}`;
          } else if (op.wall === "south") {
            const w = Math.min(op.widthFt, room.width);
            x1 = room.x + Math.min(op.offsetFt, Math.max(0, room.width - w));
            y1 = room.y + room.length;
            x2 = x1 + w;
            y2 = y1;
            leafX1 = op.hingeEnd ? x2 : x1;
            leafY1 = y1;
            leafX2 = leafX1;
            leafY2 = out ? y1 + w : y1 - w;
            const sweep = out ? (op.hingeEnd ? 0 : 1) : op.hingeEnd ? 1 : 0;
            arcPath = `M ${op.hingeEnd ? x1 : x2} ${y2} A ${w} ${w} 0 0 ${sweep} ${leafX2} ${leafY2}`;
          } else if (op.wall === "west") {
            const w = Math.min(op.widthFt, room.length);
            x1 = room.x;
            y1 = room.y + Math.min(op.offsetFt, Math.max(0, room.length - w));
            x2 = room.x;
            y2 = y1 + w;
            leafX1 = x1;
            leafY1 = op.hingeEnd ? y2 : y1;
            leafX2 = out ? x1 - w : x1 + w;
            leafY2 = leafY1;
            const sweep = out ? (op.hingeEnd ? 0 : 1) : op.hingeEnd ? 1 : 0;
            arcPath = `M ${x2} ${op.hingeEnd ? y1 : y2} A ${w} ${w} 0 0 ${sweep} ${leafX2} ${leafY2}`;
          } else {
            const w = Math.min(op.widthFt, room.length);
            x1 = room.x + room.width;
            y1 = room.y + Math.min(op.offsetFt, Math.max(0, room.length - w));
            x2 = x1;
            y2 = y1 + w;
            leafX1 = x1;
            leafY1 = op.hingeEnd ? y2 : y1;
            leafX2 = out ? x1 + w : x1 - w;
            leafY2 = leafY1;
            const sweep = out ? (op.hingeEnd ? 1 : 0) : op.hingeEnd ? 0 : 1;
            arcPath = `M ${x2} ${op.hingeEnd ? y1 : y2} A ${w} ${w} 0 0 ${sweep} ${leafX2} ${leafY2}`;
          }

          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          return (
            <g
              key={op.id}
              className={readOnly ? "" : "cursor-grab active:cursor-grabbing"}
              onPointerDown={(e) =>
                handleCanvasItemDown(e, { kind: "opening", id: op.id }, () => {
                  pushSnapshot();
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                  setDrag({ mode: "move-opening", id: op.id, widthFt: op.widthFt });
                })
              }
            >
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={1.8} />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={wallFt + 0.14} />

              {op.type === "door" ? (
                <>
                  <path d={arcPath} fill="none" stroke={isSelected ? "#14532d" : "#52525b"} strokeWidth={0.07} strokeDasharray="0.2 0.14" />
                  <line x1={leafX1} y1={leafY1} x2={leafX2} y2={leafY2} stroke={isSelected ? "#14532d" : "#78350f"} strokeWidth={0.16} />
                </>
              ) : (
                <>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colored ? "#bae6fd" : "#e4e4e7"} strokeWidth={wallFt * 0.9} />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isSelected ? "#14532d" : "#0284c7"} strokeWidth={0.09} />
                </>
              )}

              {isSelected && (
                <>
                  <circle cx={midX} cy={midY} r={0.42} fill="#14532d" stroke="#ffffff" strokeWidth={0.1} />
                  <g pointerEvents="none">
                    <rect x={midX - 1.9} y={midY - 1.5} width={3.8} height={0.95} rx={0.2} fill="#18181b" />
                    <text x={midX} y={midY - 0.85} textAnchor="middle" fontSize={0.52} fill="#ffffff" fontFamily="monospace">{formatFeetInches(op.offsetFt)}</text>
                  </g>
                </>
              )}
            </g>
          );
        })}

        {floor.rooms.map((room) => {
          const box = findRoomLabelPos(room, floor.furniture, placedLabels);
          placedLabels.push(box);
          const area = Math.round(room.width * room.length);
          const cx = box.x + box.w / 2;
          const cy = box.y + box.h / 2;

          return (
            <g key={`lbl_${room.id}`} pointerEvents="none">
              <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={0.35} fill="#ffffff" fillOpacity={0.94} stroke="#d4d4d8" strokeWidth={0.06} />
              <text x={cx} y={cy - 0.25} textAnchor="middle" fontSize={Math.min(0.75, box.w * 0.15)} fontWeight={600} fill="#18181b">{room.name}</text>
              <text x={cx} y={cy + 0.45} textAnchor="middle" fontSize={Math.min(0.58, box.w * 0.12)} fill="#52525b" fontFamily="monospace">{formatFeetInches(room.width)}×{formatFeetInches(room.length)} • {area}sf</text>
            </g>
          );
        })}
        {drag?.mode === "marquee" && (
          <rect
            x={Math.min(drag.startXFt, drag.curXFt)}
            y={Math.min(drag.startYFt, drag.curYFt)}
            width={Math.abs(drag.curXFt - drag.startXFt)}
            height={Math.abs(drag.curYFt - drag.startYFt)}
            fill="rgba(20, 83, 45, 0.08)"
            stroke="#14532d"
            strokeWidth={0.14}
            strokeDasharray="0.45 0.3"
            pointerEvents="none"
          />
        )}
      </svg>
    </div>
  );
}
