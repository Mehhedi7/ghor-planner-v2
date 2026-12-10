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

export type Render2DMode = "colored" | "line";
export type Render3DMode = "realistic" | "wireframe" | "both";
export type CutawayAxis = "height" | "front";

interface PlannerState {
  design: DesignRecord | null;
  data: DesignData;
  activeFloorIndex: number;
  selected: SelectedItem;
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
  setSaveStatus: (status: "saved" | "saving" | "unsaved" | "error") => void;
  setSizeWarning: (warn: boolean) => void;
  updateDesignMeta: (partial: Partial<DesignRecord>) => void;

  setTimeOfDay: (tod: TimeOfDay) => void;
  setQualityTier: (q: QualityTier) => void;
  setCutawayPct: (pct: number) => void;
  setCutawayAxis: (axis: CutawayAxis) => void;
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
  return {
    floors,
    notes: record.data?.notes ?? "",
    details: { ...DEFAULT_STRUCTURE_DETAILS, ...(record.data?.details || {}) },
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
    set({ activeFloorIndex, selected: null }),
  setShowAllFloors3D: (showAllFloors3D) => set({ showAllFloors3D }),
  setExplodedGapFt: (explodedGapFt) => set({ explodedGapFt }),
  setGridSnapFt: (gridSnapFt) => set({ gridSnapFt }),
  setLang: (lang) => set({ lang }),
  setSelected: (selected) => set({ selected }),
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
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        rooms: f.rooms.filter((r) => r.id !== id),
        openings: f.openings.filter((o) => o.roomId !== id),
      })),
      selected: s.selected?.id === id ? null : s.selected,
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
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        stairs: f.stairs.filter((st) => st.id !== id),
      })),
      selected: s.selected?.id === id ? null : s.selected,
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
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        furniture: f.furniture.filter((fn) => fn.id !== id),
      })),
      selected: s.selected?.id === id ? null : s.selected,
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
    set({
      past: [...s.past.slice(-39), structuredClone(s.data)],
      future: [],
      data: mapActiveFloor(s.data, s.activeFloorIndex, (f) => ({
        ...f,
        openings: f.openings.filter((o) => o.id !== id),
      })),
      selected: s.selected?.id === id ? null : s.selected,
      saveStatus: "unsaved",
    });
  },

  rotateSelected: () => {
    const s = get();
    if (!s.selected) return;
    const floor = s.data.floors[s.activeFloorIndex];
    if (!floor) return;

    if (s.selected.kind === "room") {
      const r = floor.rooms.find((rm) => rm.id === s.selected?.id);
      if (!r) return;
      s.updateRoom(
        r.id,
        {
          width: r.length,
          length: r.width,
          rotation: ((r.rotation + 90) % 360) as 0 | 90 | 180 | 270,
        },
        true
      );
    } else if (s.selected.kind === "furniture") {
      const fn = floor.furniture.find((f) => f.id === s.selected?.id);
      if (!fn) return;
      s.updateFurniture(
        fn.id,
        {
          width: fn.length,
          length: fn.width,
          rotation: ((fn.rotation + 90) % 360) as 0 | 90 | 180 | 270,
        },
        true
      );
    } else if (s.selected.kind === "stair") {
      const st = floor.stairs.find((x) => x.id === s.selected?.id);
      if (!st) return;
      const dirs: ("north" | "east" | "south" | "west")[] = [
        "north",
        "east",
        "south",
        "west",
      ];
      const next = dirs[(dirs.indexOf(st.direction) + 1) % 4];
      s.updateStair(st.id, { direction: next }, true);
    } else if (s.selected.kind === "opening") {
      const op = floor.openings.find((o) => o.id === s.selected?.id);
      if (!op) return;
      const dirs: ("north" | "east" | "south" | "west")[] = [
        "north",
        "east",
        "south",
        "west",
      ];
      const next = dirs[(dirs.indexOf(op.wall) + 1) % 4];
      s.updateOpening(op.id, { wall: next }, true);
    }
  },

  deleteSelected: () => {
    const s = get();
    if (!s.selected) return;
    if (s.selected.kind === "room") s.deleteRoom(s.selected.id);
    if (s.selected.kind === "stair") s.deleteStair(s.selected.id);
    if (s.selected.kind === "furniture") s.deleteFurniture(s.selected.id);
    if (s.selected.kind === "opening") s.deleteOpening(s.selected.id);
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
        saveStatus: "unsaved",
      };
    }),
}));
