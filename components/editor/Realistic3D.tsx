"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Edges, OrbitControls, useProgress } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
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
  QualityTier,
  Room,
  Stair,
  StructureDetailsConfig,
  TimeOfDay,
  WallOpening,
} from "@/lib/types";
import { SceneLighting } from "./SceneLighting";
import { FloorStructureDetails3D, SiteContext3D } from "./StructureDetails3D";
import { FloorFurnitureLayer3D } from "./Furniture3D";
import {
  clearSceneSnapshot,
  registerSceneSnapshot,
} from "@/lib/pathTraceBridge";

type CameraPreset = "iso" | "aerial" | "front" | "top" | "interior";

function CameraRig({
  preset,
  presetTrigger,
  autoOrbit,
  centerX,
  centerZ,
  extent,
  totalHeight,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  autoOrbit: boolean;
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
    } else if (preset === "aerial") {
      nextPos = [
        centerX - extent * 0.68,
        Math.max(42, totalHeight * 1.85 + extent * 0.85),
        centerZ + extent * 0.92,
      ];
    } else if (preset === "front") {
      nextPos = [
        centerX,
        Math.max(12, totalHeight * 0.75 + 6),
        centerZ + Math.max(36, extent * 1.05),
      ];
    } else if (preset === "interior") {
      nextTarget = [centerX, 4.2, centerZ - extent * 0.12];
      nextPos = [
        centerX + Math.min(8, extent * 0.14),
        5.2,
        centerZ + Math.max(10, extent * 0.42),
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

  useFrame(() => {
    if (autoOrbit && controlsRef.current) {
      controlsRef.current.update();
      invalidate();
    }
  });

  useEffect(() => {
    if (autoOrbit) invalidate();
  }, [autoOrbit, invalidate]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      autoRotate={autoOrbit}
      autoRotateSpeed={0.9}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.03}
      minDistance={preset === "interior" ? 2 : 10}
      maxDistance={340}
    />
  );
}

/**
 * Monitors active interactive frames (ignoring idle gaps under frameloop="demand").
 * Automatically lowers qualityTier if sustained FPS drops below 24 fps for > 3 seconds.
 */
function FpsAutoQualityMonitor({
  qualityTier,
  onDowngrade,
}: {
  qualityTier: QualityTier;
  onDowngrade: (next: QualityTier) => void;
}) {
  const accumTimeRef = useRef(0);
  const frameCountRef = useRef(0);
  const cooledUntilRef = useRef(0);

  useEffect(() => {
    accumTimeRef.current = 0;
    frameCountRef.current = 0;
  }, [qualityTier]);

  useFrame((_, delta) => {
    if (qualityTier === "low") return;
    // Ignore idle gaps caused by frameloop="demand"
    if (delta <= 0 || delta > 0.25) return;

    const now = performance.now();
    if (now < cooledUntilRef.current) return;

    accumTimeRef.current += delta;
    frameCountRef.current += 1;

    if (accumTimeRef.current >= 3.2 && frameCountRef.current >= 32) {
      const avgFps = frameCountRef.current / accumTimeRef.current;
      accumTimeRef.current = 0;
      frameCountRef.current = 0;
      if (avgFps < 24) {
        cooledUntilRef.current = now + 8000;
        onDowngrade(qualityTier === "high" ? "medium" : "low");
      }
    }
  });

  return null;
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

function LoadingProgressOverlay({
  uiHidden,
  uiRightOpen,
}: {
  uiHidden: boolean;
  uiRightOpen: boolean;
}) {
  const { active, progress, item } = useProgress();
  if (!active) return null;

  return (
    <div
      className={`glass-strong pointer-events-none absolute z-20 rounded-xl px-3 py-2 min-w-[170px] transition-all duration-200 ${
        uiHidden
          ? "top-14 right-3"
          : uiRightOpen
            ? "top-[74px] right-3 lg:right-[320px]"
            : "top-[74px] right-3"
      }`}
    >
      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-800 dark:text-zinc-100 mb-1">
        <span>Loading 3D assets...</span>
        <span className="font-mono">{Math.round(progress)}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-zinc-300/60 dark:bg-white/15 overflow-hidden">
        <div
          className="h-full btn-accent-gradient transition-all duration-200"
          style={{ width: `${Math.min(100, Math.round(progress))}%` }}
        />
      </div>
      {item && (
        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-1 max-w-[165px]">
          {item.split("/").pop()}
        </div>
      )}
    </div>
  );
}

function BeveledBoxGeometry({
  size,
  bevel,
}: {
  size: [number, number, number];
  bevel: boolean;
}) {
  const r = Math.min(0.032, size[0] * 0.16, size[1] * 0.16, size[2] * 0.16);
  const useBevel = bevel && r > 0.008;
  const rounded = useMemo(() => {
    if (!useBevel) return null;
    return new RoundedBoxGeometry(size[0], size[1], size[2], 2, r);
  }, [useBevel, size, r]);

  useEffect(() => {
    return () => {
      rounded?.dispose();
    };
  }, [rounded]);

  if (rounded) {
    return <primitive object={rounded} attach="geometry" />;
  }
  return <boxGeometry args={size} />;
}

function PbrBoxMesh({
  position,
  size,
  color,
  roughness,
  metalness = 0,
  envMapIntensity = 1,
  textureGroup,
  repeatU,
  repeatV,
  offsetSeed,
  bevel = false,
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
  envMapIntensity?: number;
  textureGroup?: LoadedTextureGroup;
  repeatU: number;
  repeatV: number;
  offsetSeed?: string;
  bevel?: boolean;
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
    repeatV,
    offsetSeed
  );

  return (
    <mesh
      position={position}
      castShadow={showSolid && castShadow}
      receiveShadow={showSolid && receiveShadow}
    >
      <BeveledBoxGeometry size={size} bevel={bevel && showSolid} />
      <meshStandardMaterial
        color={showSolid ? color : "#ffffff"}
        map={showSolid ? maps.diff : null}
        roughnessMap={showSolid ? maps.rough : null}
        normalMap={showSolid ? maps.normal : null}
        roughness={roughness}
        metalness={metalness}
        envMapIntensity={envMapIntensity}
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
  kind:
    | "wall"
    | "plinth"
    | "weathering"
    | "skirting"
    | "door_panel"
    | "door_frame"
    | "door_pvc_detail"
    | "window_glass"
    | "window_frame"
    | "window_sill";
  isPvc?: boolean;
}

function buildRoomWallPieces(
  room: Room,
  allRooms: Room[],
  openings: WallOpening[],
  floorH: number,
  wallThickFt: number,
  plotW: number,
  plotL: number,
  isGroundFloor: boolean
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

      if (yBottom <= 0.05 && segLen > 0.25) {
        if (isExt && isGroundFloor) {
          pieces.push({
            key: `${room.id}_${w.dir}_${suffix}_plinth`,
            pos: w.horiz ? [midAlong, 0.45, w.fixedCoord] : [w.fixedCoord, 0.45, midAlong],
            size: w.horiz
              ? [segLen, 0.9, wallThickFt + 0.08]
              : [wallThickFt + 0.08, 0.9, segLen],
            repeatU: segLen / 4,
            repeatV: 0.4,
            isExterior: true,
            horiz: w.horiz,
            kind: "plinth",
          });
          if (segH > 1.8) {
            pieces.push({
              key: `${room.id}_${w.dir}_${suffix}_wth`,
              pos: w.horiz ? [midAlong, 1.35, w.fixedCoord] : [w.fixedCoord, 1.35, midAlong],
              size: w.horiz
                ? [segLen, 0.9, wallThickFt + 0.025]
                : [wallThickFt + 0.025, 0.9, segLen],
              repeatU: segLen / 4,
              repeatV: 0.4,
              isExterior: true,
              horiz: w.horiz,
              kind: "weathering",
            });
          }
        } else {
          pieces.push({
            key: `${room.id}_${w.dir}_${suffix}_skirt`,
            pos: w.horiz ? [midAlong, 0.14, w.fixedCoord] : [w.fixedCoord, 0.14, midAlong],
            size: w.horiz
              ? [segLen, 0.28, wallThickFt + 0.05]
              : [wallThickFt + 0.05, 0.28, segLen],
            repeatU: 1,
            repeatV: 1,
            isExterior: false,
            horiz: w.horiz,
            kind: "skirting",
          });
        }
      }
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
          const frameDepth = wallThickFt + 0.08;
          pieces.push({
            key: `${room.id}_${w.dir}_door_${op.id}`,
            pos: w.horiz
              ? [midAlong, midY, w.fixedCoord]
              : [w.fixedCoord, midY, midAlong],
            size: w.horiz
              ? [Math.max(0.3, opLen - 0.22), Math.max(1, opH - 0.12), 0.16]
              : [0.16, Math.max(1, opH - 0.12), Math.max(0.3, opLen - 0.22)],
            repeatU: 1,
            repeatV: 1.5,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "door_panel",
            isPvc: isBathroom,
          });
          // Door jambs + header frame with real depth
          pieces.push(
            {
              key: `${room.id}_${w.dir}_df_l_${op.id}`,
              pos: w.horiz
                ? [w.startCoord + s + 0.06, midY, w.fixedCoord]
                : [w.fixedCoord, midY, w.startCoord + s + 0.06],
              size: w.horiz ? [0.12, opH, frameDepth] : [frameDepth, opH, 0.12],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "door_frame",
              isPvc: isBathroom,
            },
            {
              key: `${room.id}_${w.dir}_df_r_${op.id}`,
              pos: w.horiz
                ? [w.startCoord + e - 0.06, midY, w.fixedCoord]
                : [w.fixedCoord, midY, w.startCoord + e - 0.06],
              size: w.horiz ? [0.12, opH, frameDepth] : [frameDepth, opH, 0.12],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "door_frame",
              isPvc: isBathroom,
            },
            {
              key: `${room.id}_${w.dir}_df_t_${op.id}`,
              pos: w.horiz
                ? [midAlong, sill + opH - 0.06, w.fixedCoord]
                : [w.fixedCoord, sill + opH - 0.06, midAlong],
              size: w.horiz ? [opLen, 0.12, frameDepth] : [frameDepth, 0.12, opLen],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "door_frame",
              isPvc: isBathroom,
            }
          );
          if (isBathroom) {
            // PVC horizontal louver vent slats near bottom
            pieces.push({
              key: `${room.id}_${w.dir}_dpvc_${op.id}`,
              pos: w.horiz
                ? [midAlong, 1.35, w.fixedCoord]
                : [w.fixedCoord, 1.35, midAlong],
              size: w.horiz
                ? [Math.max(0.25, opLen - 0.55), 0.75, 0.2]
                : [0.2, 0.75, Math.max(0.25, opLen - 0.55)],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "door_pvc_detail",
              isPvc: true,
            });
          }
        } else {
          // Aluminum window frames (top/bottom/left/right + center sliding mullion + protruding stone sill)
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
          // Protruding precast window sill
          pieces.push({
            key: `${room.id}_${w.dir}_win_sill_${op.id}`,
            pos: w.horiz
              ? [midAlong, sill - 0.04, w.fixedCoord]
              : [w.fixedCoord, sill - 0.04, midAlong],
            size: w.horiz
              ? [opLen + 0.3, 0.14, wallThickFt + 0.36]
              : [wallThickFt + 0.36, 0.14, opLen + 0.3],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_sill",
          });
          // Bottom sill frame
          pieces.push({
            key: `${room.id}_${w.dir}_win_bot_${op.id}`,
            pos: w.horiz
              ? [midAlong, sill + 0.06, w.fixedCoord]
              : [w.fixedCoord, sill + 0.06, midAlong],
            size: w.horiz
              ? [opLen, 0.12, wallThickFt * 0.78]
              : [wallThickFt * 0.78, 0.12, opLen],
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
              ? [opLen, 0.12, wallThickFt * 0.78]
              : [wallThickFt * 0.78, 0.12, opLen],
            repeatU: 1,
            repeatV: 1,
            isExterior: isExt,
            horiz: w.horiz,
            kind: "window_frame",
          });
          // Left & right side window frames with depth
          pieces.push(
            {
              key: `${room.id}_${w.dir}_win_l_${op.id}`,
              pos: w.horiz
                ? [w.startCoord + s + 0.06, midY, w.fixedCoord]
                : [w.fixedCoord, midY, w.startCoord + s + 0.06],
              size: w.horiz
                ? [0.11, opH, wallThickFt * 0.78]
                : [wallThickFt * 0.78, opH, 0.11],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "window_frame",
            },
            {
              key: `${room.id}_${w.dir}_win_r_${op.id}`,
              pos: w.horiz
                ? [w.startCoord + e - 0.06, midY, w.fixedCoord]
                : [w.fixedCoord, midY, w.startCoord + e - 0.06],
              size: w.horiz
                ? [0.11, opH, wallThickFt * 0.78]
                : [wallThickFt * 0.78, opH, 0.11],
              repeatU: 1,
              repeatV: 1,
              isExterior: isExt,
              horiz: w.horiz,
              kind: "window_frame",
            }
          );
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
  qualityTier,
  timeOfDay,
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
  qualityTier: QualityTier;
  timeOfDay: TimeOfDay;
  exteriorHex: string;
  details: StructureDetailsConfig;
  futureFoundation: boolean;
  textures: PbrTextureCatalog;
  clipPlanes: THREE.Plane[];
}) {
  const isHighQuality = qualityTier === "high";
  const isNight = timeOfDay === "night";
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
          plotL,
          floor.floorIndex === 0
        )
      ),
    [floor.rooms, floor.openings, floor.floorIndex, floorH, wallThickFt, plotW, plotL]
  );

  const allowBevel = qualityTier !== "low" && showSolid;

  return (
    <group position={[0, elevY, 0]}>
      {/* Structural slab with clean light architectural screed + 2ft scale grid */}
      <PbrBoxMesh
        position={[fOx + fW / 2 - plotW / 2, -0.15, fOy + fL / 2 - plotL / 2]}
        size={[fW, 0.3, fL]}
        color="#eceae3"
        roughness={0.86}
        repeatU={1}
        repeatV={1}
        bevel={allowBevel}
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
            metalness={cfg.surface === "porcelain_tile" ? 0.05 : 0.01}
            envMapIntensity={cfg.envMapIntensity}
            textureGroup={textures[cfg.surface]}
            repeatU={r.width / tileFt}
            repeatV={r.length / tileFt}
            offsetSeed={r.id}
            bevel={allowBevel}
            receiveShadow
            showSolid={showSolid}
            showEdges={showEdges}
            edgeColor="#52525b"
            clipPlanes={clipPlanes}
          />
        );
      })}

      {/* Walls, doors (wood or PVC + frame + handle), aluminum windows + sills + glass */}
      {wallPieces.map((wp) => {
        if (wp.kind === "window_glass") {
          return (
            <mesh key={wp.key} position={wp.pos}>
              <boxGeometry args={wp.size} />
              {showSolid ? (
                isHighQuality ? (
                  <meshPhysicalMaterial
                    color="#a2d7d9"
                    transmission={0.65}
                    opacity={0.76}
                    transparent
                    roughness={0.08}
                    ior={1.5}
                    thickness={0.12}
                    envMapIntensity={1.45}
                    clippingPlanes={clipPlanes}
                  />
                ) : (
                  <meshStandardMaterial
                    color="#9ad0d4"
                    transparent
                    opacity={0.44}
                    roughness={0.1}
                    metalness={0.14}
                    envMapIntensity={1.35}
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
                color={showSolid ? "#2c333c" : "#ffffff"}
                roughness={0.32}
                metalness={0.74}
                envMapIntensity={1.1}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          );
        }

        if (wp.kind === "window_sill") {
          return (
            <mesh key={wp.key} position={wp.pos} castShadow={showSolid} receiveShadow={showSolid}>
              <BeveledBoxGeometry size={wp.size} bevel={allowBevel} />
              <meshStandardMaterial
                color={showSolid ? "#dad5ca" : "#ffffff"}
                roughness={0.82}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          );
        }

        if (wp.kind === "door_frame") {
          return (
            <mesh key={wp.key} position={wp.pos} castShadow={showSolid}>
              <boxGeometry args={wp.size} />
              <meshStandardMaterial
                color={showSolid ? (wp.isPvc ? "#dce4ec" : "#6c4627") : "#ffffff"}
                roughness={wp.isPvc ? 0.35 : 0.6}
                clippingPlanes={clipPlanes}
              />
              {showEdges && <Edges color="#18181b" threshold={15} />}
            </mesh>
          );
        }

        if (wp.kind === "door_pvc_detail") {
          return (
            <mesh key={wp.key} position={wp.pos}>
              <boxGeometry args={wp.size} />
              <meshStandardMaterial
                color={showSolid ? "#cbd5e1" : "#ffffff"}
                roughness={0.42}
                clippingPlanes={clipPlanes}
              />
            </mesh>
          );
        }

        if (wp.kind === "plinth") {
          return (
            <PbrBoxMesh
              key={wp.key}
              position={wp.pos}
              size={wp.size}
              color="#63676d"
              roughness={0.92}
              textureGroup={textures.concrete}
              repeatU={wp.repeatU}
              repeatV={wp.repeatV}
              offsetSeed={wp.key}
              bevel={allowBevel}
              castShadow
              receiveShadow
              showSolid={showSolid}
              showEdges={showEdges}
              clipPlanes={clipPlanes}
            />
          );
        }

        if (wp.kind === "weathering") {
          if (!showSolid) return null;
          return (
            <mesh key={wp.key} position={wp.pos} receiveShadow>
              <boxGeometry args={wp.size} />
              <meshStandardMaterial
                color="#b8b3a6"
                roughness={0.94}
                transparent
                opacity={0.28}
                polygonOffset
                polygonOffsetFactor={-1}
                clippingPlanes={clipPlanes}
              />
            </mesh>
          );
        }

        if (wp.kind === "skirting") {
          if (!showSolid) return null;
          return (
            <mesh key={wp.key} position={wp.pos} receiveShadow>
              <boxGeometry args={wp.size} />
              <meshStandardMaterial
                color="#dcd8ce"
                roughness={0.7}
                clippingPlanes={clipPlanes}
              />
            </mesh>
          );
        }

        if (wp.kind === "door_panel") {
          return (
            <group key={wp.key}>
              <PbrBoxMesh
                position={wp.pos}
                size={wp.size}
                color={wp.isPvc ? "#e6eef3" : "#9c6d44"}
                roughness={wp.isPvc ? 0.34 : 0.58}
                textureGroup={wp.isPvc ? undefined : textures.wood_door}
                repeatU={wp.repeatU}
                repeatV={wp.repeatV}
                offsetSeed={wp.key}
                bevel={allowBevel}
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
                    roughness={0.22}
                    clippingPlanes={clipPlanes}
                  />
                </mesh>
              )}
            </group>
          );
        }

        // Exterior painted plaster (with roughness variation) vs Smooth interior white plaster
        return (
          <PbrBoxMesh
            key={wp.key}
            position={wp.pos}
            size={wp.size}
            color={wp.isExterior ? exteriorHex : "#f8f7f3"}
            roughness={wp.isExterior ? 0.88 : 0.76}
            textureGroup={wp.isExterior ? textures.plaster : undefined}
            repeatU={wp.repeatU}
            repeatV={wp.repeatV}
            offsetSeed={wp.key}
            bevel={allowBevel}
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

      {/* Furniture (automatically instanced across repeated GLB types) */}
      <FloorFurnitureLayer3D
        items={floor.furniture}
        plotW={plotW}
        plotL={plotL}
        showSolid={showSolid}
        showEdges={showEdges}
        clipPlanes={clipPlanes}
      />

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
            bevel={allowBevel}
            castShadow
            receiveShadow
            showSolid={showSolid}
            showEdges={showEdges}
            clipPlanes={clipPlanes}
          />
        </group>
      )}

      {/* Warm ceiling lights + architectural night point lights (Medium/High Night mode) */}
      {showSolid &&
        isNight &&
        qualityTier !== "low" &&
        floor.rooms
          .filter((r) => r.width * r.length >= 25)
          .slice(0, 6)
          .map((r) => (
            <group
              key={`nlight_${r.id}`}
              position={[
                r.x + r.width / 2 - plotW / 2,
                floorH - 0.55,
                r.y + r.length / 2 - plotL / 2,
              ]}
            >
              <mesh>
                <cylinderGeometry args={[0.35, 0.35, 0.14, 12]} />
                <meshStandardMaterial
                  color="#fff7e2"
                  emissive="#ffcf7d"
                  emissiveIntensity={2.1}
                  clippingPlanes={clipPlanes}
                />
              </mesh>
              <pointLight
                position={[0, -0.45, 0]}
                intensity={1.35}
                distance={Math.max(16, Math.max(r.width, r.length) * 1.45)}
                decay={2}
                color="#ffd696"
              />
            </group>
          ))}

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
    setQualityTier,
    cutawayPct,
    cutawayAxis,
    uiLeftOpen,
    uiRightOpen,
    uiHidden,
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
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [fpsNotice, setFpsNotice] = useState<string | null>(null);
  const fpsNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (fpsNoticeTimerRef.current) clearTimeout(fpsNoticeTimerRef.current);
    };
  }, []);

  function handleAutoQualityDowngrade(next: QualityTier) {
    setQualityTier(next);
    const msg = `Lowered quality to ${next.toUpperCase()} for smoother FPS`;
    setFpsNotice(msg);
    if (fpsNoticeTimerRef.current) clearTimeout(fpsNoticeTimerRef.current);
    fpsNoticeTimerRef.current = setTimeout(() => setFpsNotice(null), 4000);
  }

  if (!design) return null;

  const dpr: [number, number] =
    qualityTier === "low" ? [1, 1.25] : qualityTier === "medium" ? [1, 1.75] : [1, 2];

  return (
    <div id={canvasId} className="relative w-full h-full bg-[#eef4f8] dark:bg-[#0d1412]">
      {/* Camera View Presets + Presentation Orbit */}
      <div
        className={`glass absolute z-20 flex flex-wrap items-center gap-1 rounded-xl p-1 transition-all duration-200 max-w-[calc(100vw-24px)] ${
          uiHidden
            ? "top-3 left-3"
            : uiLeftOpen
              ? "top-[74px] left-3 lg:left-[284px]"
              : "top-[74px] left-3 lg:left-24"
        }`}
      >
        {(
          [
            { id: "iso", label: "3D View" },
            { id: "aerial", label: "Aerial" },
            { id: "front", label: "Front" },
            { id: "top", label: "Top" },
            { id: "interior", label: "Walkthrough" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setCameraPreset(item.id);
              setPresetTrigger((n) => n + 1);
            }}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition ${
              cameraPreset === item.id
                ? "btn-accent-gradient"
                : "text-zinc-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10"
            }`}
          >
            {item.label}
          </button>
        ))}
        <span className="h-4 w-px bg-black/10 dark:bg-white/15 mx-0.5" />
        <button
          type="button"
          onClick={() => setAutoOrbit((v) => !v)}
          title="Toggle smooth Presentation auto-orbit"
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition ${
            autoOrbit
              ? "btn-accent-gradient"
              : "text-zinc-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10"
          }`}
        >
          {autoOrbit ? "Presenting..." : "Presentation"}
        </button>
      </div>

      {fpsNotice && (
        <div className="glass-strong animate-glass-in fixed bottom-[76px] left-1/2 -translate-x-1/2 z-30 rounded-xl px-3.5 py-2 text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
          {fpsNotice}
        </div>
      )}

      <LoadingProgressOverlay uiHidden={uiHidden} uiRightOpen={uiRightOpen} />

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
                qualityTier={qualityTier}
                timeOfDay={timeOfDay}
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
          autoOrbit={autoOrbit}
          centerX={siteBounds.centerX}
          centerZ={siteBounds.centerZ}
          extent={extent}
          totalHeight={totalHeight}
        />

        <FpsAutoQualityMonitor
          qualityTier={qualityTier}
          onDowngrade={handleAutoQualityDowngrade}
        />
      </Canvas>
    </div>
  );
}
