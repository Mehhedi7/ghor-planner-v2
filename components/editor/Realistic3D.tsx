"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { Edges, OrbitControls, useProgress } from "@react-three/drei";
import { usePlannerStore } from "@/store/usePlannerStore";
import { computeStairMetrics } from "@/lib/geometry";
import { DEFAULT_STRUCTURE_DETAILS } from "@/lib/constants";
import {
  getExteriorPaintHex,
  getRoomFloorPbrConfig,
  isExteriorRoomWall,
  LoadedTextureGroup,
  PbrTextureCatalog,
  PBR_SURFACES,
  usePbrTextureCatalog,
  useScaledPbrMaps,
} from "@/lib/pbrMaterials";
import {
  FloorData,
  Room,
  Stair,
  StructureDetailsConfig,
  WallOpening,
} from "@/lib/types";
import { SceneLighting } from "./SceneLighting";
import { FloorStructureDetails3D, SiteContext3D } from "./StructureDetails3D";
import { FurnitureItem3D } from "./Furniture3D";
import {
  clearSceneSnapshot,
  registerSceneSnapshot,
} from "@/lib/pathTraceBridge";

type CameraPreset = "iso" | "top" | "front";

function CameraRig({
  preset,
  presetTrigger,
  centerX,
  centerZ,
  extent,
  totalHeight,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  centerX: number;
  centerZ: number;
  extent: number;
  totalHeight: number;
}) {
  const { camera, invalidate } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);

  useEffect(() => {
    const targetY = Math.min(8, totalHeight * 0.35);
    let nextPos: [number, number, number];
    let nextTarget: [number, number, number] = [centerX, targetY, centerZ];

    if (preset === "top") {
      nextTarget = [centerX, 0, centerZ];
      nextPos = [centerX, Math.max(42, extent * 1.45), centerZ + 0.01];
    } else if (preset === "front") {
      nextPos = [
        centerX,
        Math.max(12, totalHeight * 0.75 + 6),
        centerZ + Math.max(36, extent * 1.05),
      ];
    } else {
      nextPos = [
        centerX + extent * 0.62,
        Math.max(26, totalHeight * 1.35 + extent * 0.52),
        centerZ + extent * 0.78,
      ];
    }

    camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
    if (controlsRef.current) {
      controlsRef.current.target.set(nextTarget[0], nextTarget[1], nextTarget[2]);
      controlsRef.current.update();
    } else {
      camera.lookAt(nextTarget[0], nextTarget[1], nextTarget[2]);
    }
    invalidate();
  }, [preset, presetTrigger, centerX, centerZ, extent, totalHeight, camera, invalidate]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.03}
      minDistance={10}
      maxDistance={320}
    />
  );
}

function FloorScaleGrid({
  width,
  length,
  offsetX,
  offsetY,
  plotW,
  plotL,
  clipPlanes,
}: {
  width: number;
  length: number;
  offsetX: number;
  offsetY: number;
  plotW: number;
  plotL: number;
  clipPlanes: THREE.Plane[];
}) {
  const geom = useMemo(() => {
    const pts: number[] = [];
    const step = 2;
    const minX = offsetX - plotW / 2;
    const maxX = offsetX + width - plotW / 2;
    const minZ = offsetY - plotL / 2;
    const maxZ = offsetY + length - plotL / 2;
    const y = 0.015;

    for (let x = minX; x <= maxX + 0.01; x += step) {
      pts.push(x, y, minZ, x, y, maxZ);
    }
    for (let z = minZ; z <= maxZ + 0.01; z += step) {
      pts.push(minX, y, z, maxX, y, z);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [width, length, offsetX, offsetY, plotW, plotL]);

  useEffect(() => {
    return () => geom.dispose();
  }, [geom]);

  return (
    <lineSegments geometry={geom}>
      <lineBasicMaterial
        color="#71717a"
        transparent
        opacity={0.28}
        clippingPlanes={clipPlanes}
      />
    </lineSegments>
  );
}

function SceneBridgeSync() {
  const { scene, camera } = useThree();
  useEffect(() => {
    registerSceneSnapshot(scene, camera);
    return () => {
      clearSceneSnapshot();
    };
  }, [scene, camera]);
  return null;
}

function DemandInvalidator({ deps }: { deps: unknown[] }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidate, ...deps]);
  return null;
}

