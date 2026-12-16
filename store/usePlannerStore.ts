import { create } from "zustand";
import {
  DesignData,
  DesignRecord,
  FloorData,
  FurnitureItem,
  Language,
  QualityTier,
  Room,
  Stair,
  StructureDetailsConfig,
  TimeOfDay,
  WallOpening,
} from "@/lib/types";
import { clampRoomToPlot, snapValue } from "@/lib/geometry";
import { DEFAULT_STRUCTURE_DETAILS, getFloorLabel } from "@/lib/constants";
import { buildRoomPreset } from "@/lib/roomPresets";

export type SelectedItem =
  | { kind: "room"; id: string }
  | { kind: "stair"; id: string }
  | { kind: "furniture"; id: string }
  | { kind: "opening"; id: string }
  | null;

export type SelectedEntry = Exclude<SelectedItem, null>;

export type Render2DMode = "colored" | "line";
export type Render3DMode = "realistic" | "wireframe" | "both";
export type CutawayAxis = "height" | "front";

interface PlannerState {
  design: DesignRecord | null;
  data: DesignData;
  activeFloorIndex: number;
  selected: SelectedItem;
  selectedItems: SelectedEntry[];
  viewMode: "2d" | "3d";
  render2DMode: Render2DMode;
  render3DMode: Render3DMode;
  showRoof3D: boolean;
  includeCommonObjects: boolean;
  showAllFloors3D: boolean;
  explodedGapFt: number;
  gridSnapFt: 0.5 | 1;
  lang: Language;
  saveStatus: "saved" | "saving" | "unsaved" | "error";
  sizeWarning: boolean;

  // V2 3D rendering & realism state
  timeOfDay: TimeOfDay;
  qualityTier: QualityTier;
  isMobileDevice: boolean;
  cutawayPct: number; // 100 = no cut, 0..99 slices roof/front wall
  cutawayAxis: CutawayAxis;

  // Floating Glass UI visibility
  uiLeftOpen: boolean;
  uiRightOpen: boolean;
  uiHidden: boolean;

  past: DesignData[];
  future: DesignData[];

  initDesign: (record: DesignRecord) => void;
  setViewMode: (mode: "2d" | "3d") => void;
  setRender2DMode: (mode: Render2DMode) => void;
  setRender3DMode: (mode: Render3DMode) => void;
  setShowRoof3D: (show: boolean) => void;
  setIncludeCommonObjects: (include: boolean) => void;
  setActiveFloor: (index: number) => void;
  setShowAllFloors3D: (show: boolean) => void;
  setExplodedGapFt: (gap: number) => void;
  setGridSnapFt: (snap: 0.5 | 1) => void;
  setLang: (lang: Language) => void;
  setSelected: (sel: SelectedItem) => void;
  setSelectedItems: (items: SelectedEntry[]) => void;
  toggleSelectItem: (item: SelectedEntry) => void;
  moveSelectedGroup: (args: {
    dx: number;
    dy: number;
    origRooms: Array<{ id: string; origX: number; origY: number }>;
    origStairs: Array<{ id: string; origX: number; origY: number }>;
    origFurn: Array<{ id: string; origX: number; origY: number }>;
  }) => void;
  nudgeSelectedItems: (dx: number, dy: number) => void;
  setSaveStatus: (status: "saved" | "saving" | "unsaved" | "error") => void;
  setSizeWarning: (warn: boolean) => void;
  updateDesignMeta: (partial: Partial<DesignRecord>) => void;

  setTimeOfDay: (tod: TimeOfDay) => void;
  setQualityTier: (q: QualityTier) => void;
  setCutawayPct: (pct: number) => void;
  setCutawayAxis: (axis: CutawayAxis) => void;
  setUiLeftOpen: (open: boolean) => void;
  setUiRightOpen: (open: boolean) => void;
  setUiHidden: (hidden: boolean) => void;
  updateDetails: (patch: Partial<StructureDetailsConfig>) => void;

  addFloor: (copyFromIndex?: number) => void;
  removeFloor: (floorIndex: number) => void;
  updateFloorSize: (
    floorIndex: number,
    patch: {
      floorWidth?: number;
      floorLength?: number;
      offsetX?: number;
      offsetY?: number;
    }
  ) => void;
  addRoom: (room: Omit<Room, "id">, withPreset?: boolean) => void;
  populateRoomPreset: (roomId: string) => void;
  updateRoom: (id: string, patch: Partial<Room>, pushHistory?: boolean) => void;
  deleteRoom: (id: string) => void;

