import { FloorData, Room, Stair } from "./types";

export function snapValue(val: number, gridFt: number): number {
  if (gridFt <= 0) return val;
  return Math.round(val / gridFt) * gridFt;
}

export function clampRoomToPlot(
  room: Room,
  plotWidth: number,
  plotLength: number,
  minX = 0,
  minY = 0
): Room {
  const w = Math.min(Math.max(2, room.width), plotWidth);
  const l = Math.min(Math.max(2, room.length), plotLength);
  const x = Math.max(minX, Math.min(room.x, minX + plotWidth - w));
  const y = Math.max(minY, Math.min(room.y, minY + plotLength - l));
  return { ...room, width: w, length: l, x, y };
}

export function roomsOverlap(a: Room, b: Room): boolean {
  const eps = 0.05;
  return (
    a.x < b.x + b.width - eps &&
    a.x + a.width > b.x + eps &&
    a.y < b.y + b.length - eps &&
    a.y + a.length > b.y + eps
  );
}

export function findOverlappingRoomIds(rooms: Room[]): Set<string> {
  const overlapping = new Set<string>();
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (roomsOverlap(rooms[i], rooms[j])) {
        overlapping.add(rooms[i].id);
        overlapping.add(rooms[j].id);
      }
    }
  }
  return overlapping;
}

export function computeStairMetrics(stair: Stair, floorHeightFt: number) {
  const totalHeightIn = floorHeightFt * 12;
  const riserIn = Math.max(5, Math.min(9, stair.riserHeightIn || 6.5));
  const treadIn = Math.max(8, Math.min(14, stair.treadDepthIn || 10));
  const numRisers = Math.max(4, Math.ceil(totalHeightIn / riserIn));
  const actualRiserFt = floorHeightFt / numRisers;
  const treadFt = treadIn / 12;
  const numTreads = Math.max(3, numRisers - 1);

  let rawWidth = stair.width;
  let rawLength = numTreads * treadFt;

  if (stair.type === "l_shape") {
    const half = Math.ceil(numTreads / 2);
    rawWidth = stair.width + half * treadFt;
    rawLength = stair.width + half * treadFt;
  } else if (stair.type === "u_shape") {
    const half = Math.ceil(numTreads / 2);
    rawWidth = stair.width * 2 + 0.5;
    rawLength = stair.width + half * treadFt;
  }

  const rotDeg =
    stair.direction === "east"
      ? 90
      : stair.direction === "south"
      ? 180
      : stair.direction === "west"
      ? 270
      : 0;

  const isRotatedSide = stair.direction === "east" || stair.direction === "west";
  const boxWidth = isRotatedSide ? rawLength : rawWidth;
  const boxLength = isRotatedSide ? rawWidth : rawLength;

  return {
    numRisers,
    numTreads,
    actualRiserFt,
    treadFt,
    rawWidth: Math.round(rawWidth * 100) / 100,
    rawLength: Math.round(rawLength * 100) / 100,
    boxWidth: Math.round(boxWidth * 100) / 100,
    boxLength: Math.round(boxLength * 100) / 100,
    rotDeg,
  };
}

export function computeFloorAreaSqFt(floor: FloorData): number {
  return floor.rooms.reduce((sum, r) => sum + r.width * r.length, 0);
}