function LoadingProgressOverlay() {
  const { active, progress, item } = useProgress();
  if (!active) return null;

  return (
    <div className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 shadow-sm min-w-[170px]">
      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-700 mb-1">
        <span>Loading 3D assets...</span>
        <span className="font-mono">{Math.round(progress)}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
        <div
          className="h-full bg-[#14532d] transition-all duration-200"
          style={{ width: `${Math.min(100, Math.round(progress))}%` }}
        />
      </div>
      {item && (
        <div className="text-[10px] text-zinc-400 truncate mt-1 max-w-[165px]">
          {item.split("/").pop()}
        </div>
      )}
    </div>
  );
}

function PbrBoxMesh({
  position,
  size,
  color,
  roughness,
  metalness = 0,
  textureGroup,
  repeatU,
  repeatV,
  castShadow = false,
  receiveShadow = false,
  showSolid,
  showEdges,
  edgeColor = "#18181b",
  clipPlanes,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  roughness: number;
  metalness?: number;
  textureGroup?: LoadedTextureGroup;
  repeatU: number;
  repeatV: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  showSolid: boolean;
  showEdges: boolean;
  edgeColor?: string;
  clipPlanes: THREE.Plane[];
}) {
  const maps = useScaledPbrMaps(
    showSolid ? textureGroup : undefined,
    repeatU,
    repeatV
  );

  return (
    <mesh
      position={position}
      castShadow={showSolid && castShadow}
      receiveShadow={showSolid && receiveShadow}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={showSolid ? color : "#ffffff"}
        map={showSolid ? maps.diff : null}
        roughnessMap={showSolid ? maps.rough : null}
        normalMap={showSolid ? maps.normal : null}
        roughness={roughness}
        metalness={metalness}
        polygonOffset={showEdges}
        polygonOffsetFactor={1}
        clippingPlanes={clipPlanes}
        clipShadows
      />
      {showEdges && <Edges color={edgeColor} threshold={15} />}
    </mesh>
  );
}

interface WallPiece {
  key: string;
  pos: [number, number, number];
  size: [number, number, number];
  repeatU: number;
  repeatV: number;
  isExterior: boolean;
  horiz: boolean;
  kind: "wall" | "door_panel" | "window_glass" | "window_frame";
  isPvc?: boolean;
}