  addStair: (stair: Omit<Stair, "id">) => void;
  updateStair: (id: string, patch: Partial<Stair>, pushHistory?: boolean) => void;
  deleteStair: (id: string) => void;

  addFurniture: (item: Omit<FurnitureItem, "id">) => void;
  updateFurniture: (
    id: string,
    patch: Partial<FurnitureItem>,
    pushHistory?: boolean
  ) => void;
  deleteFurniture: (id: string) => void;

  addOpening: (opening: Omit<WallOpening, "id">) => void;
  updateOpening: (
    id: string,
    patch: Partial<WallOpening>,
    pushHistory?: boolean
  ) => void;
  deleteOpening: (id: string) => void;

  rotateSelected: () => void;
  deleteSelected: () => void;
  pushSnapshot: () => void;
  undo: () => void;
  redo: () => void;
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function ensureFloors(record: DesignRecord): DesignData {
  const existing = record.data?.floors || [];
  const totalFloors = Math.max(record.floors || 1, existing.length);
  const floors: FloorData[] = Array.from({ length: totalFloors }, (_, i) => {
    const found = existing.find((f) => f.floorIndex === i);
    if (found) {
      return {
        floorIndex: i,
        name: found.name || getFloorLabel(i, "en"),
        floorWidth: found.floorWidth,
        floorLength: found.floorLength,
        offsetX: found.offsetX,
        offsetY: found.offsetY,
        rooms: found.rooms || [],
        stairs: found.stairs || [],
        furniture: found.furniture || [],
        openings: found.openings || [],
      };
    }
    return {
      floorIndex: i,
      name: getFloorLabel(i, "en"),
      rooms: [],
      stairs: [],
      furniture: [],
      openings: [],
    };
  });
  const rawDetails = record.data?.details;
  return {
    floors,
    notes: record.data?.notes ?? "",
    details: {
      ...DEFAULT_STRUCTURE_DETAILS,
      ...(rawDetails || {}),
      showBoundaryWall: rawDetails?.boundaryExplicit
        ? Boolean(rawDetails.showBoundaryWall)
        : false,
    },
  };
}

function mapActiveFloor(
  data: DesignData,
  floorIndex: number,
  fn: (floor: FloorData) => FloorData
): DesignData {
  return {
    ...data,
    floors: data.floors.map((f) => (f.floorIndex === floorIndex ? fn(f) : f)),
  };
}

export const usePlannerStore = create<PlannerState>((set, get) => ({
  design: null,
  data: { floors: [], details: { ...DEFAULT_STRUCTURE_DETAILS } },
  activeFloorIndex: 0,
  selected: null,
  selectedItems: [],
  viewMode: "2d",
  render2DMode: "colored",
  render3DMode: "realistic",
  showRoof3D: false,
  includeCommonObjects: true,
  showAllFloors3D: true,
  explodedGapFt: 0,
  gridSnapFt: 0.5,
  lang: "en",
  saveStatus: "saved",
  sizeWarning: false,

  timeOfDay: "noon",
  qualityTier: "medium",
  isMobileDevice: false,
  cutawayPct: 100,
  cutawayAxis: "height",
  uiLeftOpen: true,
  uiRightOpen: true,
  uiHidden: false,

  past: [],
  future: [],

  initDesign: (record) => {
    let saved2D: Render2DMode = "colored";
    let saved3D: Render3DMode = "realistic";
    let mobile = false;
    if (typeof window !== "undefined") {
      const m2 = window.localStorage.getItem("gp2_2d_mode");
      if (m2 === "colored" || m2 === "line") saved2D = m2;
      const m3 = window.localStorage.getItem("gp2_3d_mode");
      if (m3 === "realistic" || m3 === "wireframe" || m3 === "both") saved3D = m3;
      mobile =
        window.innerWidth < 768 ||
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    }
    set({
      design: record,
      data: ensureFloors(record),
      activeFloorIndex: 0,
      selected: null,
      selectedItems: [],
      render2DMode: saved2D,
      render3DMode: saved3D,
      isMobileDevice: mobile,
      qualityTier: mobile ? "low" : "medium",
      cutawayPct: 100,
      past: [],
      future: [],
      saveStatus: "saved",
      sizeWarning: false,
    });
  },

  setViewMode: (viewMode) => set({ viewMode }),
  setRender2DMode: (render2DMode) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("gp2_2d_mode", render2DMode);
    }
    set({ render2DMode });
  },
  setRender3DMode: (render3DMode) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("gp2_3d_mode", render3DMode);
    }
    set({ render3DMode });
  },
  setShowRoof3D: (showRoof3D) => set({ showRoof3D }),
  setIncludeCommonObjects: (includeCommonObjects) =>
    set({ includeCommonObjects }),
  setActiveFloor: (activeFloorIndex) =>
    set({ activeFloorIndex, selected: null, selectedItems: [] }),
  setShowAllFloors3D: (showAllFloors3D) => set({ showAllFloors3D }),
  setExplodedGapFt: (explodedGapFt) => set({ explodedGapFt }),
  setGridSnapFt: (gridSnapFt) => set({ gridSnapFt }),
  setLang: (lang) => set({ lang }),
  setUiLeftOpen: (uiLeftOpen) => set({ uiLeftOpen }),
  setUiRightOpen: (uiRightOpen) => set({ uiRightOpen }),
  setUiHidden: (uiHidden) => set({ uiHidden }),
  setSelected: (selected) =>
    set({ selected, selectedItems: selected ? [selected] : [] }),
  setSelectedItems: (items) => {
    const seen = new Set<string>();
    const deduped: SelectedEntry[] = [];
    for (const it of items) {
      const k = `${it.kind}:${it.id}`;
      if (!seen.has(k)) {
        seen.add(k);
        deduped.push(it);
      }
    }
    set({
      selectedItems: deduped,
      selected: deduped.length > 0 ? deduped[deduped.length - 1] : null,
    });
  },
  toggleSelectItem: (item) =>
    set((s) => {
      const exists = s.selectedItems.some(
        (x) => x.kind === item.kind && x.id === item.id
      );
      const next = exists
        ? s.selectedItems.filter(
            (x) => !(x.kind === item.kind && x.id === item.id)
          )
        : [...s.selectedItems, item];
      return {
        selectedItems: next,
        selected: next.length > 0 ? next[next.length - 1] : null,
      };
    }),
  moveSelectedGroup: ({ dx, dy, origRooms, origStairs, origFurn }) => {
    const s = get();
    if (!s.design) return;
    const plotW = Number(s.design.plotWidth) || 30;
    const plotL = Number(s.design.plotLength) || 40;
    const snapDx = snapValue(dx, s.gridSnapFt);
    const snapDy = snapValue(dy, s.gridSnapFt);

    set({
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => {
        const effW = f.floorWidth ?? plotW;
        const effL = f.floorLength ?? plotL;
        const effOx = f.offsetX ?? 0;
        const effOy = f.offsetY ?? 0;

        const roomOrigMap = new Map(origRooms.map((r) => [r.id, r]));
        const stairOrigMap = new Map(origStairs.map((st) => [st.id, st]));
        const furnOrigMap = new Map(origFurn.map((fn) => [fn.id, fn]));

        const movedRoomBounds: Array<{
          oldRoom: Room;
          dx: number;
          dy: number;
        }> = [];

        const nextRooms = f.rooms.map((r) => {
          const orig = roomOrigMap.get(r.id);
          if (!orig) return r;
          const nextRoom = clampRoomToPlot(
            { ...r, x: orig.origX + snapDx, y: orig.origY + snapDy },
            effW,
            effL,
            effOx,
            effOy
          );
          movedRoomBounds.push({
            oldRoom: r,
            dx: nextRoom.x - r.x,
            dy: nextRoom.y - r.y,
          });
          return nextRoom;
        });

        const nextStairs = f.stairs.map((st) => {
          const orig = stairOrigMap.get(st.id);
          if (!orig) return st;
          return {
            ...st,
            x: Math.max(effOx, Math.min(effOx + effW - 2, snapValue(orig.origX + dx, s.gridSnapFt))),
            y: Math.max(effOy, Math.min(effOy + effL - 2, snapValue(orig.origY + dy, s.gridSnapFt))),
          };
        });

        const nextFurn = f.furniture.map((fn) => {
          const orig = furnOrigMap.get(fn.id);
          if (orig) {
            return {
              ...fn,
              x: Math.max(effOx, Math.min(effOx + effW - 1, snapValue(orig.origX + dx, s.gridSnapFt))),
              y: Math.max(effOy, Math.min(effOy + effL - 1, snapValue(orig.origY + dy, s.gridSnapFt))),
            };
          }
          // Carry unselected interior furniture along with a moved selected room
          const cx = fn.x + fn.width / 2;
          const cy = fn.y + fn.length / 2;
          for (const mr of movedRoomBounds) {
            if (
              cx >= mr.oldRoom.x &&
              cx <= mr.oldRoom.x + mr.oldRoom.width &&
              cy >= mr.oldRoom.y &&
              cy <= mr.oldRoom.y + mr.oldRoom.length
            ) {
              return {
                ...fn,
                x: Math.round((fn.x + mr.dx) * 100) / 100,
                y: Math.round((fn.y + mr.dy) * 100) / 100,
              };
            }
          }
          return fn;
        });

        return {
          ...f,
          rooms: nextRooms,
          stairs: nextStairs,
          furniture: nextFurn,
        };
      }),
      saveStatus: "unsaved",
    });
  },
  nudgeSelectedItems: (dx, dy) => {
    const s = get();
    if (!s.design || s.selectedItems.length === 0) return;
    const floor = s.data.floors[s.activeFloorIndex];
    if (!floor) return;
    const selKeys = new Set(s.selectedItems.map((x) => `${x.kind}:${x.id}`));
    const origRooms = floor.rooms
      .filter((r) => selKeys.has(`room:${r.id}`))
      .map((r) => ({ id: r.id, origX: r.x, origY: r.y }));
    const origStairs = floor.stairs
      .filter((st) => selKeys.has(`stair:${st.id}`))
      .map((st) => ({ id: st.id, origX: st.x, origY: st.y }));
    const origFurn = floor.furniture
      .filter((fn) => selKeys.has(`furniture:${fn.id}`))
      .map((fn) => ({ id: fn.id, origX: fn.x, origY: fn.y }));
    s.pushSnapshot();
    s.moveSelectedGroup({ dx, dy, origRooms, origStairs, origFurn });
  },
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setSizeWarning: (sizeWarning) => set({ sizeWarning }),
  updateDesignMeta: (partial) =>
    set((s) => ({
      design: s.design ? { ...s.design, ...partial } : null,
    })),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setQualityTier: (qualityTier) => set({ qualityTier }),
  setCutawayPct: (cutawayPct) => set({ cutawayPct }),
  setCutawayAxis: (cutawayAxis) => set({ cutawayAxis }),
  updateDetails: (patch) =>
    set((s) => ({
      data: {
        ...s.data,
        details: {
          ...DEFAULT_STRUCTURE_DETAILS,
          ...(s.data.details || {}),
          ...patch,
          ...("showBoundaryWall" in patch ? { boundaryExplicit: true } : {}),
        },
      },
      saveStatus: "unsaved",
    })),

  pushSnapshot: () =>
    set((s) => ({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
    })),

  addFloor: (copyFromIndex) => {
    const s = get();
    if (!s.design || s.data.floors.length >= 15) return;
    const newIndex = s.data.floors.length;
    const sourceFloor =
      copyFromIndex !== undefined
        ? s.data.floors.find((f) => f.floorIndex === copyFromIndex)
        : undefined;

    let newFloor: FloorData;
    if (sourceFloor) {
      const roomIdMap = new Map<string, string>();
      const rooms = sourceFloor.rooms.map((r) => {
        const nextId = uid("rm");
        roomIdMap.set(r.id, nextId);
        return { ...r, id: nextId };
      });
      const furniture = sourceFloor.furniture.map((fn) => ({
        ...fn,
        id: uid("fn"),
      }));
      const stairs = sourceFloor.stairs.map((st) => ({
        ...st,
        id: uid("st"),
        connectFromFloor: newIndex,
        connectToFloor: newIndex + 1,
      }));
      const openings = sourceFloor.openings
        .filter((op) => roomIdMap.has(op.roomId))
        .map((op) => ({
          ...op,
          id: uid("op"),
          roomId: roomIdMap.get(op.roomId)!,
        }));

      newFloor = {
        floorIndex: newIndex,
        name: getFloorLabel(newIndex, "en"),
        floorWidth: sourceFloor.floorWidth,
        floorLength: sourceFloor.floorLength,
        offsetX: sourceFloor.offsetX,
        offsetY: sourceFloor.offsetY,
        rooms,
        stairs,
        furniture,
        openings,
      };
    } else {
      const prevFloor = s.data.floors[s.data.floors.length - 1];
      newFloor = {
        floorIndex: newIndex,
        name: getFloorLabel(newIndex, "en"),
        floorWidth: prevFloor?.floorWidth,
        floorLength: prevFloor?.floorLength,
        offsetX: prevFloor?.offsetX,
        offsetY: prevFloor?.offsetY,
        rooms: [],
        stairs: [],
        furniture: [],
        openings: [],
      };
    }

    const nextFloors = [...s.data.floors, newFloor];
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      design: { ...s.design, floors: nextFloors.length },
      data: { ...s.data, floors: nextFloors },
      activeFloorIndex: newIndex,
      selected: null,
      selectedItems: [],
      saveStatus: "unsaved",
    });
  },

  removeFloor: (floorIndex) => {
    const s = get();
    if (!s.design || floorIndex <= 0 || s.data.floors.length <= 1) return;
    const filtered = s.data.floors
      .filter((f) => f.floorIndex !== floorIndex)
      .map((f, idx) => ({
        ...f,
        floorIndex: idx,
        name: getFloorLabel(idx, "en"),
        stairs: f.stairs.map((st) => ({
          ...st,
          connectFromFloor: idx,
          connectToFloor: idx + 1,
        })),
      }));

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      design: { ...s.design, floors: filtered.length },
      data: { ...s.data, floors: filtered },
      activeFloorIndex: Math.min(s.activeFloorIndex, filtered.length - 1),
      selected: null,
      selectedItems: [],
      saveStatus: "unsaved",
    });
  },

  updateFloorSize: (floorIndex, patch) => {
    const s = get();
    if (!s.design) return;
    const plotW = Number(s.design.plotWidth) || 30;
    const plotL = Number(s.design.plotLength) || 40;

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, floorIndex, (f) => {
        const nextW =
          patch.floorWidth !== undefined
            ? Math.max(4, patch.floorWidth)
            : f.floorWidth;
        const nextL =
          patch.floorLength !== undefined
            ? Math.max(4, patch.floorLength)
            : f.floorLength;
        const nextOx = patch.offsetX !== undefined ? patch.offsetX : f.offsetX;
        const nextOy = patch.offsetY !== undefined ? patch.offsetY : f.offsetY;
        const effW = nextW ?? plotW;
        const effL = nextL ?? plotL;
        const effOx = nextOx ?? 0;
        const effOy = nextOy ?? 0;

        return {
          ...f,
          floorWidth: nextW,
          floorLength: nextL,
          offsetX: nextOx,
          offsetY: nextOy,
          rooms: f.rooms.map((r) =>
            clampRoomToPlot(r, effW, effL, effOx, effOy)
          ),
        };
      }),
      saveStatus: "unsaved",
    });
  },

  addRoom: (roomInput, withPreset) => {
    const s = get();
    if (!s.design) return;
    const id = uid("rm");
    const activeFloor = s.data.floors.find(
      (f) => f.floorIndex === s.activeFloorIndex
    );
    const sameTypeCount = activeFloor
      ? activeFloor.rooms.filter((r) => r.type === roomInput.type).length
      : 0;
    const baseName = roomInput.name.replace(/\s+\d+$/, "").trim();
    const numberedName =
      sameTypeCount > 0 ? `${baseName} ${sameTypeCount + 1}` : baseName;

    const effW = activeFloor?.floorWidth ?? Number(s.design.plotWidth);
    const effL = activeFloor?.floorLength ?? Number(s.design.plotLength);
    const effOx = activeFloor?.offsetX ?? 0;
    const effOy = activeFloor?.offsetY ?? 0;

    const newRoom = clampRoomToPlot(
      {
        ...roomInput,
        name: numberedName,
        id,
        x: snapValue(effOx + roomInput.x, s.gridSnapFt),
        y: snapValue(effOy + roomInput.y, s.gridSnapFt),
      },
      effW,
      effL,
      effOx,
      effOy
    );

    const shouldPopulate = withPreset ?? s.includeCommonObjects;
    const preset = shouldPopulate
      ? buildRoomPreset(newRoom, s.lang, s.activeFloorIndex)
      : { furniture: [], openings: [], stairs: [] };

    const newFurniture: FurnitureItem[] = preset.furniture.map((item) => ({
      ...item,
      id: uid("fn"),
    }));
    const newOpenings: WallOpening[] = preset.openings.map((op) => ({
      ...op,
      id: uid("op"),
    }));
    const newStairs: Stair[] = preset.stairs.map((st) => ({
      ...st,
      id: uid("st"),
    }));

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        rooms: [...f.rooms, newRoom],
        furniture: [...f.furniture, ...newFurniture],
        openings: [...f.openings, ...newOpenings],
        stairs: [...f.stairs, ...newStairs],
      })),
      selected: { kind: "room", id },
      selectedItems: [{ kind: "room", id }],
      saveStatus: "unsaved",
    });
  },

  populateRoomPreset: (roomId) => {
    const s = get();
    const floor = s.data.floors.find(
      (f) => f.floorIndex === s.activeFloorIndex
    );
    const room = floor?.rooms.find((r) => r.id === roomId);
    if (!room) return;

    const preset = buildRoomPreset(room, s.lang, s.activeFloorIndex);
    const newFurniture: FurnitureItem[] = preset.furniture.map((item) => ({
      ...item,
      id: uid("fn"),
    }));
    const newOpenings: WallOpening[] = preset.openings.map((op) => ({
      ...op,
      id: uid("op"),
    }));
    const newStairs: Stair[] = preset.stairs.map((st) => ({
      ...st,
      id: uid("st"),
    }));

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        furniture: [...f.furniture, ...newFurniture],
        openings: [...f.openings, ...newOpenings],
        stairs: [...f.stairs, ...newStairs],
      })),
      saveStatus: "unsaved",
    });
  },

  updateRoom: (id, patch, pushHistory = false) => {
    const s = get();
    if (!s.design) return;
    const plotW = Number(s.design.plotWidth);
    const plotL = Number(s.design.plotLength);
    const isMoveOnly =
      (patch.x !== undefined || patch.y !== undefined) &&
      patch.width === undefined &&
      patch.length === undefined;

    set({
      past: pushHistory
        ? [...s.past.slice(-39), structuredClone(s.data)]
        : s.past,
      future: pushHistory ? [] : s.future,
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => {
        const oldRoom = f.rooms.find((r) => r.id === id);
        if (!oldRoom) return f;
        const effW = f.floorWidth ?? plotW;
        const effL = f.floorLength ?? plotL;
        const effOx = f.offsetX ?? 0;
        const effOy = f.offsetY ?? 0;
        const nextRoom = clampRoomToPlot(
          { ...oldRoom, ...patch },
          effW,
          effL,
          effOx,
          effOy
        );
        const dx = isMoveOnly ? nextRoom.x - oldRoom.x : 0;
        const dy = isMoveOnly ? nextRoom.y - oldRoom.y : 0;

        return {
          ...f,
          rooms: f.rooms.map((r) => (r.id === id ? nextRoom : r)),
          furniture:
            dx === 0 && dy === 0
              ? f.furniture
              : f.furniture.map((item) => {
                  const cx = item.x + item.width / 2;
                  const cy = item.y + item.length / 2;
                  const inside =
                    cx >= oldRoom.x &&
                    cx <= oldRoom.x + oldRoom.width &&
                    cy >= oldRoom.y &&
                    cy <= oldRoom.y + oldRoom.length;
                  if (!inside) return item;
                  return {
                    ...item,
                    x: Math.round((item.x + dx) * 100) / 100,
                    y: Math.round((item.y + dy) * 100) / 100,
                  };
                }),
        };
      }),
      saveStatus: "unsaved",
    });
  },

  deleteRoom: (id) => {
    const s = get();
    const nextItems = s.selectedItems.filter(
      (x) => !(x.kind === "room" && x.id === id)
    );
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        rooms: f.rooms.filter((r) => r.id !== id),
        openings: f.openings.filter((o) => o.roomId !== id),
      })),
      selectedItems: nextItems,
      selected: nextItems.length > 0 ? nextItems[nextItems.length - 1] : null,
      saveStatus: "unsaved",
    });
  },

  addStair: (stairInput) => {
    const s = get();
    const id = uid("st");
    const stair: Stair = {
      ...stairInput,
      id,
      x: snapValue(stairInput.x, s.gridSnapFt),
      y: snapValue(stairInput.y, s.gridSnapFt),
    };
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        stairs: [...f.stairs, stair],
      })),
      selected: { kind: "stair", id },
      selectedItems: [{ kind: "stair", id }],
      saveStatus: "unsaved",
    });
  },

  updateStair: (id, patch, pushHistory = false) => {
    const s = get();
    set({
      past: pushHistory
        ? [...s.past.slice(-39), structuredClone(s.data)]
        : s.past,
      future: pushHistory ? [] : s.future,
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        stairs: f.stairs.map((st) => (st.id === id ? { ...st, ...patch } : st)),
      })),
      saveStatus: "unsaved",
    });
  },

  deleteStair: (id) => {
    const s = get();
    const nextItems = s.selectedItems.filter(
      (x) => !(x.kind === "stair" && x.id === id)
    );
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        stairs: f.stairs.filter((st) => st.id !== id),
      })),
      selectedItems: nextItems,
      selected: nextItems.length > 0 ? nextItems[nextItems.length - 1] : null,
      saveStatus: "unsaved",
    });
  },

  addFurniture: (itemInput) => {
    const s = get();
    const id = uid("fn");
    const item: FurnitureItem = {
      ...itemInput,
      id,
      x: snapValue(itemInput.x, s.gridSnapFt),
      y: snapValue(itemInput.y, s.gridSnapFt),
    };
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        furniture: [...f.furniture, item],
      })),
      selected: { kind: "furniture", id },
      selectedItems: [{ kind: "furniture", id }],
      saveStatus: "unsaved",
    });
  },

  updateFurniture: (id, patch, pushHistory = false) => {
    const s = get();
    set({
      past: pushHistory
        ? [...s.past.slice(-39), structuredClone(s.data)]
        : s.past,
      future: pushHistory ? [] : s.future,
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        furniture: f.furniture.map((fn) =>
          fn.id === id ? { ...fn, ...patch } : fn
        ),
      })),
      saveStatus: "unsaved",
    });
  },

  deleteFurniture: (id) => {
    const s = get();
    const nextItems = s.selectedItems.filter(
      (x) => !(x.kind === "furniture" && x.id === id)
    );
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        furniture: f.furniture.filter((fn) => fn.id !== id),
      })),
      selectedItems: nextItems,
      selected: nextItems.length > 0 ? nextItems[nextItems.length - 1] : null,
      saveStatus: "unsaved",
    });
  },

  addOpening: (openingInput) => {
    const s = get();
    const id = uid("op");
    const opening: WallOpening = { ...openingInput, id };
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        openings: [...f.openings, opening],
      })),
      selected: { kind: "opening", id },
      selectedItems: [{ kind: "opening", id }],
      saveStatus: "unsaved",
    });
  },

  updateOpening: (id, patch, pushHistory = false) => {
    const s = get();
    set({
      past: pushHistory
        ? [...s.past.slice(-39), structuredClone(s.data)]
        : s.past,
      future: pushHistory ? [] : s.future,
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        openings: f.openings.map((o) =>
          o.id === id ? { ...o, ...patch } : o
        ),
      })),
      saveStatus: "unsaved",
    });
  },

  deleteOpening: (id) => {
    const s = get();
    const nextItems = s.selectedItems.filter(
      (x) => !(x.kind === "opening" && x.id === id)
    );
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        openings: f.openings.filter((o) => o.id !== id),
      })),
      selectedItems: nextItems,
      selected: nextItems.length > 0 ? nextItems[nextItems.length - 1] : null,
      saveStatus: "unsaved",
    });
  },

  rotateSelected: () => {
    const s = get();
    const items = s.selectedItems.length > 0 ? s.selectedItems : s.selected ? [s.selected] : [];
    if (items.length === 0 || !s.design) return;
    const plotW = Number(s.design.plotWidth) || 30;
    const plotL = Number(s.design.plotLength) || 40;

    if (items.length === 1) {
      const only = items[0];
      const floor = s.data.floors[s.activeFloorIndex];
      if (!floor) return;
      if (only.kind === "room") {
        const r = floor.rooms.find((rm) => rm.id === only.id);
        if (!r) return;
        s.updateRoom(r.id, { width: r.length, length: r.width, rotation: ((r.rotation + 90) % 360) as 0 | 90 | 180 | 270 }, true);
        return;
      }
      if (only.kind === "furniture") {
        const fn = floor.furniture.find((f) => f.id === only.id);
        if (!fn) return;
        s.updateFurniture(fn.id, { width: fn.length, length: fn.width, rotation: ((fn.rotation + 90) % 360) as 0 | 90 | 180 | 270 }, true);
        return;
      }
      if (only.kind === "stair") {
        const st = floor.stairs.find((x) => x.id === only.id);
        if (!st) return;
        const dirs: ("north" | "east" | "south" | "west")[] = ["north", "east", "south", "west"];
        s.updateStair(st.id, { direction: dirs[(dirs.indexOf(st.direction) + 1) % 4] }, true);
        return;
      }
      if (only.kind === "opening") {
        const op = floor.openings.find((o) => o.id === only.id);
        if (!op) return;
        const dirs: ("north" | "east" | "south" | "west")[] = ["north", "east", "south", "west"];
        s.updateOpening(op.id, { wall: dirs[(dirs.indexOf(op.wall) + 1) % 4] }, true);
        return;
      }
    }

    const roomIds = new Set(items.filter((x) => x.kind === "room").map((x) => x.id));
    const stairIds = new Set(items.filter((x) => x.kind === "stair").map((x) => x.id));
    const furnIds = new Set(items.filter((x) => x.kind === "furniture").map((x) => x.id));
    const openingIds = new Set(items.filter((x) => x.kind === "opening").map((x) => x.id));
    const dirs: ("north" | "east" | "south" | "west")[] = ["north", "east", "south", "west"];

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => {
        const effW = f.floorWidth ?? plotW;
        const effL = f.floorLength ?? plotL;
        const effOx = f.offsetX ?? 0;
        const effOy = f.offsetY ?? 0;
        return {
          ...f,
          rooms: f.rooms.map((r) =>
            roomIds.has(r.id)
              ? clampRoomToPlot(
                  { ...r, width: r.length, length: r.width, rotation: ((r.rotation + 90) % 360) as 0 | 90 | 180 | 270 },
                  effW,
                  effL,
                  effOx,
                  effOy
                )
              : r
          ),
          stairs: f.stairs.map((st) =>
            stairIds.has(st.id)
              ? { ...st, direction: dirs[(dirs.indexOf(st.direction) + 1) % 4] }
              : st
          ),
          furniture: f.furniture.map((fn) =>
            furnIds.has(fn.id)
              ? { ...fn, width: fn.length, length: fn.width, rotation: ((fn.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
              : fn
          ),
          openings: f.openings.map((op) =>
            openingIds.has(op.id)
              ? { ...op, wall: dirs[(dirs.indexOf(op.wall) + 1) % 4] }
              : op
          ),
        };
      }),
      saveStatus: "unsaved",
    });
  },

  deleteSelected: () => {
    const s = get();
    const items = s.selectedItems.length > 0 ? s.selectedItems : s.selected ? [s.selected] : [];
    if (items.length === 0) return;

    const roomIds = new Set(items.filter((x) => x.kind === "room").map((x) => x.id));
    const stairIds = new Set(items.filter((x) => x.kind === "stair").map((x) => x.id));
    const furnIds = new Set(items.filter((x) => x.kind === "furniture").map((x) => x.id));
    const openingIds = new Set(items.filter((x) => x.kind === "opening").map((x) => x.id));

    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        rooms: f.rooms.filter((r) => !roomIds.has(r.id)),
        stairs: f.stairs.filter((st) => !stairIds.has(st.id)),
        furniture: f.furniture.filter((fn) => !furnIds.has(fn.id)),
        openings: f.openings.filter(
          (o) => !openingIds.has(o.id) && !roomIds.has(o.roomId)
        ),
      })),
      selected: null,
      selectedItems: [],
      saveStatus: "unsaved",
    });
  },

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return s;
      const previous = s.past[s.past.length - 1];
      return {
        past: s.past.slice(0, -1),
        future: [structuredClone(s.data), ...s.future],
        design: s.design ? { ...s.design, floors: previous.floors.length } : null,
        data: previous,
        activeFloorIndex: Math.min(s.activeFloorIndex, previous.floors.length - 1),
        selected: null,
        selectedItems: [],
        saveStatus: "unsaved",
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      return {
        past: [...s.past, structuredClone(s.data)],
        future: s.future.slice(1),
        design: s.design ? { ...s.design, floors: next.floors.length } : null,
        data: next,
        activeFloorIndex: Math.min(s.activeFloorIndex, next.floors.length - 1),
        selected: null,
        selectedItems: [],
        saveStatus: "unsaved",
      };
    }),
}));
