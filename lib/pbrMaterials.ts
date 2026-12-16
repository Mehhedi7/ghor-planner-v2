"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { QualityTier, Room, RoomType } from "./types";
import { EXTERIOR_PAINTS, ROOM_STYLES } from "./constants";

export type PbrSurfaceKey =
  | "plaster"
  | "porcelain_tile"
  | "bath_tile"
  | "wood_plank"
  | "concrete"
  | "wood_door";

export interface PbrMapUrls {
  diff: string;
  rough?: string;
  normal?: string;
  tileSizeFt: number;
}

export const PBR_SURFACES: Record<PbrSurfaceKey, PbrMapUrls> = {
  plaster: {
    diff: "/textures/plaster/diff.jpg",
    rough: "/textures/plaster/rough.jpg",
    normal: "/textures/plaster/normal.jpg",
    tileSizeFt: 8,
  },
  porcelain_tile: {
    diff: "/textures/porcelain_tile/diff.jpg",
    rough: "/textures/porcelain_tile/rough.jpg",
    normal: "/textures/porcelain_tile/normal.jpg",
    tileSizeFt: 4,
  },
  bath_tile: {
    diff: "/textures/bath_tile/diff.jpg",
    rough: "/textures/bath_tile/rough.jpg",
    tileSizeFt: 3,
  },
  wood_plank: {
    diff: "/textures/wood_plank/diff.jpg",
    rough: "/textures/wood_plank/rough.jpg",
    normal: "/textures/wood_plank/normal.jpg",
    tileSizeFt: 5,
  },
  concrete: {
    diff: "/textures/concrete/diff.jpg",
    rough: "/textures/concrete/rough.jpg",
    normal: "/textures/concrete/normal.jpg",
    tileSizeFt: 8,
  },
  wood_door: {
    diff: "/textures/wood_door/diff.jpg",
    tileSizeFt: 4,
  },
};

export interface LoadedTextureGroup {
  diff: THREE.Texture | null;
  rough: THREE.Texture | null;
  normal: THREE.Texture | null;
}

export type PbrTextureCatalog = Partial<Record<PbrSurfaceKey, LoadedTextureGroup>>;

const textureCache = new Map<string, THREE.Texture>();
const pendingLoads = new Map<string, Promise<THREE.Texture | null>>();

function loadCachedTexture(
  url: string,
  isColor: boolean
): Promise<THREE.Texture | null> {
  const existing = textureCache.get(url);
  if (existing) return Promise.resolve(existing);

  const inflight = pendingLoads.get(url);
  if (inflight) return inflight;

  const loader = new THREE.TextureLoader();
  const promise = new Promise<THREE.Texture | null>((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        textureCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      () => {
        resolve(null);
      }
    );
  });

  pendingLoads.set(url, promise);
  return promise;
}

/**
 * Lazy-loads CC0 1k PBR textures once cleanly respecting quality tier:
 * - Low: diffuse maps only (~2.7 MB total across all 6 materials)
 * - Medium / High: adds roughness & normal maps
 */
export function usePbrTextureCatalog(
  qualityTier: QualityTier,
  enabled: boolean
): PbrTextureCatalog {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const includeMaps = qualityTier !== "low";

    const jobs: Array<Promise<unknown>> = [];
    (Object.keys(PBR_SURFACES) as PbrSurfaceKey[]).forEach((key) => {
      const cfg = PBR_SURFACES[key];
      jobs.push(
        loadCachedTexture(cfg.diff, true).then((t) => {
          if (t && !cancelled) setVersion((v) => v + 1);
        })
      );
      if (includeMaps && cfg.rough) {
        jobs.push(
          loadCachedTexture(cfg.rough, false).then((t) => {
            if (t && !cancelled) setVersion((v) => v + 1);
          })
        );
      }
      if (includeMaps && cfg.normal) {
        jobs.push(
          loadCachedTexture(cfg.normal, false).then((t) => {
            if (t && !cancelled) setVersion((v) => v + 1);
          })
        );
      }
    });

    void Promise.allSettled(jobs);
    return () => {
      cancelled = true;
    };
  }, [qualityTier, enabled]);

  return useMemo(() => {
    void version;
    const out: PbrTextureCatalog = {};
    if (!enabled) return out;
    const includeMaps = qualityTier !== "low";
    (Object.keys(PBR_SURFACES) as PbrSurfaceKey[]).forEach((key) => {
      const cfg = PBR_SURFACES[key];
      out[key] = {
        diff: textureCache.get(cfg.diff) ?? null,
        rough: includeMaps && cfg.rough ? textureCache.get(cfg.rough) ?? null : null,
        normal: includeMaps && cfg.normal ? textureCache.get(cfg.normal) ?? null : null,
      };
    });
    return out;
  }, [qualityTier, enabled, version]);
}