function buildRoomWallPieces(
  room: Room,
  allRooms: Room[],
  openings: WallOpening[],
  floorH: number,
  wallThickFt: number,
  plotW: number,
  plotL: number
): WallPiece[] {
  const pieces: WallPiece[] = [];
  const halfT = wallThickFt / 2;

  const walls: Array<{
    dir: "north" | "south" | "west" | "east";
    len: number;
    horiz: boolean;
    fixedCoord: number;
    startCoord: number;
  }> = [
    {
      dir: "north",
      len: room.width,
      horiz: true,
      fixedCoord: room.y - plotL / 2 + halfT,
      startCoord: room.x - plotW / 2,
    },
    {
      dir: "south",
      len: room.width,
      horiz: true,
      fixedCoord: room.y + room.length - plotL / 2 - halfT,
      startCoord: room.x - plotW / 2,
    },
    {
      dir: "west",
      len: room.length,
      horiz: false,
      fixedCoord: room.x - plotW / 2 + halfT,
      startCoord: room.y - plotL / 2,
    },
    {
      dir: "east",
      len: room.length,
      horiz: false,
      fixedCoord: room.x + room.width - plotW / 2 - halfT,
      startCoord: room.y - plotL / 2,
    },
  ];

  const isBathroom = room.type === "bathroom";
  const tileUnit = PBR_SURFACES.plaster.tileSizeFt;

  for (const w of walls) {
    const isExt = isExteriorRoomWall(room, w.dir, allRooms);
    const wallOpenings = openings
      .filter((o) => o.roomId === room.id && o.wall === w.dir)
      .slice()
      .sort((a, b) => a.offsetFt - b.offsetFt);

    let cursor = 0;

    const pushWallBox = (
      segStart: number,
      segEnd: number,
      yBottom: number,
      yTop: number,
      suffix: string
    ) => {
      const segLen = segEnd - segStart;
      const segH = yTop - yBottom;
      if (segLen <= 0.05 || segH <= 0.05) return;
      const midAlong = w.startCoord + segStart + segLen / 2;
      const midY = yBottom + segH / 2;
      pieces.push({
        key: `${room.id}_${w.dir}_${suffix}`,
        pos: w.horiz ? [midAlong, midY, w.fixedCoord] : [w.fixedCoord, midY, midAlong],
        size: w.horiz
          ? [segLen, segH, wallThickFt]
          : [wallThickFt, segH, segLen],
        repeatU: segLen / tileUnit,
        repeatV: segH / tileUnit,
        isExterior: isExt,
        horiz: w.horiz,
        kind: "wall",
      });
    };

    if (room.type === "veranda" && isExt) {
      pushWallBox(0, w.len, 0, 1.1, "veranda_curb");
      continue;
    }

    wallOpenings.forEach((op, idx) => {
      const s = Math.max(cursor, Math.min(w.len, op.offsetFt));
      const e = Math.max(s, Math.min(w.len, s + op.widthFt));
      if (s - cursor > 0.05) {
        pushWallBox(cursor, s, 0, floorH, `seg_${idx}_a`);
      }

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

      if (sill > 0.05) {
        pushWallBox(s, e, 0, sill, `sill_${idx}`);
      }
      if (floorH - (sill + opH) > 0.05) {
        pushWallBox(s, e, sill + opH, floorH, `head_${idx}`);
      }

      const opLen = e - s;
      if (opLen > 0.2) {
        const midAlong = w.startCoord + s + opLen / 2;
        const midY = sill + opH / 2;
        if (op.type === "door") {
          pieces.push({
            key: `${room.id}_${w.dir}_door_${op.id}`,
            pos: w.horiz
              ? [midAlong, midY, w.fixedCoord]
              : [w.fixedCoord, midY, midAlong],
            size: w.horiz
              ? [opLen - 0.14, opH - 0.08, 0.16]
              : [0.16, opH - 0.08, opLen - 0.14],
            repeatU: 1,
            repeatV: 1.5,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "door_panel",
            isPvc: isBathroom,
          });
        } else {
          // Aluminum frame (outer + center sliding mullion)
          pieces.push({
            key: `${room.id}_${w.dir}_win_glass_${op.id}`,
            pos: w.horiz
              ? [midAlong, midY, w.fixedCoord]
              : [w.fixedCoord, midY, midAlong],
            size: w.horiz
              ? [opLen - 0.2, opH - 0.2, 0.06]
              : [0.06, opH - 0.2, opLen - 0.2],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_glass",
          });
          // Sill frame
          pieces.push({
            key: `${room.id}_${w.dir}_win_bot_${op.id}`,
            pos: w.horiz
              ? [midAlong, sill + 0.06, w.fixedCoord]
              : [w.fixedCoord, sill + 0.06, midAlong],
            size: w.horiz
              ? [opLen, 0.12, wallThickFt * 0.72]
              : [wallThickFt * 0.72, 0.12, opLen],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_frame",
          });
          // Top header frame
          pieces.push({
            key: `${room.id}_${w.dir}_win_top_${op.id}`,
            pos: w.horiz
              ? [midAlong, sill + opH - 0.06, w.fixedCoord]
              : [w.fixedCoord, sill + opH - 0.06, midAlong],
            size: w.horiz
              ? [opLen, 0.12, wallThickFt * 0.72]
              : [wallThickFt * 0.72, 0.12, opLen],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_frame",
          });
          // Center vertical sliding mullion
          pieces.push({
            key: `${room.id}_${w.dir}_win_mid_${op.id}`,
            pos: w.horiz
              ? [midAlong, midY, w.fixedCoord]
              : [w.fixedCoord, midY, midAlong],
            size: [0.1, opH - 0.12, 0.14],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_frame",
          });
        }
      }

      cursor = Math.max(cursor, e);
    });

    if (w.len - cursor > 0.05) {
      pushWallBox(cursor, w.len, 0, floorH, "tail");
    }
  }

  return pieces;
}

