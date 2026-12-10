import {
  FurnitureItem,
  FurnitureType,
  Language,
  Room,
  Stair,
  WallOpening,
} from "./types";
import { FURNITURE_LIBRARY } from "./constants";
import { round2 } from "./units";

export interface RoomPresetResult {
  furniture: Omit<FurnitureItem, "id">[];
  openings: Omit<WallOpening, "id">[];
  stairs: Omit<Stair, "id">[];
}

function furnLabel(type: FurnitureType, lang: Language): string {
  const tmpl = FURNITURE_LIBRARY.find((f) => f.type === type);
  if (!tmpl) return type;
  return lang === "bn" ? tmpl.bn : tmpl.en;
}

function makeItem(
  room: Room,
  type: FurnitureType,
  lang: Language,
  rx: number,
  ry: number,
  w: number,
  l: number,
  h?: number
): Omit<FurnitureItem, "id"> {
  const tmpl = FURNITURE_LIBRARY.find((f) => f.type === type);
  const clampedW = round2(Math.max(0.8, Math.min(w, room.width - 0.6)));
  const clampedL = round2(Math.max(0.8, Math.min(l, room.length - 0.6)));
  const clampedRx = Math.max(0.3, Math.min(rx, room.width - clampedW - 0.3));
  const clampedRy = Math.max(0.3, Math.min(ry, room.length - clampedL - 0.3));

  return {
    type,
    label: furnLabel(type, lang),
    x: round2(room.x + clampedRx),
    y: round2(room.y + clampedRy),
    width: clampedW,
    length: clampedL,
    height: h ?? tmpl?.defaultHeight ?? 2.5,
    rotation: 0,
  };
}

