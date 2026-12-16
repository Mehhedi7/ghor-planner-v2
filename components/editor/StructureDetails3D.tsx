"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Edges } from "@react-three/drei";
import { computeStairMetrics } from "@/lib/geometry";
import { isExteriorRoomWall } from "@/lib/pbrMaterials";
import {
  FloorData,
  Room,
  StructureDetailsConfig,
  VerandaRailingStyle,
  WindowGrillPattern,
} from "@/lib/types";

function collectColumnPositions(
  floor: FloorData,
  plotW: number,
  plotL: number
): Array<[number, number]> {
  const candidates: Array<[number, number]> = [];
  const fW = floor.floorWidth ?? plotW;
  const fL = floor.floorLength ?? plotL;
  const fOx = floor.offsetX ?? 0;
  const fOy = floor.offsetY ?? 0;

  // Main structural floor perimeter corners + mid-span points if > 16 ft
  const xs = [fOx, fOx + fW];
  if (fW > 18) xs.splice(1, 0, fOx + fW / 2);
  const ys = [fOy, fOy + fL];
  if (fL > 18) ys.splice(1, 0, fOy + fL / 2);
  xs.forEach((x) => ys.forEach((y) => candidates.push([x, y])));

  // Room structural corners
  floor.rooms.forEach((r) => {
    candidates.push(
      [r.x, r.y],
      [r.x + r.width, r.y],
      [r.x, r.y + r.length],
      [r.x + r.width, r.y + r.length]
    );
  });

  // Merge columns within 1.4 ft so corners don't double up
  const merged: Array<[number, number]> = [];
  for (const [cx, cy] of candidates) {
    if (!merged.some(([mx, my]) => Math.hypot(mx - cx, my - cy) < 1.4)) {
      merged.push([cx, cy]);
    }
  }
  return merged;
}

function WindowGrillMesh({
  pattern,
  horiz,
  width,
  height,
  pos,
  showSolid,
  clipPlanes,
}: {
  pattern: WindowGrillPattern;
  horiz: boolean;
  width: number;
  height: number;
  pos: [number, number, number];
  showSolid: boolean;
  clipPlanes: THREE.Plane[];
}) {
  if (pattern === "none") return null;
  const bars: Array<{
    key: string;
    offset: [number, number, number];
    size: [number, number, number];
    rotZ?: number;
  }> = [];

  const barT = 0.045;
  const innerW = Math.max(0.4, width - 0.2);
  const innerH = Math.max(0.4, height - 0.2);

  if (pattern === "vertical" || pattern === "grid") {
    const cols = Math.max(2, Math.floor(innerW / 0.55));
    for (let i = 1; i < cols; i++) {
      const along = -innerW / 2 + (innerW * i) / cols;
      bars.push({
        key: `v_${i}`,
        offset: horiz ? [along, 0, 0] : [0, 0, along],
        size: [barT, innerH, barT],
      });
    }
  }

  if (pattern === "grid") {
    const rows = Math.max(2, Math.floor(innerH / 0.8));
    for (let r = 1; r < rows; r++) {
      const dy = -innerH / 2 + (innerH * r) / rows;
      bars.push({
        key: `h_${r}`,
        offset: [0, dy, 0],
        size: horiz ? [innerW, barT, barT] : [barT, barT, innerW],
      });
    }
  }

  if (pattern === "diamond") {
    const diagLen = Math.min(innerW, innerH) * 0.95;
    const count = Math.max(2, Math.floor(innerW / 1.1));
    for (let i = 0; i < count; i++) {
      const along = -innerW / 2 + ((i + 0.5) * innerW) / count;
      bars.push({
        key: `d1_${i}`,
        offset: horiz ? [along, 0, 0] : [0, 0, along],
        size: horiz ? [barT, diagLen, barT] : [barT, diagLen, barT],
        rotZ: Math.PI / 5,
      });
      bars.push({
        key: `d2_${i}`,
        offset: horiz ? [along, 0, 0] : [0, 0, along],
        size: horiz ? [barT, diagLen, barT] : [barT, diagLen, barT],
        rotZ: -Math.PI / 5,
      });
    }
  }

  return (
    <group position={pos}>
      {bars.map((b) => (
        <mesh
          key={b.key}
          position={b.offset}
          rotation={[
            !horiz && b.rotZ ? b.rotZ : 0,
            0,
            horiz && b.rotZ ? b.rotZ : 0,
          ]}
        >
          <boxGeometry args={b.size} />
          <meshStandardMaterial
            color={showSolid ? "#252b32" : "#52525b"}
            metalness={0.76}
            roughness={0.34}
            clippingPlanes={clipPlanes}
          />
        </mesh>
      ))}
    </group>
  );
}