function StairMesh({
  stair,
  floorH,
  plotW,
  plotL,
  showSolid,
  showEdges,
  concreteMaps,
  clipPlanes,
}: {
  stair: Stair;
  floorH: number;
  plotW: number;
  plotL: number;
  showSolid: boolean;
  showEdges: boolean;
  concreteMaps?: LoadedTextureGroup;
  clipPlanes: THREE.Plane[];
}) {
  const m = computeStairMetrics(stair, floorH);
  const cx = stair.x + m.boxWidth / 2 - plotW / 2;
  const cz = stair.y + m.boxLength / 2 - plotL / 2;
  const rotY = -((m.rotDeg * Math.PI) / 180);

  const steps: Array<{
    key: string;
    pos: [number, number, number];
    size: [number, number, number];
  }> = [];

  if (stair.type === "straight") {
    for (let i = 0; i < m.numTreads; i++) {
      const h = (i + 1) * m.actualRiserFt;
      const z = -m.rawLength / 2 + (i + 0.5) * m.treadFt;
      steps.push({
        key: `s_${i}`,
        pos: [0, h / 2, z],
        size: [stair.width, h, m.treadFt * 1.02],
      });
    }
  } else if (stair.type === "l_shape") {
    const first = Math.ceil(m.numTreads / 2);
    const second = m.numTreads - first;
    const landH = first * m.actualRiserFt;

    for (let i = 0; i < first; i++) {
      const h = (i + 1) * m.actualRiserFt;
      const x = -m.rawWidth / 2 + stair.width / 2;
      const z = m.rawLength / 2 - (i + 0.5) * m.treadFt;
      steps.push({
        key: `l1_${i}`,
        pos: [x, h / 2, z],
        size: [stair.width, h, m.treadFt * 1.02],
      });
    }
    steps.push({
      key: "l_land",
      pos: [
        -m.rawWidth / 2 + stair.width / 2,
        landH / 2,
        -m.rawLength / 2 + stair.width / 2,
      ],
      size: [stair.width, landH, stair.width],
    });
    for (let i = 0; i < second; i++) {
      const h = (first + i + 1) * m.actualRiserFt;
      const x = -m.rawWidth / 2 + stair.width + (i + 0.5) * m.treadFt;
      const z = -m.rawLength / 2 + stair.width / 2;
      steps.push({
        key: `l2_${i}`,
        pos: [x, h / 2, z],
        size: [m.treadFt * 1.02, h, stair.width],
      });
    }
  } else {
    const first = Math.ceil(m.numTreads / 2);
    const second = m.numTreads - first;
    const landH = first * m.actualRiserFt;

    for (let i = 0; i < first; i++) {
      const h = (i + 1) * m.actualRiserFt;
      const x = -m.rawWidth / 2 + stair.width / 2;
      const z = m.rawLength / 2 - (i + 0.5) * m.treadFt;
      steps.push({
        key: `u1_${i}`,
        pos: [x, h / 2, z],
        size: [stair.width, h, m.treadFt * 1.02],
      });
    }
    steps.push({
      key: "u_land",
      pos: [0, landH / 2, -m.rawLength / 2 + stair.width / 2],
      size: [m.rawWidth, landH, stair.width],
    });
    for (let i = 0; i < second; i++) {
      const h = (first + i + 1) * m.actualRiserFt;
      const x = m.rawWidth / 2 - stair.width / 2;
      const z = -m.rawLength / 2 + stair.width + (i + 0.5) * m.treadFt;
      steps.push({
        key: `u2_${i}`,
        pos: [x, h / 2, z],
        size: [stair.width, h, m.treadFt * 1.02],
      });
    }
  }

  return (
    <group position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
      {steps.map((st) => (
        <mesh
          key={st.key}
          position={st.pos}
          castShadow={showSolid}
          receiveShadow={showSolid}
        >
          <boxGeometry args={st.size} />
          <meshStandardMaterial
            color={showSolid ? "#d3d6dc" : "#ffffff"}
            map={showSolid ? concreteMaps?.diff : null}
            roughness={0.82}
            metalness={0.04}
            polygonOffset={showEdges}
            polygonOffsetFactor={1}
            clippingPlanes={clipPlanes}
            clipShadows
          />
          {showEdges && <Edges color="#18181b" threshold={15} />}
        </mesh>
      ))}
    </group>
  );
}

