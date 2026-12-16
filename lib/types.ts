export type PlotUnit = "feet" | "katha" | "decimal" | "sqft";
export type Language = "en" | "bn";

export type RoomType =
  | "bedroom"
  | "master_bedroom"
  | "drawing"
  | "dining"
  | "kitchen"
  | "bathroom"
  | "veranda"
  | "staircase"
  | "prayer"
  | "store"
  | "corridor"
  | "garage"
  | "lift";

export interface Room {
  id: string;
  type: RoomType;
  name: string;
  x: number;
  y: number;
  width: number;
  length: number;
  rotation: 0 | 90 | 180 | 270;
}

export type StairType = "straight" | "l_shape" | "u_shape";
export type CardinalDirection = "north" | "east" | "south" | "west";

export interface Stair {
  id: string;
  type: StairType;
  x: number;
  y: number;
  width: number;
  riserHeightIn: number;
  treadDepthIn: number;
  direction: CardinalDirection;
  connectFromFloor: number;
  connectToFloor: number;
}

export type FurnitureType =
  | "dining_table"
  | "bed_single"
  | "bed_double"
  | "sofa"
  | "coffee_table"
  | "tv_unit"
  | "wardrobe"
  | "kitchen_counter"
  | "fridge"
  | "sink"
  | "commode"
  | "shower"
  | "study_table"
  | "ceiling_fan"
  | "split_ac"
  | "shoe_rack"
  | "prayer_mat"
  | "book_rack"
  | "car";

export interface FurnitureItem {
  id: string;
  type: FurnitureType;
  label: string;
  x: number;
  y: number;
  width: number;
  length: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
}

export type OpeningType = "door" | "window";

export interface WallOpening {
  id: string;
  roomId: string;
  wall: CardinalDirection;
  type: OpeningType;
  offsetFt: number;
  widthFt: number;
  heightFt: number;
  sillFt: number;
  swingOut?: boolean;
  hingeEnd?: boolean;
}

export interface FloorData {
  floorIndex: number;
  name: string;
  floorWidth?: number;
  floorLength?: number;
  offsetX?: number;
  offsetY?: number;
  rooms: Room[];
  stairs: Stair[];
  furniture: FurnitureItem[];
  openings: WallOpening[];
}

export type ExteriorPaintId =
  | "off_white"
  | "cream"
  | "light_yellow"
  | "light_green"
  | "terracotta"
  | "gray";

export type WindowGrillPattern = "none" | "grid" | "vertical" | "diamond";
export type VerandaRailingStyle = "ms_pipe" | "grille";
export type TimeOfDay = "morning" | "noon" | "golden_hour" | "evening" | "night";
export type QualityTier = "low" | "medium" | "high";

export interface StructureDetailsConfig {
  exteriorColor: ExteriorPaintId;
  windowGrillPattern: WindowGrillPattern;
  verandaRailingStyle: VerandaRailingStyle;
  showColumns: boolean;
  showParapet: boolean;
  showRooftopExtras: boolean;
  showChajja: boolean;
  showBoundaryWall: boolean;
  boundaryExplicit?: boolean;
  showTrees: boolean;
  showRoad: boolean;
  showElectrical?: boolean;
}

export interface DesignData {
  floors: FloorData[];
  notes?: string;
  details?: StructureDetailsConfig;
}

export interface DesignRecord {
  id: string;
  userId: string;
  name: string;
  plotLength: number;
  plotWidth: number;
  unit: PlotUnit;
  floors: number;
  floorHeight: number;
  wallThickness: number;
  futureFoundation: boolean;
  data: DesignData;
  shareEnabled: boolean;
  shareSlug: string | null;
  createdAt: string; // ISO string normalized from Firestore Timestamp
  updatedAt: string; // ISO string normalized from Firestore Timestamp
}