function VerandaRailingMesh({
  room,
  allRooms,
  style,
  plotW,
  plotL,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  room: Room;
  allRooms: Room[];
  style: VerandaRailingStyle;
  plotW: number;
  plotL: number;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const dirs: Array<{
    dir: "north" | "south" | "west" | "east";
    len: number;
    horiz: boolean;
    cx: number;
    cz: number;
  }> = [
    {
      dir: "north",
      len: room.width,
      horiz: true,
      cx: room.x + room.width / 2 - plotW / 2,
      cz: room.y - plotL / 2 + 0.22,
    },
    {
      dir: "south",
      len: room.width,
      horiz: true,
      cx: room.x + room.width / 2 - plotW / 2,
      cz: room.y + room.length - plotL / 2 - 0.22,
    },
    {
      dir: "west",
      len: room.length,
      horiz: false,
      cx: room.x - plotW / 2 + 0.22,
      cz: room.y + room.length / 2 - plotL / 2,
    },
    {
      dir: "east",
      len: room.length,
      horiz: false,
      cx: room.x + room.width - plotW / 2 - 0.22,
      cz: room.y + room.length / 2 - plotL / 2,
    },
  ];

  return (
    <>
      {dirs.map((d) => {
        if (!isExteriorRoomWall(room, d.dir, allRooms)) return null;
        const postCount = Math.max(2, Math.floor(d.len / 2.2) + 1);
        const railColor = style === "ms_pipe" ? "#2d343d" : "#22272e";
        const balusterCount =
          style === "grille"
            ? Math.max(4, Math.floor(d.len / 0.6))
            : Math.max(2, Math.floor(d.len / 3));

        return (
          <group key={`vrail_${room.id}_${d.dir}`} position={[d.cx, 1.1, d.cz]}>
            {/* Top handrail */}
            <mesh position={[0, 2.35, 0]} castShadow={showSolid}>
              <boxGeometry
                args={d.horiz ? [d.len, 0.14, 0.16] : [0.16, 0.14, d.len]}
              />
              <meshStandardMaterial
                color={showSolid ? "#5c4028" : "#ffffff"}
                roughness={0.55}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>

            {/* Horizontal pipes (MS Pipe style) or top/bottom bars (Grille) */}
            {(style === "ms_pipe" ? [0.65, 1.25, 1.85] : [0.3, 2.05]).map(
              (ry, rIdx) => (
                <mesh key={`hrail_${rIdx}`} position={[0, ry, 0]}>
                  <boxGeometry
                    args={
                      d.horiz ? [d.len, 0.06, 0.06] : [0.06, 0.06, d.len]
                    }
                  />
                  <meshStandardMaterial
                    color={showSolid ? railColor : "#52525b"}
                    metalness={0.75}
                    roughness={0.3}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              )
            )}

            {/* Vertical posts / balusters */}
            {Array.from({ length: style === "grille" ? balusterCount : postCount }, (_, i) => {
              const total = style === "grille" ? balusterCount : postCount;
              const along = -d.len / 2 + 0.15 + ((d.len - 0.3) * i) / Math.max(1, total - 1);
              return (
                <mesh
                  key={`vp_${i}`}
                  position={d.horiz ? [along, 1.18, 0] : [0, 1.18, along]}
                >
                  <boxGeometry
                    args={[
                      style === "grille" ? 0.05 : 0.1,
                      2.35,
                      style === "grille" ? 0.05 : 0.1,
                    ]}
                  />
                  <meshStandardMaterial
                    color={showSolid ? "#272d35" : "#52525b"}
                    metalness={0.74}
                    roughness={0.32}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </>
  );
}

export function FloorStructureDetails3D({
  floor,
  floorH,
  wallThickFt,
  plotW,
  plotL,
  details,
  exteriorHex,
  isTopFloor,
  showRoof,
  futureFoundation,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  floor: FloorData;
  floorH: number;
  wallThickFt: number;
  plotW: number;
  plotL: number;
  details: StructureDetailsConfig;
  exteriorHex: string;
  isTopFloor: boolean;
  showRoof: boolean;
  futureFoundation: boolean;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const fW = floor.floorWidth ?? plotW;
  const fL = floor.floorLength ?? plotL;
  const fOx = floor.offsetX ?? 0;
  const fOy = floor.offsetY ?? 0;

  const columns = useMemo(
    () => collectColumnPositions(floor, plotW, plotL),
    [floor, plotW, plotL]
  );

  // Exterior chajjas & window grills
  const openingExtras = useMemo(() => {
    const out: Array<{
      id: string;
      type: "door" | "window";
      cx: number;
      cz: number;
      horiz: boolean;
      width: number;
      chajjaY: number;
      winCenterY: number;
      winH: number;
      outDirX: number;
      outDirZ: number;
    }> = [];

    for (const op of floor.openings) {
      const room = floor.rooms.find((r) => r.id === op.roomId);
      if (!room) continue;
      if (!isExteriorRoomWall(room, op.wall, floor.rooms)) continue;

      const sill =
        op.type === "door"
          ? 0
          : Math.max(0, Math.min(floorH - 1, op.sillFt || 2.5));
      const opH = Math.max(
        1.5,
        Math.min(
          floorH - sill - 0.2,
          op.heightFt || (op.type === "door" ? 7 : 4.5)
        )
      );

      let cx = 0;
      let cz = 0;
      let horiz = true;
      let outDirX = 0;
      let outDirZ = 0;

      if (op.wall === "north") {
        cx = room.x + op.offsetFt + op.widthFt / 2 - plotW / 2;
        cz = room.y - plotL / 2 + wallThickFt / 2;
        horiz = true;
        outDirZ = -1;
      } else if (op.wall === "south") {
        cx = room.x + op.offsetFt + op.widthFt / 2 - plotW / 2;
        cz = room.y + room.length - plotL / 2 - wallThickFt / 2;
        horiz = true;
        outDirZ = 1;
      } else if (op.wall === "west") {
        cx = room.x - plotW / 2 + wallThickFt / 2;
        cz = room.y + op.offsetFt + op.widthFt / 2 - plotL / 2;
        horiz = false;
        outDirX = -1;
      } else {
        cx = room.x + room.width - plotW / 2 - wallThickFt / 2;
        cz = room.y + op.offsetFt + op.widthFt / 2 - plotL / 2;
        horiz = false;
        outDirX = 1;
      }

      out.push({
        id: op.id,
        type: op.type,
        cx,
        cz,
        horiz,
        width: op.widthFt,
        chajjaY: sill + opH + 0.16,
        winCenterY: sill + opH / 2,
        winH: opH,
        outDirX,
        outDirZ,
      });
    }
    return out;
  }, [floor.openings, floor.rooms, floorH, plotW, plotL, wallThickFt]);

  // Rooftop stair headroom placement
  const stairRoomPos = useMemo(() => {
    const firstStair = floor.stairs[0];
    if (firstStair) {
      const m = computeStairMetrics(firstStair, floorH);
      return {
        x: firstStair.x + m.boxWidth / 2 - plotW / 2,
        z: firstStair.y + m.boxLength / 2 - plotL / 2,
        w: Math.max(7, Math.min(11, m.boxWidth + 1.5)),
        l: Math.max(8, Math.min(12, m.boxLength + 1.5)),
      };
    }
    return {
      x: fOx + fW * 0.25 - plotW / 2,
      z: fOy + fL * 0.25 - plotL / 2,
      w: Math.min(9, fW * 0.3),
      l: Math.min(11, fL * 0.3),
    };
  }, [floor.stairs, floorH, plotW, plotL, fOx, fOy, fW, fL]);

  return (
    <group>
      {/* 1. RCC Columns + Slim Overhead Beams */}
      {details.showColumns && (
        <group>
          {columns.map(([x, y], idx) => {
            const wx = x - plotW / 2;
            const wz = y - plotL / 2;
            return (
              <group key={`col_${idx}`}>
                <mesh
                  position={[wx, floorH / 2, wz]}
                  castShadow={showSolid}
                  receiveShadow={showSolid}
                >
                  <boxGeometry args={[0.85, floorH, 0.85]} />
                  <meshStandardMaterial
                    color={showSolid ? exteriorHex : "#ffffff"}
                    roughness={0.84}
                    polygonOffset={showEdges}
                    polygonOffsetFactor={1}
                    clippingPlanes={clipPlanes}
                    clipShadows
                  />
                  {showEdges && <Edges color="#18181b" threshold={15} />}
                </mesh>

                {/* Exposed vertical steel extension rods on top columns if futureFoundation is enabled */}
                {futureFoundation && isTopFloor && (
                  <group
                    position={[
                      wx,
                      floorH + (showRoof ? 0.5 : 0.1),
                      wz,
                    ]}
                  >
                    {[
                      [-0.22, -0.22],
                      [0.22, -0.22],
                      [-0.22, 0.22],
                      [0.22, 0.22],
                    ].map(([rx, rz], rIdx) => (
                      <mesh
                        key={`rebar_${rIdx}`}
                        position={[rx, 1.2, rz]}
                        castShadow={showSolid}
                      >
                        <cylinderGeometry args={[0.032, 0.032, 2.4, 6]} />
                        <meshStandardMaterial
                          color="#57534e"
                          metalness={0.82}
                          roughness={0.42}
                          clippingPlanes={clipPlanes}
                        />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            );
          })}

          {/* Slim Perimeter Roof Beams */}
          {[
            {
              key: "bm_n",
              pos: [fOx + fW / 2 - plotW / 2, floorH - 0.35, fOy - plotL / 2] as [number, number, number],
              size: [fW, 0.7, 0.65] as [number, number, number],
            },
            {
              key: "bm_s",
              pos: [fOx + fW / 2 - plotW / 2, floorH - 0.35, fOy + fL - plotL / 2] as [number, number, number],
              size: [fW, 0.7, 0.65] as [number, number, number],
            },
            {
              key: "bm_w",
              pos: [fOx - plotW / 2, floorH - 0.35, fOy + fL / 2 - plotL / 2] as [number, number, number],
              size: [0.65, 0.7, fL] as [number, number, number],
            },
            {
              key: "bm_e",
              pos: [fOx + fW - plotW / 2, floorH - 0.35, fOy + fL / 2 - plotL / 2] as [number, number, number],
              size: [0.65, 0.7, fL] as [number, number, number],
            },
          ].map((bm) => (
            <mesh
              key={bm.key}
              position={bm.pos}
              castShadow={showSolid}
              receiveShadow={showSolid}
            >
              <boxGeometry args={bm.size} />
              <meshStandardMaterial
                color={showSolid ? exteriorHex : "#ffffff"}
                roughness={0.85}
                polygonOffset={showEdges}
                polygonOffsetFactor={1}
                clippingPlanes={clipPlanes}
                clipShadows
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          ))}
        </group>
      )}

      {/* 2. Exterior Chajja (Sunshade) & Window Grills */}
      {openingExtras.map((ext) => (
        <group key={`opx_${ext.id}`}>
          {details.showChajja && (
            <group
              position={[
                ext.cx + ext.outDirX * 0.85,
                ext.chajjaY,
                ext.cz + ext.outDirZ * 0.85,
              ]}
            >
              <mesh castShadow={showSolid} receiveShadow={showSolid}>
                <boxGeometry
                  args={
                    ext.horiz
                      ? [ext.width + 0.9, 0.22, 1.5]
                      : [1.5, 0.22, ext.width + 0.9]
                  }
                />
                <meshStandardMaterial
                  color={showSolid ? "#e5e1d8" : "#ffffff"}
                  roughness={0.88}
                  polygonOffset={showEdges}
                  polygonOffsetFactor={1}
                  clippingPlanes={clipPlanes}
                  clipShadows
                />
                {showEdges && <Edges color="#18181b" threshold={15} />}
              </mesh>
            </group>
          )}

          {ext.type === "window" && details.windowGrillPattern !== "none" && (
            <WindowGrillMesh
              pattern={details.windowGrillPattern}
              horiz={ext.horiz}
              width={ext.width}
              height={ext.winH}
              pos={[
                ext.cx + ext.outDirX * 0.08,
                ext.winCenterY,
                ext.cz + ext.outDirZ * 0.08,
              ]}
              showSolid={showSolid}
              clipPlanes={clipPlanes}
            />
          )}
        </group>
      ))}

      {/* 3. Veranda Railings on exterior balcony walls */}
      {floor.rooms
        .filter((r) => r.type === "veranda")
        .map((r) => (
          <VerandaRailingMesh
            key={`vr_${r.id}`}
            room={r}
            allRooms={floor.rooms}
            style={details.verandaRailingStyle}
            plotW={plotW}
            plotL={plotL}
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
        ))}

      {/* 4. 3 ft Roof Parapet Wall + Cap */}
      {isTopFloor && showRoof && details.showParapet && (
        <group position={[0, floorH + 0.44, 0]}>
          {[
            {
              key: "para_n",
              pos: [fOx + fW / 2 - plotW / 2, 1.5, fOy - plotL / 2 + 0.1] as [number, number, number],
              size: [fW + 0.6, 3.0, 0.42] as [number, number, number],
              capSize: [fW + 0.72, 0.18, 0.56] as [number, number, number],
            },
            {
              key: "para_s",
              pos: [fOx + fW / 2 - plotW / 2, 1.5, fOy + fL - plotL / 2 - 0.1] as [number, number, number],
              size: [fW + 0.6, 3.0, 0.42] as [number, number, number],
              capSize: [fW + 0.72, 0.18, 0.56] as [number, number, number],
            },
            {
              key: "para_w",
              pos: [fOx - plotW / 2 + 0.1, 1.5, fOy + fL / 2 - plotL / 2] as [number, number, number],
              size: [0.42, 3.0, fL + 0.6] as [number, number, number],
              capSize: [0.56, 0.18, fL + 0.72] as [number, number, number],
            },
            {
              key: "para_e",
              pos: [fOx + fW - plotW / 2 - 0.1, 1.5, fOy + fL / 2 - plotL / 2] as [number, number, number],
              size: [0.42, 3.0, fL + 0.6] as [number, number, number],
              capSize: [0.56, 0.18, fL + 0.72] as [number, number, number],
            },
          ].map((pw) => (
            <group key={pw.key}>
              <mesh
                position={pw.pos}
                castShadow={showSolid}
                receiveShadow={showSolid}
              >
                <boxGeometry args={pw.size} />
                <meshStandardMaterial
                  color={showSolid ? exteriorHex : "#ffffff"}
                  roughness={0.86}
                  polygonOffset={showEdges}
                  polygonOffsetFactor={1}
                  clippingPlanes={clipPlanes}
                  clipShadows
                />
                {showEdges && <Edges color="#18181b" threshold={15} />}
              </mesh>
              {/* Darker Parapet Coping Cap */}
              <mesh
                position={[pw.pos[0], 3.09, pw.pos[2]]}
                castShadow={showSolid}
                receiveShadow={showSolid}
              >
                <boxGeometry args={pw.capSize} />
                <meshStandardMaterial
                  color={showSolid ? "#5c6066" : "#ffffff"}
                  roughness={0.82}
                  polygonOffset={showEdges}
                  polygonOffsetFactor={1}
                  clippingPlanes={clipPlanes}
                  clipShadows
                />
                {showEdges && <Edges color="#18181b" threshold={15} />}
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 5. Rooftop Extras: Stair Headroom (সিঁড়ি ঘর), Round Water Tank on Stand, Clothesline Posts */}
      {isTopFloor && showRoof && details.showRooftopExtras && (
        <group position={[0, floorH + 0.44, 0]}>
          {/* Stair headroom (Mumty room) */}
          <group position={[stairRoomPos.x, 4.0, stairRoomPos.z]}>
            <mesh castShadow={showSolid} receiveShadow={showSolid}>
              <boxGeometry args={[stairRoomPos.w, 8.0, stairRoomPos.l]} />
              <meshStandardMaterial
                color={showSolid ? exteriorHex : "#ffffff"}
                roughness={0.86}
                polygonOffset={showEdges}
                polygonOffsetFactor={1}
                clippingPlanes={clipPlanes}
                clipShadows
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
            {/* Headroom roof slab */}
            <mesh position={[0, 4.18, 0]} castShadow={showSolid}>
              <boxGeometry args={[stairRoomPos.w + 0.8, 0.36, stairRoomPos.l + 0.8]} />
              <meshStandardMaterial
                color={showSolid ? "#8c9197" : "#ffffff"}
                roughness={0.9}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
            {/* Overhead Water Tank on 4-leg stand */}
            <group position={[0, 4.35, 0]}>
              {[
                [-1.3, -1.3],
                [1.3, -1.3],
                [-1.3, 1.3],
                [1.3, 1.3],
              ].map(([lx, lz], lIdx) => (
                <mesh key={`leg_${lIdx}`} position={[lx, 1.1, lz]} castShadow={showSolid}>
                  <boxGeometry args={[0.25, 2.2, 0.25]} />
                  <meshStandardMaterial
                    color={showSolid ? "#64748b" : "#ffffff"}
                    metalness={0.4}
                    roughness={0.5}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              ))}
              {/* Stand platform */}
              <mesh position={[0, 2.25, 0]}>
                <boxGeometry args={[3.2, 0.2, 3.2]} />
                <meshStandardMaterial
                  color={showSolid ? "#64748b" : "#ffffff"}
                  clippingPlanes={clipPlanes}
                />
              </mesh>
              {/* Classic black/dark round Bangladeshi rooftop tank */}
              <mesh position={[0, 4.35, 0]} castShadow={showSolid}>
                <cylinderGeometry args={[1.65, 1.7, 4.0, 20]} />
                <meshStandardMaterial
                  color={showSolid ? "#27272a" : "#ffffff"}
                  roughness={0.45}
                  metalness={0.12}
                  clippingPlanes={clipPlanes}
                />
                {showEdges && <Edges color="#18181b" threshold={20} />}
              </mesh>
              <mesh position={[0, 6.45, 0]}>
                <cylinderGeometry args={[0.7, 0.7, 0.25, 14]} />
                <meshStandardMaterial
                  color={showSolid ? "#14532d" : "#ffffff"}
                  roughness={0.4}
                  clippingPlanes={clipPlanes}
                />
              </mesh>
            </group>
          </group>

          {/* Clothesline Steel T-posts & wires */}
          <group
            position={[
              fOx + fW * 0.72 - plotW / 2,
              0,
              fOy + fL * 0.65 - plotL / 2,
            ]}
          >
            {[-4, 4].map((offsetZ, pIdx) => (
              <group key={`cp_${pIdx}`} position={[0, 0, offsetZ]}>
                <mesh position={[0, 2.8, 0]} castShadow={showSolid}>
                  <cylinderGeometry args={[0.08, 0.08, 5.6, 8]} />
                  <meshStandardMaterial
                    color="#52525b"
                    metalness={0.75}
                    roughness={0.35}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
                <mesh position={[0, 5.55, 0]}>
                  <boxGeometry args={[3.0, 0.1, 0.1]} />
                  <meshStandardMaterial
                    color="#52525b"
                    metalness={0.75}
                    roughness={0.35}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              </group>
            ))}
            {[-1.1, 0, 1.1].map((wx, wIdx) => (
              <mesh key={`wire_${wIdx}`} position={[wx, 5.5, 0]}>
                <boxGeometry args={[0.03, 0.03, 8.0]} />
                <meshStandardMaterial color="#94a3b8" clippingPlanes={clipPlanes} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* 6. Ceiling Fans, Lights & Wall Electrical Switchboards visible on Cutaway / Open Roof */}
      {details.showElectrical !== false &&
        (!showRoof || clipPlanes.length > 0) &&
        showSolid && (
          <group>
            {floor.rooms
              .filter(
                (r) =>
                  r.width >= 6 &&
                  r.length >= 6 &&
                  r.type !== "bathroom" &&
                  r.type !== "staircase" &&
                  r.type !== "lift"
              )
              .map((r) => {
                const rx = r.x + r.width / 2 - plotW / 2;
                const rz = r.y + r.length / 2 - plotL / 2;
                const swX = r.x + 1.4 - plotW / 2;
                const swZ = r.y + wallThickFt + 0.04 - plotL / 2;
                return (
                  <group key={`elec_${r.id}`}>
                    {(r.type === "bedroom" ||
                      r.type === "master_bedroom" ||
                      r.type === "drawing" ||
                      r.type === "dining") && (
                      <group position={[rx, floorH - 1.15, rz]}>
                        <mesh position={[0, 0.55, 0]}>
                          <cylinderGeometry args={[0.06, 0.06, 1.1, 8]} />
                          <meshStandardMaterial
                            color="#e5e7eb"
                            metalness={0.5}
                            roughness={0.3}
                            clippingPlanes={clipPlanes}
                          />
                        </mesh>
                        <mesh>
                          <cylinderGeometry args={[0.38, 0.42, 0.22, 12]} />
                          <meshStandardMaterial
                            color="#f4f4f5"
                            roughness={0.28}
                            metalness={0.25}
                            clippingPlanes={clipPlanes}
                          />
                        </mesh>
                        {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang, bIdx) => (
                          <group key={`fb_${bIdx}`} rotation={[0, ang, 0]}>
                            <mesh position={[1.1, 0.02, 0]} rotation={[0.12, 0, 0]}>
                              <boxGeometry args={[1.85, 0.035, 0.36]} />
                              <meshStandardMaterial
                                color="#fafafa"
                                roughness={0.35}
                                clippingPlanes={clipPlanes}
                              />
                            </mesh>
                          </group>
                        ))}
                      </group>
                    )}

                    <mesh position={[rx + 1.6, floorH - 0.15, rz]}>
                      <boxGeometry args={[1.8, 0.12, 0.18]} />
                      <meshStandardMaterial
                        color="#ffffff"
                        emissive="#fff6e0"
                        emissiveIntensity={0.45}
                        clippingPlanes={clipPlanes}
                      />
                    </mesh>

                    <group position={[swX, 4.2, swZ]}>
                      <mesh>
                        <boxGeometry args={[0.72, 0.44, 0.06]} />
                        <meshStandardMaterial
                          color="#f8fafc"
                          roughness={0.25}
                          clippingPlanes={clipPlanes}
                        />
                      </mesh>
                      <mesh position={[0, 0, 0.035]}>
                        <boxGeometry args={[0.48, 0.2, 0.02]} />
                        <meshStandardMaterial
                          color="#cbd5e1"
                          roughness={0.4}
                          clippingPlanes={clipPlanes}
                        />
                      </mesh>
                    </group>
                  </group>
                );
              })}
          </group>
        )}
    </group>
  );
}

function LowPolyTree({
  position,
  scale = 1,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  position: [number, number, number];
  scale?: number;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 2.4, 0]} castShadow={showSolid}>
        <cylinderGeometry args={[0.32, 0.48, 4.8, 7]} />
        <meshStandardMaterial
          color={showSolid ? "#6b4f3a" : "#ffffff"}
          roughness={0.92}
          clippingPlanes={clipPlanes}
        />
        {showEdges && <Edges color="#27272a" threshold={15} />}
      </mesh>
      <mesh position={[0, 6.0, 0]} castShadow={showSolid} receiveShadow={showSolid}>
        <dodecahedronGeometry args={[2.5, 1]} />
        <meshStandardMaterial
          color={showSolid ? "#4b7b43" : "#ffffff"}
          roughness={0.85}
          flatShading
          clippingPlanes={clipPlanes}
        />
        {showEdges && <Edges color="#14532d" threshold={25} />}
      </mesh>
      <mesh position={[1.2, 5.0, 0.8]} castShadow={showSolid}>
        <dodecahedronGeometry args={[1.65, 1]} />
        <meshStandardMaterial
          color={showSolid ? "#5c8c50" : "#ffffff"}
          roughness={0.85}
          flatShading
          clippingPlanes={clipPlanes}
        />
      </mesh>
    </group>
  );
}

function StylizedCar({
  position,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  position: [number, number, number];
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  return (
    <group position={position}>
      {/* Chassis */}
      <mesh position={[0, 1.35, 0]} castShadow={showSolid} receiveShadow={showSolid}>
        <boxGeometry args={[5.6, 1.5, 12.6]} />
        <meshStandardMaterial
          color={showSolid ? "#6d7f91" : "#ffffff"}
          roughness={0.35}
          metalness={0.4}
          clippingPlanes={clipPlanes}
        />
        {showEdges && <Edges color="#18181b" threshold={15} />}
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 2.65, -0.5]} castShadow={showSolid}>
        <boxGeometry args={[4.8, 1.35, 6.2]} />
        <meshStandardMaterial
          color={showSolid ? "#475569" : "#ffffff"}
          roughness={0.25}
          metalness={0.35}
          clippingPlanes={clipPlanes}
        />
        {showEdges && <Edges color="#18181b" threshold={15} />}
      </mesh>
      {/* Wheels */}
      {[
        [-2.75, 0.75, 3.8],
        [2.75, 0.75, 3.8],
        [-2.75, 0.75, -3.8],
        [2.75, 0.75, -3.8],
      ].map(([wx, wy, wz], idx) => (
        <mesh
          key={`wheel_${idx}`}
          position={[wx, wy, wz]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow={showSolid}
        >
          <cylinderGeometry args={[0.85, 0.85, 0.65, 12]} />
          <meshStandardMaterial
            color="#27272a"
            roughness={0.8}
            clippingPlanes={clipPlanes}
          />
        </mesh>
      ))}
    </group>
  );
}

export interface SiteBounds3D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function SiteContext3D({
  plotW,
  plotL,
  bounds,
  groundFloor,
  details,
  exteriorHex,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  plotW: number;
  plotL: number;
  bounds?: SiteBounds3D;
  groundFloor?: FloorData;
  details: StructureDetailsConfig;
  exteriorHex: string;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const envMinX = bounds?.minX ?? -plotW / 2;
  const envMaxX = bounds?.maxX ?? plotW / 2;
  const envMinZ = bounds?.minZ ?? -plotL / 2;
  const envMaxZ = bounds?.maxZ ?? plotL / 2;

  const marginSide = 4.5;
  const frontYard = 9.5;
  const wallN = envMinZ - marginSide;
  const wallS = envMaxZ + frontYard;
  const wallW = envMinX - marginSide;
  const wallE = envMaxX + marginSide;
  const totalSpanW = wallE - wallW;
  const totalSpanL = wallS - wallN;
  const centerX = (wallW + wallE) / 2;
  const centerZ = (wallN + wallS) / 2;
  const yardCenterZ = envMaxZ + frontYard / 2;

  const gateWidth = Math.min(11, Math.max(7, totalSpanW * 0.28));
  const sideFrontLen = Math.max(2, (totalSpanW - gateWidth) / 2);
  const roadWidth = totalSpanW + 24;
  const dashHalfCount = Math.max(2, Math.floor((roadWidth / 2 - 4) / 8));
  const dashXs = Array.from(
    { length: dashHalfCount * 2 + 1 },
    (_, i) => (i - dashHalfCount) * 8
  );

  const garageRoom = groundFloor?.rooms.find((r) => r.type === "garage");
  const hasPlacedCar = groundFloor?.furniture.some((f) => f.type === "car");

  return (
    <group>
      {/* Compound Boundary Wall + Gate + Front Yard + Driveway */}
      {details.showBoundaryWall && (
        <group>
          {/* Green Front Yard grass */}
          {showSolid && (
            <mesh
              position={[centerX, -0.03, yardCenterZ]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[totalSpanW, frontYard]} />
              <meshStandardMaterial
                color="#8aa875"
                roughness={0.95}
                clippingPlanes={clipPlanes}
              />
            </mesh>
          )}

          {/* Paved Driveway strip leading to main gate */}
          <mesh
            position={[centerX, -0.015, yardCenterZ + 0.5]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow={showSolid}
          >
            <planeGeometry args={[gateWidth + 1.2, frontYard + 2]} />
            <meshStandardMaterial
              color={showSolid ? "#9e9589" : "#ffffff"}
              roughness={0.9}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#52525b" threshold={15} />}
          </mesh>

          {/* Back, West, East boundary walls */}
          <mesh position={[centerX, 2.75, wallN]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[totalSpanW + 0.5, 5.5, 0.55]} />
            <meshStandardMaterial
              color={showSolid ? exteriorHex : "#ffffff"}
              roughness={0.88}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>
          <mesh position={[wallW, 2.75, centerZ]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[0.55, 5.5, totalSpanL]} />
            <meshStandardMaterial
              color={showSolid ? exteriorHex : "#ffffff"}
              roughness={0.88}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>
          <mesh position={[wallE, 2.75, centerZ]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[0.55, 5.5, totalSpanL]} />
            <meshStandardMaterial
              color={showSolid ? exteriorHex : "#ffffff"}
              roughness={0.88}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>

          {/* South front boundary walls flanking the gate */}
          <mesh
            position={[wallW + sideFrontLen / 2, 2.75, wallS]}
            castShadow={showSolid}
            receiveShadow={showSolid}
          >
            <boxGeometry args={[sideFrontLen, 5.5, 0.55]} />
            <meshStandardMaterial
              color={showSolid ? exteriorHex : "#ffffff"}
              roughness={0.88}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>
          <mesh
            position={[wallE - sideFrontLen / 2, 2.75, wallS]}
            castShadow={showSolid}
            receiveShadow={showSolid}
          >
            <boxGeometry args={[sideFrontLen, 5.5, 0.55]} />
            <meshStandardMaterial
              color={showSolid ? exteriorHex : "#ffffff"}
              roughness={0.88}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>

          {/* Gate Pillars + Sliding Steel Main Gate */}
          {[centerX - gateWidth / 2, centerX + gateWidth / 2].map((gx, idx) => (
            <mesh key={`gp_${idx}`} position={[gx, 3.25, wallS]} castShadow={showSolid}>
              <boxGeometry args={[1.1, 6.5, 1.1]} />
              <meshStandardMaterial
                color={showSolid ? "#78716c" : "#ffffff"}
                roughness={0.8}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          ))}
          <mesh position={[centerX, 2.6, wallS]} castShadow={showSolid}>
            <boxGeometry args={[gateWidth - 0.8, 5.0, 0.22]} />
            <meshStandardMaterial
              color={showSolid ? "#334155" : "#ffffff"}
              metalness={0.65}
              roughness={0.35}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>
        </group>
      )}

      {/* Clean Paved Entrance Walkway when Boundary Wall is off and Road is visible */}
      {!details.showBoundaryWall && details.showRoad && (
        <mesh
          position={[centerX, -0.015, (envMaxZ + wallS + 1.4) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow={showSolid}
        >
          <planeGeometry args={[Math.min(10, Math.max(5.5, totalSpanW * 0.22)), Math.max(4, wallS + 1.8 - envMaxZ)]} />
          <meshStandardMaterial
            color={showSolid ? "#b5ada0" : "#ffffff"}
            roughness={0.9}
            clippingPlanes={clipPlanes}
          />
          {showEdges && <Edges color="#52525b" threshold={15} />}
        </mesh>
      )}

      {/* Optional Front Asphalt Road Strip */}
      {details.showRoad && (
        <group position={[centerX, -0.025, wallS + 7.5]}>
          {/* Sidewalk apron */}
          <mesh position={[0, 0.02, -6.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={showSolid}>
            <planeGeometry args={[roadWidth, 3.0]} />
            <meshStandardMaterial
              color={showSolid ? "#c4c7cc" : "#ffffff"}
              roughness={0.92}
              clippingPlanes={clipPlanes}
            />
          </mesh>
          {/* Main road asphalt */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={showSolid}>
            <planeGeometry args={[roadWidth, 10.5]} />
            <meshStandardMaterial
              color={showSolid ? "#464a52" : "#f4f4f5"}
              roughness={0.94}
              clippingPlanes={clipPlanes}
            />
            {showEdges && <Edges color="#18181b" threshold={15} />}
          </mesh>
          {/* Dashed center lane markings */}
          {showSolid &&
            dashXs.map((lx) => (
              <mesh
                key={`dash_${lx}`}
                position={[lx, 0.02, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[4.2, 0.35]} />
                <meshStandardMaterial color="#f4f4f5" roughness={0.8} />
              </mesh>
            ))}
        </group>
      )}

      {/* Optional Low-Poly Trees & Shrubs */}
      {details.showTrees && (
        <group>
          <LowPolyTree
            position={[wallW - 3.5, 0, wallS - 1]}
            scale={1.05}
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
          <LowPolyTree
            position={[wallE + 3.5, 0, wallS - 2]}
            scale={0.95}
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
          <LowPolyTree
            position={[wallE + 4, 0, wallN + 4]}
            scale={1.15}
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />

          {/* Decorative front shrubs beside main gate */}
          {details.showBoundaryWall &&
            [centerX - gateWidth / 2 - 3.2, centerX + gateWidth / 2 + 3.2].map(
              (sx, idx) => (
                <mesh
                  key={`shrub_${idx}`}
                  position={[sx, 0.85, wallS - 1.4]}
                  castShadow={showSolid}
                >
                  <dodecahedronGeometry args={[1.05, 1]} />
                  <meshStandardMaterial
                    color={showSolid ? "#4d7c45" : "#ffffff"}
                    roughness={0.85}
                    flatShading
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              )
            )}
        </group>
      )}

      {/* Automatic parked car inside garage (when garage exists and user has not placed custom car item) */}
      {garageRoom && !hasPlacedCar && (
        <StylizedCar
          position={[
            garageRoom.x + garageRoom.width / 2 - plotW / 2,
            0.05,
            garageRoom.y + garageRoom.length / 2 - plotL / 2,
          ]}
          showSolid={showSolid}
          showEdges={showEdges}
          clipPlanes={clipPlanes}
        />
      )}
    </group>
  );
}