function FloorGroup3D({
  floor,
  elevY,
  floorH,
  wallThickFt,
  plotW,
  plotL,
  showRoof,
  isTopFloor,
  showSolid,
  showEdges,
  isHighQuality,
  exteriorHex,
  details,
  futureFoundation,
  textures,
  clipPlanes,
}: {
  floor: FloorData;
  elevY: number;
  floorH: number;
  wallThickFt: number;
  plotW: number;
  plotL: number;
  showRoof: boolean;
  isTopFloor: boolean;
  showSolid: boolean;
  showEdges: boolean;
  isHighQuality: boolean;
  exteriorHex: string;
  details: StructureDetailsConfig;
  futureFoundation: boolean;
  textures: PbrTextureCatalog;
  clipPlanes: THREE.Plane[];
}) {
  const fW = floor.floorWidth ?? plotW;
  const fL = floor.floorLength ?? plotL;
  const fOx = floor.offsetX ?? 0;
  const fOy = floor.offsetY ?? 0;

  const wallPieces = useMemo(
    () =>
      floor.rooms.flatMap((r) =>
        buildRoomWallPieces(
          r,
          floor.rooms,
          floor.openings,
          floorH,
          wallThickFt,
          plotW,
          plotL
        )
      ),
    [floor.rooms, floor.openings, floorH, wallThickFt, plotW, plotL]
  );

  return (
    <group position={[0, elevY, 0]}>
      {/* Structural slab with light architectural screed + 2ft scale grid */}
      <PbrBoxMesh
        position={[fOx + fW / 2 - plotW / 2, -0.15, fOy + fL / 2 - plotL / 2]}
        size={[fW, 0.3, fL]}
        color="#ebe8e0"
        roughness={0.86}
        textureGroup={textures.plaster}
        repeatU={fW / PBR_SURFACES.plaster.tileSizeFt}
        repeatV={fL / PBR_SURFACES.plaster.tileSizeFt}
        castShadow
        receiveShadow
        showSolid={showSolid}
        showEdges={showEdges}
        clipPlanes={clipPlanes}
      />

      {!showRoof && (
        <FloorScaleGrid
          width={fW}
          length={fL}
          offsetX={fOx}
          offsetY={fOy}
          plotW={plotW}
          plotL={plotL}
          clipPlanes={clipPlanes}
        />
      )}

      {/* Room floors matching 2D material types */}
      {floor.rooms.map((r) => {
        const cfg = getRoomFloorPbrConfig(r.type);
        const tileFt = PBR_SURFACES[cfg.surface].tileSizeFt;
        return (
          <PbrBoxMesh
            key={`rf_${r.id}`}
            position={[
              r.x + r.width / 2 - plotW / 2,
              0.03,
              r.y + r.length / 2 - plotL / 2,
            ]}
            size={[
              Math.max(0.5, r.width - 0.1),
              0.06,
              Math.max(0.5, r.length - 0.1),
            ]}
            color={cfg.tint}
            roughness={cfg.roughness}
            metalness={cfg.surface === "porcelain_tile" ? 0.04 : 0.01}
            textureGroup={textures[cfg.surface]}
            repeatU={r.width / tileFt}
            repeatV={r.length / tileFt}
            receiveShadow
            showSolid={showSolid}
            showEdges={showEdges}
            edgeColor="#52525b"
            clipPlanes={clipPlanes}
          />
        );
      })}

      {/* Walls, doors (wood or PVC + handle), aluminum windows */}
      {wallPieces.map((wp) => {
        if (wp.kind === "window_glass") {
          return (
            <mesh key={wp.key} position={wp.pos}>
              <boxGeometry args={wp.size} />
              {showSolid ? (
                isHighQuality ? (
                  <meshPhysicalMaterial
                    color="#bfe3f7"
                    transmission={0.68}
                    opacity={0.78}
                    transparent
                    roughness={0.1}
                    ior={1.48}
                    thickness={0.12}
                    clippingPlanes={clipPlanes}
                  />
                ) : (
                  <meshStandardMaterial
                    color="#9fd3f0"
                    transparent
                    opacity={0.44}
                    roughness={0.14}
                    metalness={0.12}
                    clippingPlanes={clipPlanes}
                  />
                )
              ) : (
                <meshBasicMaterial color="#e0f2fe" transparent opacity={0.35} />
              )}
              {showEdges && <Edges color="#3b82f6" threshold={15} />}
            </mesh>
          );
        }

        if (wp.kind === "window_frame") {
          return (
            <mesh key={wp.key} position={wp.pos} castShadow={showSolid}>
              <boxGeometry args={wp.size} />
              <meshStandardMaterial
                color={showSolid ? "#4e5b68" : "#ffffff"}
                roughness={0.32}
                metalness={0.72}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          );
        }

        if (wp.kind === "door_panel") {
          return (
            <group key={wp.key}>
              <PbrBoxMesh
                position={wp.pos}
                size={wp.size}
                color={wp.isPvc ? "#e2ebf0" : "#9c6d44"}
                roughness={wp.isPvc ? 0.38 : 0.62}
                textureGroup={wp.isPvc ? undefined : textures.wood_door}
                repeatU={wp.repeatU}
                repeatV={wp.repeatV}
                castShadow
                showSolid={showSolid}
                showEdges={showEdges}
                clipPlanes={clipPlanes}
              />
              {/* Metallic door handle */}
              {showSolid && (
                <mesh
                  position={[
                    wp.pos[0] + (wp.horiz ? wp.size[0] * 0.34 : 0),
                    wp.pos[1] - 0.15,
                    wp.pos[2] + (wp.horiz ? 0 : wp.size[2] * 0.34),
                  ]}
                >
                  <boxGeometry
                    args={wp.horiz ? [0.35, 0.12, 0.3] : [0.3, 0.12, 0.35]}
                  />
                  <meshStandardMaterial
                    color="#d4d4d8"
                    metalness={0.85}
                    roughness={0.25}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              )}
            </group>
          );
        }

        // Exterior plaster paint vs Smooth interior white plaster
        return (
          <PbrBoxMesh
            key={wp.key}
            position={wp.pos}
            size={wp.size}
            color={wp.isExterior ? exteriorHex : "#f8f7f3"}
            roughness={wp.isExterior ? 0.88 : 0.78}
            textureGroup={textures.plaster}
            repeatU={wp.repeatU}
            repeatV={wp.repeatV}
            castShadow
            receiveShadow
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
        );
      })}

      {/* Stairs */}
      {floor.stairs.map((st) => (
        <StairMesh
          key={st.id}
          stair={st}
          floorH={floorH}
          plotW={plotW}
          plotL={plotL}
          showSolid={showSolid}
          showEdges={showEdges}
          concreteMaps={textures.concrete}
          clipPlanes={clipPlanes}
        />
      ))}

      {/* Furniture */}
      {floor.furniture.map((f) => (
        <FurnitureItem3D
          key={f.id}
          item={f}
          plotW={plotW}
          plotL={plotL}
          showSolid={showSolid}
          showEdges={showEdges}
          clipPlanes={clipPlanes}
        />
      ))}

      {/* Raw RCC Roof slab + darker parapet cap trim */}
      {showRoof && isTopFloor && (
        <group>
          <PbrBoxMesh
            position={[
              fOx + fW / 2 - plotW / 2,
              floorH + 0.22,
              fOy + fL / 2 - plotL / 2,
            ]}
            size={[fW + 0.8, 0.45, fL + 0.8]}
            color="#a2a6ab"
            roughness={0.92}
            textureGroup={textures.concrete}
            repeatU={(fW + 0.8) / PBR_SURFACES.concrete.tileSizeFt}
            repeatV={(fL + 0.8) / PBR_SURFACES.concrete.tileSizeFt}
            castShadow
            receiveShadow
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
        </group>
      )}

      {/* Bangladeshi structural & architectural details */}
      <FloorStructureDetails3D
        floor={floor}
        floorH={floorH}
        wallThickFt={wallThickFt}
        plotW={plotW}
        plotL={plotL}
        details={details}
        exteriorHex={exteriorHex}
        isTopFloor={isTopFloor}
        showRoof={showRoof}
        futureFoundation={futureFoundation}
        showSolid={showSolid}
        showEdges={showEdges}
        clipPlanes={clipPlanes}
      />
    </group>
  );
}