function hashSeedOffset(seed?: string): [number, number] {
  if (!seed) return [0, 0];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = ((h >>> 0) % 100) / 100;
  const v = (((h >>> 8) >>> 0) % 100) / 100;
  return [u, v];
}

export function useScaledPbrMaps(
  group: LoadedTextureGroup | undefined,
  repeatU: number,
  repeatV: number,
  offsetSeed?: string
): LoadedTextureGroup {
  const rU = Math.max(0.5, Math.round(repeatU * 4) / 4);
  const rV = Math.max(0.5, Math.round(repeatV * 4) / 4);
  const [offU, offV] = useMemo(() => hashSeedOffset(offsetSeed), [offsetSeed]);

  const scaled = useMemo<LoadedTextureGroup>(() => {
    const cloneScaled = (tex: THREE.Texture | null | undefined) => {
      if (!tex) return null;
      const c = tex.clone();
      c.repeat.set(rU, rV);
      c.offset.set(offU, offV);
      c.needsUpdate = true;
      return c;
    };
    return {
      diff: cloneScaled(group?.diff),
      rough: cloneScaled(group?.rough),
      normal: cloneScaled(group?.normal),
    };
  }, [group?.diff, group?.rough, group?.normal, rU, rV, offU, offV]);

  useEffect(() => {
    return () => {
      scaled.diff?.dispose();
      scaled.rough?.dispose();
      scaled.normal?.dispose();
    };
  }, [scaled]);

  return scaled;
}

export function getRoomFloorPbrConfig(type: RoomType): {
  surface: PbrSurfaceKey;
  tint: string;
  roughness: number;
  envMapIntensity: number;
} {
  const st = ROOM_STYLES[type] || ROOM_STYLES.bedroom;
  switch (type) {
    case "bedroom":
    case "master_bedroom":
      return { surface: "wood_plank", tint: "#f0e3d0", roughness: 0.44, envMapIntensity: 0.92 };
    case "bathroom":
      return { surface: "bath_tile", tint: "#eef6ff", roughness: 0.16, envMapIntensity: 1.35 };
    case "drawing":
    case "dining":
    case "corridor":
      return { surface: "porcelain_tile", tint: "#f8f4ee", roughness: 0.24, envMapIntensity: 1.18 };
    case "kitchen":
      return { surface: "porcelain_tile", tint: "#e9edf2", roughness: 0.28, envMapIntensity: 1.08 };
    case "prayer":
      return { surface: "porcelain_tile", tint: "#e0f2e6", roughness: 0.34, envMapIntensity: 1.0 };
    case "veranda":
    case "garage":
    case "store":
    case "lift":
    case "staircase":
      return { surface: "concrete", tint: st.fill, roughness: 0.9, envMapIntensity: 0.55 };
    default:
      return { surface: "porcelain_tile", tint: st.fill, roughness: 0.42, envMapIntensity: 0.95 };
  }
}

export function isExteriorRoomWall(
  room: Room,
  wall: "north" | "south" | "east" | "west",
  allRooms: Room[]
): boolean {
  let px = room.x + room.width / 2;
  let py = room.y + room.length / 2;
  const probe = 1.0;

  if (wall === "north") py = room.y - probe;
  else if (wall === "south") py = room.y + room.length + probe;
  else if (wall === "west") px = room.x - probe;
  else px = room.x + room.width + probe;

  return !allRooms.some(
    (other) =>
      other.id !== room.id &&
      px >= other.x &&
      px <= other.x + other.width &&
      py >= other.y &&
      py <= other.y + other.length
  );
}

export function getExteriorPaintHex(id?: keyof typeof EXTERIOR_PAINTS): string {
  if (!id || !EXTERIOR_PAINTS[id]) return EXTERIOR_PAINTS.off_white.hex;
  return EXTERIOR_PAINTS[id].hex;
}