export function buildRoomPreset(
  room: Room,
  lang: Language,
  floorIndex: number
): RoomPresetResult {
  const furniture: Omit<FurnitureItem, "id">[] = [];
  const openings: Omit<WallOpening, "id">[] = [];
  const stairs: Omit<Stair, "id">[] = [];

  const w = room.width;
  const l = room.length;

  switch (room.type) {
    case "bedroom": {
      furniture.push(
        makeItem(room, "bed_double", lang, (w - Math.min(6, w * 0.55)) / 2, 0.5, Math.min(6, w * 0.55), Math.min(6.5, l * 0.54)),
        makeItem(room, "wardrobe", lang, 0.4, l - 2.6, Math.min(4.5, w * 0.38), 1.8),
        makeItem(room, "study_table", lang, w - 4.2, l - 2.6, Math.min(3.6, w * 0.32), 1.8),
        makeItem(room, "ceiling_fan", lang, w / 2 - 2, l / 2 - 2, 4, 4),
        makeItem(room, "split_ac", lang, (w - 3.2) / 2, 0.3, 3.2, 0.9)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: round2(Math.max(0.5, w * 0.45)), widthFt: Math.min(3, w * 0.4), heightFt: 7, sillFt: 0 },
        { roomId: room.id, wall: "north", type: "window", offsetFt: round2(Math.max(0.5, w * 0.3)), widthFt: Math.min(4, w * 0.45), heightFt: 4, sillFt: 3 }
      );
      break;
    }

    case "master_bedroom": {
      furniture.push(
        makeItem(room, "bed_double", lang, (w - Math.min(6, w * 0.5)) / 2, 0.5, Math.min(6, w * 0.5), Math.min(6.5, l * 0.54)),
        makeItem(room, "wardrobe", lang, 0.4, 0.5, Math.min(2.2, w * 0.2), Math.min(5, l * 0.45)),
        makeItem(room, "sofa", lang, w - 5.2, l - 3, Math.min(4.6, w * 0.36), 2.4),
        makeItem(room, "study_table", lang, 0.5, l - 2.6, Math.min(3.8, w * 0.32), 1.8),
        makeItem(room, "ceiling_fan", lang, w / 2 - 2, l / 2 - 2, 4, 4),
        makeItem(room, "split_ac", lang, (w - 3.2) / 2, 0.3, 3.2, 0.9)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: round2(Math.max(0.5, w * 0.35)), widthFt: Math.min(3.2, w * 0.4), heightFt: 7, sillFt: 0 },
        { roomId: room.id, wall: "east", type: "window", offsetFt: round2(Math.max(0.5, l * 0.25)), widthFt: Math.min(4.5, l * 0.45), heightFt: 4, sillFt: 3 }
      );
      break;
    }

    case "drawing": {
      furniture.push(
        makeItem(room, "sofa", lang, (w - Math.min(6.5, w * 0.55)) / 2, 0.6, Math.min(6.5, w * 0.55), 2.8),
        makeItem(room, "coffee_table", lang, (w - 3.5) / 2, l * 0.42, Math.min(3.5, w * 0.3), 2),
        makeItem(room, "tv_unit", lang, (w - Math.min(5, w * 0.42)) / 2, l - 2, Math.min(5, w * 0.42), 1.5),
        makeItem(room, "ceiling_fan", lang, w / 2 - 2, l / 2 - 2, 4, 4)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: 0.8, widthFt: Math.min(3.5, w * 0.4), heightFt: 7, sillFt: 0 },
        { roomId: room.id, wall: "north", type: "window", offsetFt: round2(Math.max(0.5, w * 0.3)), widthFt: Math.min(5, w * 0.5), heightFt: 4.5, sillFt: 2.5 }
      );
      break;
    }

    case "dining": {
      furniture.push(
        makeItem(room, "dining_table", lang, (w - Math.min(5.5, w * 0.5)) / 2, (l - Math.min(3.8, l * 0.42)) / 2, Math.min(5.5, w * 0.5), Math.min(3.8, l * 0.42)),
        makeItem(room, "sink", lang, 0.5, 0.5, 2.4, 1.6),
        makeItem(room, "ceiling_fan", lang, w / 2 - 2, l / 2 - 2, 4, 4)
      );
      openings.push(
        { roomId: room.id, wall: "east", type: "window", offsetFt: round2(Math.max(0.5, l * 0.3)), widthFt: Math.min(4, l * 0.45), heightFt: 4, sillFt: 3 }
      );
      break;
    }

    case "kitchen": {
      furniture.push(
        makeItem(room, "kitchen_counter", lang, 0.4, 0.4, Math.max(4, w - 0.8), 2),
        makeItem(room, "fridge", lang, w - 2.9, l - 3, 2.4, 2.4)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: 0.5, widthFt: Math.min(2.8, w * 0.4), heightFt: 7, sillFt: 0 },
        { roomId: room.id, wall: "north", type: "window", offsetFt: round2(Math.max(0.5, w * 0.3)), widthFt: Math.min(3.5, w * 0.45), heightFt: 3.5, sillFt: 3.5 }
      );
      break;
    }

    case "bathroom": {
      furniture.push(
        makeItem(room, "commode", lang, 0.4, 0.4, 1.7, 2.2),
        makeItem(room, "sink", lang, w - 2.6, 0.4, 2.1, 1.5),
        makeItem(room, "shower", lang, 0.4, l - 3.2, Math.min(2.8, w * 0.55), Math.min(2.8, l * 0.42))
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: round2(Math.max(0.4, w - 3)), widthFt: Math.min(2.5, w * 0.55), heightFt: 7, sillFt: 0 }
      );
      break;
    }

    case "veranda": {
      furniture.push(
        makeItem(room, "sofa", lang, 0.5, 0.5, Math.min(4.5, w * 0.5), Math.min(2.2, l - 0.8)),
        makeItem(room, "coffee_table", lang, Math.min(w - 2.5, 5.5), 0.6, 2, Math.min(2, l - 1))
      );
      break;
    }

    case "staircase": {
      stairs.push({
        type: w >= 7 ? "u_shape" : "straight",
        x: round2(room.x + 0.5),
        y: round2(room.y + 0.8),
        width: round2(Math.max(2.8, Math.min(3.5, (w - 1.5) / (w >= 7 ? 2 : 1)))),
        riserHeightIn: 6.5,
        treadDepthIn: 10,
        direction: "north",
        connectFromFloor: floorIndex,
        connectToFloor: floorIndex + 1,
      });
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: 0.5, widthFt: Math.min(3, w * 0.45), heightFt: 7, sillFt: 0 }
      );
      break;
    }

    case "prayer": {
      furniture.push(
        makeItem(room, "prayer_mat", lang, (w - 2.5) / 2, 0.8, 2.5, Math.min(4, l * 0.55)),
        makeItem(room, "book_rack", lang, 0.4, l - 1.8, Math.min(3, w * 0.45), 1.2)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: 0.5, widthFt: Math.min(2.8, w * 0.45), heightFt: 7, sillFt: 0 }
      );
      break;
    }

    case "store": {
      furniture.push(
        makeItem(room, "book_rack", lang, 0.4, 0.4, Math.max(3, w - 0.8), 1.4)
      );
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: 0.5, widthFt: Math.min(2.8, w * 0.45), heightFt: 7, sillFt: 0 }
      );
      break;
    }

    case "corridor": {
      furniture.push(
        makeItem(room, "shoe_rack", lang, 0.4, 0.5, Math.min(1.2, w - 0.6), Math.min(3, l * 0.4))
      );
      break;
    }

    case "garage": {
      furniture.push(
        makeItem(room, "car", lang, (w - Math.min(6, w * 0.6)) / 2, (l - Math.min(13, l * 0.75)) / 2, Math.min(6, w * 0.6), Math.min(13, l * 0.75))
      );
      break;
    }

    case "lift": {
      openings.push(
        { roomId: room.id, wall: "south", type: "door", offsetFt: round2(Math.max(0.5, (w - 3) / 2)), widthFt: Math.min(3, w * 0.6), heightFt: 7, sillFt: 0 }
      );
      break;
    }
  }

  return { furniture, openings, stairs };
}