export function Realistic3D({
  canvasId = "ghor-3d-canvas",
}: {
  canvasId?: string;
}) {
  const {
    design,
    data,
    activeFloorIndex,
    render3DMode,
    showRoof3D,
    showAllFloors3D,
    explodedGapFt,
    timeOfDay,
    qualityTier,
    cutawayPct,
    cutawayAxis,
  } = usePlannerStore();

  const plotW = Number(design?.plotWidth) || 30;
  const plotL = Number(design?.plotLength) || 40;
  const floorH = Number(design?.floorHeight) || 10;
  const wallThickFt = Math.max(0.35, (Number(design?.wallThickness) || 5) / 12);

  const siteBounds = useMemo(() => {
    let minX = -plotW / 2;
    let maxX = plotW / 2;
    let minZ = -plotL / 2;
    let maxZ = plotL / 2;
    for (const f of data.floors) {
      const fw = f.floorWidth ?? plotW;
      const fl = f.floorLength ?? plotL;
      const fox = f.offsetX ?? 0;
      const foy = f.offsetY ?? 0;
      minX = Math.min(minX, fox - plotW / 2);
      maxX = Math.max(maxX, fox + fw - plotW / 2);
      minZ = Math.min(minZ, foy - plotL / 2);
      maxZ = Math.max(maxZ, foy + fl - plotL / 2);
    }
    const spanW = maxX - minX;
    const spanL = maxZ - minZ;
    return {
      minX,
      maxX,
      minZ,
      maxZ,
      spanW,
      spanL,
      centerX: (minX + maxX) / 2,
      centerZ: (minZ + maxZ) / 2,
    };
  }, [plotW, plotL, data.floors]);

  const extent = Math.max(siteBounds.spanW, siteBounds.spanL);

  const details = { ...DEFAULT_STRUCTURE_DETAILS, ...(data.details || {}) };
  const exteriorHex = getExteriorPaintHex(details.exteriorColor);

  const visibleFloors = showAllFloors3D
    ? data.floors
    : data.floors.filter((f) => f.floorIndex === activeFloorIndex);

  const totalHeight = Math.max(
    floorH,
    data.floors.length * (floorH + explodedGapFt)
  );

  const clipPlanes = useMemo(() => {
    if (cutawayPct >= 99.5) return [];
    if (cutawayAxis === "height") {
      const maxY = (cutawayPct / 100) * (totalHeight + 3);
      return [new THREE.Plane(new THREE.Vector3(0, -1, 0), maxY)];
    }
    const maxZ = siteBounds.minZ + (cutawayPct / 100) * (siteBounds.spanL + 4);
    return [new THREE.Plane(new THREE.Vector3(0, 0, -1), maxZ)];
  }, [cutawayPct, cutawayAxis, totalHeight, siteBounds]);

  const showSolid = render3DMode !== "wireframe";
  const showEdges = render3DMode === "wireframe" || render3DMode === "both";
  const textures = usePbrTextureCatalog(qualityTier, showSolid);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [presetTrigger, setPresetTrigger] = useState(0);

  if (!design) return null;

  const dpr: [number, number] =
    qualityTier === "low" ? [1, 1.25] : qualityTier === "medium" ? [1, 1.75] : [1, 2];

  return (
    <div id={canvasId} className="relative w-full h-full bg-[#eef4f8]">
      {/* Camera View Presets */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1 rounded-xl border border-zinc-200 bg-white/95 p-1 shadow-sm">
        {(
          [
            { id: "iso", label: "3D View" },
            { id: "top", label: "Top View" },
            { id: "front", label: "Front" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setCameraPreset(item.id);
              setPresetTrigger((n) => n + 1);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition ${
              cameraPreset === item.id
                ? "bg-[#14532d] text-white"
                : "text-zinc-700 hover:bg-zinc-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <LoadingProgressOverlay />

      <Canvas
        shadows
        dpr={dpr}
        frameloop="demand"
        camera={{
          position: [
            siteBounds.centerX + extent * 0.62,
            Math.max(26, totalHeight * 1.35 + extent * 0.52),
            siteBounds.centerZ + extent * 0.78,
          ],
          fov: 35,
          near: 0.5,
          far: 900,
        }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
        }}
      >
        <DemandInvalidator
          deps={[
            data,
            activeFloorIndex,
            render3DMode,
            showRoof3D,
            showAllFloors3D,
            explodedGapFt,
            timeOfDay,
            qualityTier,
            cutawayPct,
            cutawayAxis,
            textures,
          ]}
        />

        <SceneLighting
          timeOfDay={timeOfDay}
          qualityTier={qualityTier}
          render3DMode={render3DMode}
          extent={extent}
          totalHeight={totalHeight}
          center={[siteBounds.centerX, siteBounds.centerZ]}
        />

        {/* Plot footprint outline on ground (expands with custom floor dimensions) */}
        <mesh
          position={[siteBounds.centerX, -0.02, siteBounds.centerZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[siteBounds.spanW, siteBounds.spanL]} />
          <meshStandardMaterial
            color={showSolid ? "#d3d7cd" : "#ffffff"}
            roughness={0.95}
            polygonOffset
            polygonOffsetFactor={1}
          />
          <Edges color="#14532d" threshold={15} />
        </mesh>

        {/* Building floors */}
        <group>
          {visibleFloors.map((floor, idx) => {
            const elevY = showAllFloors3D
              ? floor.floorIndex * (floorH + explodedGapFt)
              : 0;
            const isTop = showAllFloors3D ? idx === visibleFloors.length - 1 : true;
            return (
              <FloorGroup3D
                key={floor.floorIndex}
                floor={floor}
                elevY={elevY}
                floorH={floorH}
                wallThickFt={wallThickFt}
                plotW={plotW}
                plotL={plotL}
                showRoof={showRoof3D}
                isTopFloor={isTop}
                showSolid={showSolid}
                showEdges={showEdges}
                isHighQuality={qualityTier === "high"}
                exteriorHex={exteriorHex}
                details={details}
                futureFoundation={Boolean(design.futureFoundation)}
                textures={textures}
                clipPlanes={clipPlanes}
              />
            );
          })}
        </group>

        <SiteContext3D
          plotW={plotW}
          plotL={plotL}
          bounds={siteBounds}
          groundFloor={data.floors[0]}
          details={details}
          exteriorHex={exteriorHex}
          showSolid={showSolid}
          showEdges={showEdges}
          clipPlanes={clipPlanes}
        />

        <SceneBridgeSync />

        <CameraRig
          preset={cameraPreset}
          presetTrigger={presetTrigger}
          centerX={siteBounds.centerX}
          centerZ={siteBounds.centerZ}
          extent={extent}
          totalHeight={totalHeight}
        />
      </Canvas>
    </div>
  );
}
