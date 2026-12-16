"use client";

import React, { Component, Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { Edges, useGLTF } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FurnitureItem, FurnitureType } from "@/lib/types";

const GLB_MODEL_MAP: Partial<Record<FurnitureType, string>> = {
  bed_double: "/models/bed_double.glb",
  bed_single: "/models/bed_single.glb",
  sofa: "/models/sofa.glb",
  coffee_table: "/models/coffee_table.glb",
  dining_table: "/models/dining_table.glb",
  wardrobe: "/models/wardrobe.glb",
  study_table: "/models/study_table.glb",
  tv_unit: "/models/tv_unit.glb",
  kitchen_counter: "/models/kitchen_counter.glb",
  fridge: "/models/fridge.glb",
  sink: "/models/sink.glb",
  commode: "/models/commode.glb",
  shower: "/models/shower.glb",
  book_rack: "/models/book_rack.glb",
  shoe_rack: "/models/shoe_rack.glb",
};

function normalizeGlbMaterial(
  mat: THREE.Material,
  clipPlanes: THREE.Plane[]
): THREE.Material {
  const cm = mat.clone();
  cm.clippingPlanes = clipPlanes;
  cm.clipShadows = true;
  if (cm instanceof THREE.MeshStandardMaterial) {
    cm.envMapIntensity = 1.05;
    const hsl = { h: 0, s: 0, l: 0 };
    cm.color.getHSL(hsl);
    // Replace harsh saturated dark-red or navy blocks with natural warm taupe/wood
    const isHarshRed = (hsl.h < 0.05 || hsl.h > 0.93) && hsl.s > 0.45 && hsl.l < 0.35;
    const isHarshNavy = hsl.h > 0.56 && hsl.h < 0.72 && hsl.s > 0.4 && hsl.l < 0.28;
    if (isHarshRed || isHarshNavy) {
      cm.color.setHSL(0.09, 0.2, Math.max(0.35, hsl.l + 0.14));
    }
  }
  cm.needsUpdate = true;
  return cm;
}

function BeveledBox({
  size,
  radius = 0.06,
}: {
  size: [number, number, number];
  radius?: number;
}) {
  const r = Math.min(radius, size[0] * 0.2, size[1] * 0.2, size[2] * 0.2);
  const geom = useMemo(() => {
    if (r <= 0.01) return null;
    return new RoundedBoxGeometry(size[0], size[1], size[2], 2, r);
  }, [size, r]);

  useEffect(() => {
    return () => {
      geom?.dispose();
    };
  }, [geom]);

  if (geom) return <primitive object={geom} attach="geometry" />;
  return <boxGeometry args={size} />;
}

class ModelErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface NormalizedGlbPart {
  geom: THREE.BufferGeometry;
  mat: THREE.Material;
  localMatrix: THREE.Matrix4;
}

/**
 * Normalizes multi-mesh GLBs into unit space [1x1x1 centered on X/Z, base y=0]
 * so repeated items on a floor share GPU InstancedMesh draw calls cleanly.
 */
function GlbInstancedParts({
  url,
  items,
  plotW,
  plotL,
  clipPlanes,
}: {
  url: string;
  items: FurnitureItem[];
  plotW: number;
  plotL: number;
  clipPlanes: THREE.Plane[];
}) {
  const { scene } = useGLTF(url, "/draco/");
  const invalidate = useThree((s) => s.invalidate);

  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const rootBox = new THREE.Box3().setFromObject(scene);
    const rootSize = rootBox.getSize(new THREE.Vector3());
    const rootCenter = rootBox.getCenter(new THREE.Vector3());
    const normScale = new THREE.Matrix4().makeScale(
      1 / Math.max(0.05, rootSize.x),
      1 / Math.max(0.05, rootSize.y),
      1 / Math.max(0.05, rootSize.z)
    );
    const normTranslate = new THREE.Matrix4().makeTranslation(
      -rootCenter.x,
      -rootBox.min.y,
      -rootCenter.z
    );
    const toUnit = new THREE.Matrix4().multiplyMatrices(normScale, normTranslate);

    const collected: NormalizedGlbPart[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        const srcMat = Array.isArray(obj.material)
          ? obj.material[0]
          : obj.material;
        if (!srcMat) return;
        const mat = normalizeGlbMaterial(srcMat, clipPlanes);
        const localMatrix = new THREE.Matrix4().multiplyMatrices(
          toUnit,
          obj.matrixWorld
        );
        collected.push({ geom: obj.geometry, mat, localMatrix });
      }
    });
    return collected;
  }, [scene, clipPlanes]);

  useEffect(() => {
    return () => {
      parts.forEach((p) => p.mat.dispose());
    };
  }, [parts]);

  return (
    <>
      {parts.map((part, pIdx) => (
        <SingleGlbPartInstancedMesh
          key={`${url}_p_${pIdx}`}
          part={part}
          items={items}
          plotW={plotW}
          plotL={plotL}
          invalidate={invalidate}
        />
      ))}
      {items[0]?.type === "dining_table" &&
        items.map((item) => {
          const cx = item.x + item.width / 2 - plotW / 2;
          const cz = item.y + item.length / 2 - plotL / 2;
          const rotY = -(item.rotation * Math.PI) / 180;
          return (
            <group key={`idc_${item.id}`} position={[cx, 0.06, cz]} rotation={[0, rotY, 0]}>
              <Suspense fallback={null}>
                <InstancedDiningChairs
                  tableW={item.width}
                  tableL={item.length}
                  showSolid
                  clipPlanes={clipPlanes}
                />
              </Suspense>
            </group>
          );
        })}
    </>
  );
}

function SingleGlbPartInstancedMesh({
  part,
  items,
  plotW,
  plotL,
  invalidate,
}: {
  part: NormalizedGlbPart;
  items: FurnitureItem[];
  plotW: number;
  plotL: number;
  invalidate: () => void;
}) {
  const ref = useRef<THREE.InstancedMesh | null>(null);

  useEffect(() => {
    const inst = ref.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();
    items.forEach((item, idx) => {
      const cx = item.x + item.width / 2 - plotW / 2;
      const cz = item.y + item.length / 2 - plotL / 2;
      const rotY = -(item.rotation * Math.PI) / 180;
      const h = Math.max(0.4, item.height || 2.5);
      dummy.position.set(cx, 0.06, cz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(item.width, h, item.length);
      dummy.updateMatrix();
      mat4.multiplyMatrices(dummy.matrix, part.localMatrix);
      inst.setMatrixAt(idx, mat4);
    });
    inst.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [items, part, plotW, plotL, invalidate]);

  return (
    <instancedMesh
      ref={ref}
      args={[part.geom, part.mat, items.length]}
      castShadow
      receiveShadow
    />
  );
}

/**
 * Instanced chairs around dining tables using a single InstancedMesh draw call.
 */
function InstancedDiningChairs({
  tableW,
  tableL,
  showSolid,
  clipPlanes,
}: {
  tableW: number;
  tableL: number;
  showSolid: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const { scene } = useGLTF("/models/dining_chair.glb", "/draco/");
  const invalidate = useThree((s) => s.invalidate);

  const chairPart = useMemo(() => {
    scene.updateMatrixWorld(true);
    let foundMesh: THREE.Mesh | null = null;
    scene.traverse((obj) => {
      if (!foundMesh && obj instanceof THREE.Mesh && obj.geometry) {
        foundMesh = obj;
      }
    });
    if (!foundMesh) return null;

    const mesh = foundMesh as THREE.Mesh;
    const box = new THREE.Box3().setFromObject(mesh);
    const sz = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const sy = 2.9 / Math.max(0.05, sz.y);
    const sx = 1.4 / Math.max(0.05, sz.x);
    const szScale = 1.4 / Math.max(0.05, sz.z);

    // Local normalization matrix: meshWorld -> centered floor base -> scaled to 1.4'x2.9'x1.4'
    const baseMat = new THREE.Matrix4()
      .makeScale(sx, sy, szScale)
      .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z))
      .multiply(mesh.matrixWorld);

    const foundMat = Array.isArray(mesh.material)
      ? mesh.material[0]
      : mesh.material;
    const mat =
      foundMat instanceof THREE.MeshStandardMaterial
        ? foundMat.clone()
        : new THREE.MeshStandardMaterial({
            color: showSolid ? "#8d6847" : "#ffffff",
            roughness: 0.65,
          });
    mat.clippingPlanes = clipPlanes;
    mat.clipShadows = true;
    mat.needsUpdate = true;

    return { geom: mesh.geometry, mat, baseMat };
  }, [scene, showSolid, clipPlanes]);

  const placements = useMemo(() => {
    const seatsPerSide = tableW >= 4.5 ? 2 : 1;
    const list: Array<{ pos: [number, number, number]; rotY: number }> = [];
    for (let i = 0; i < seatsPerSide; i++) {
      const dx =
        seatsPerSide === 1
          ? 0
          : -tableW * 0.25 + (tableW * 0.5 * i) / Math.max(1, seatsPerSide - 1);
      list.push({ pos: [dx, 0, -tableL / 2 - 0.55], rotY: 0 });
      list.push({ pos: [dx, 0, tableL / 2 + 0.55], rotY: Math.PI });
    }
    list.push({ pos: [-tableW / 2 - 0.55, 0, 0], rotY: Math.PI / 2 });
    list.push({ pos: [tableW / 2 + 0.55, 0, 0], rotY: -Math.PI / 2 });
    return list;
  }, [tableW, tableL]);

  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  useEffect(() => {
    const inst = meshRef.current;
    if (!inst || !chairPart) return;
    const dummy = new THREE.Object3D();
    const finalMat = new THREE.Matrix4();
    placements.forEach((p, idx) => {
      dummy.position.set(p.pos[0], p.pos[1], p.pos[2]);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      finalMat.copy(dummy.matrix).multiply(chairPart.baseMat);
      inst.setMatrixAt(idx, finalMat);
    });
    inst.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [placements, chairPart, invalidate]);

  useEffect(() => {
    return () => {
      chairPart?.mat.dispose();
    };
  }, [chairPart]);

  if (!chairPart || !showSolid) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[chairPart.geom, chairPart.mat, placements.length]}
      castShadow
      receiveShadow
    />
  );
}

function GlbFurnitureModel({
  url,
  item,
  clipPlanes,
}: {
  url: string;
  item: FurnitureItem;
  clipPlanes: THREE.Plane[];
}) {
  const { scene } = useGLTF(url, "/draco/");
  const invalidate = useThree((s) => s.invalidate);

  const { prepared, offset, scale } = useMemo(() => {
    const clone = scene.clone(true);
    const clonedMaterials: THREE.Material[] = [];

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          const updated = mats.map((m) => {
            const cm = normalizeGlbMaterial(m, clipPlanes);
            clonedMaterials.push(cm);
            return cm;
          });
          child.material = Array.isArray(child.material)
            ? updated
            : updated[0];
        }
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const targetH = Math.max(0.4, item.height || 2.5);
    const sx = item.width / Math.max(0.05, size.x);
    const sy = targetH / Math.max(0.05, size.y);
    const sz = item.length / Math.max(0.05, size.z);

    return {
      prepared: { clone, clonedMaterials },
      scale: [sx, sy, sz] as [number, number, number],
      offset: [-center.x * sx, -box.min.y * sy, -center.z * sz] as [
        number,
        number,
        number
      ],
    };
  }, [scene, item.width, item.length, item.height, clipPlanes]);

  useEffect(() => {
    invalidate();
    return () => {
      prepared.clonedMaterials.forEach((m) => m.dispose());
    };
  }, [prepared, invalidate]);

  return (
    <group>
      <primitive object={prepared.clone} position={offset} scale={scale} />
      {item.type === "dining_table" && (
        <Suspense fallback={null}>
          <InstancedDiningChairs
            tableW={item.width}
            tableL={item.length}
            showSolid
            clipPlanes={clipPlanes}
          />
        </Suspense>
      )}
    </group>
  );
}

/**
 * Multi-part detailed procedural Three.js fallback for every furniture type
 * (natural wood, soft fabric, white porcelain, brushed steel; also renders cleanly in wireframe mode).
 */
function PrimitiveFurnitureMesh({
  item,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  item: FurnitureItem;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const w = item.width;
  const l = item.length;
  const h = Math.max(0.2, item.height || 2.5);
  const edgeCol = "#27272a";

  const mat = (color: string, roughness = 0.65, metalness = 0.04) => (
    <meshStandardMaterial
      color={showSolid ? color : "#ffffff"}
      roughness={roughness}
      metalness={metalness}
      polygonOffset={showEdges}
      polygonOffsetFactor={1}
      clippingPlanes={clipPlanes}
      clipShadows
    />
  );

  switch (item.type) {
    case "bed_single":
    case "bed_double": {
      const isDouble = item.type === "bed_double";
      return (
        <group>
          {/* Wooden bed frame base */}
          <mesh position={[0, 0.55, 0]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w, 0.85, l]} />
            {mat("#8c623d", 0.62)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Headboard */}
          <mesh position={[0, 1.55, -l / 2 + 0.16]} castShadow={showSolid}>
            <boxGeometry args={[w, 2.3, 0.28]} />
            {mat("#734e2e", 0.58)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Soft Mattress */}
          <mesh position={[0, 1.18, 0.1]} castShadow={showSolid} receiveShadow={showSolid}>
            <BeveledBox size={[w - 0.25, 0.55, l - 0.35]} radius={0.08} />
            {mat("#f3efe6", 0.85)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Blanket cover */}
          <mesh position={[0, 1.46, l * 0.18]} receiveShadow={showSolid}>
            <BeveledBox size={[w - 0.22, 0.12, l * 0.56]} radius={0.04} />
            {mat("#9fb39f", 0.9)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Pillows */}
          {(isDouble ? [-w * 0.23, w * 0.23] : [0]).map((px, i) => (
            <mesh key={i} position={[px, 1.56, -l * 0.32]} castShadow={showSolid}>
              <BeveledBox size={[w * (isDouble ? 0.36 : 0.6), 0.26, 1.1]} radius={0.07} />
              {mat("#faf8f5", 0.88)}
              {showEdges && <Edges color={edgeCol} threshold={15} />}
            </mesh>
          ))}
        </group>
      );
    }

    case "sofa":
      return (
        <group>
          {/* Seat base */}
          <mesh position={[0, 0.72, 0.12]} castShadow={showSolid} receiveShadow={showSolid}>
            <BeveledBox size={[w - 0.6, 1.0, l - 0.3]} radius={0.1} />
            {mat("#b5bdb3", 0.82)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Backrest */}
          <mesh position={[0, 1.55, -l / 2 + 0.3]} castShadow={showSolid}>
            <BeveledBox size={[w, 2.2, 0.55]} radius={0.1} />
            {mat("#a3ada0", 0.85)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Armrests */}
          {[-w / 2 + 0.25, w / 2 - 0.25].map((ax, i) => (
            <mesh key={i} position={[ax, 1.1, 0.1]} castShadow={showSolid}>
              <BeveledBox size={[0.48, 1.5, l - 0.2]} radius={0.08} />
              {mat("#96a194", 0.85)}
              {showEdges && <Edges color={edgeCol} threshold={15} />}
            </mesh>
          ))}
        </group>
      );

    case "dining_table":
      return (
        <group>
          {/* Tabletop */}
          <mesh position={[0, 2.38, 0]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w, 0.2, l]} />
            {mat("#996e46", 0.52)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* 4 wooden legs */}
          {[
            [-w / 2 + 0.25, -l / 2 + 0.25],
            [w / 2 - 0.25, -l / 2 + 0.25],
            [-w / 2 + 0.25, l / 2 - 0.25],
            [w / 2 - 0.25, l / 2 - 0.25],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 1.15, lz]} castShadow={showSolid}>
              <boxGeometry args={[0.24, 2.3, 0.24]} />
              {mat("#755233", 0.6)}
            </mesh>
          ))}
          {/* Surrounding Chairs */}
          {[
            { pos: [-w * 0.25, 0, -l / 2 - 0.45] as [number, number, number], rot: 0 },
            { pos: [w * 0.25, 0, -l / 2 - 0.45] as [number, number, number], rot: 0 },
            { pos: [-w * 0.25, 0, l / 2 + 0.45] as [number, number, number], rot: Math.PI },
            { pos: [w * 0.25, 0, l / 2 + 0.45] as [number, number, number], rot: Math.PI },
          ].map((ch, idx) => (
            <group key={idx} position={ch.pos} rotation={[0, ch.rot, 0]}>
              <mesh position={[0, 1.35, 0]} castShadow={showSolid}>
                <boxGeometry args={[1.3, 0.16, 1.25]} />
                {mat("#a87d56", 0.6)}
                {showEdges && <Edges color={edgeCol} threshold={15} />}
              </mesh>
              <mesh position={[0, 2.1, -0.55]} castShadow={showSolid}>
                <boxGeometry args={[1.3, 1.45, 0.14]} />
                {mat("#8c623d", 0.6)}
                {showEdges && <Edges color={edgeCol} threshold={15} />}
              </mesh>
            </group>
          ))}
        </group>
      );

    case "wardrobe":
      return (
        <group>
          <mesh position={[0, h / 2, 0]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w, h, l]} />
            {mat("#845c3c", 0.58)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[0, h / 2, l / 2 + 0.02]}>
            <boxGeometry args={[0.06, h - 0.3, 0.04]} />
            {mat("#523721", 0.5)}
          </mesh>
          {[-0.22, 0.22].map((hx, idx) => (
            <mesh key={idx} position={[hx, h * 0.52, l / 2 + 0.06]}>
              <boxGeometry args={[0.08, 0.65, 0.08]} />
              {mat("#d4d4d8", 0.25, 0.8)}
            </mesh>
          ))}
        </group>
      );

    case "kitchen_counter":
      return (
        <group>
          {/* Base Cabinet */}
          <mesh position={[0, 1.38, 0]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w, 2.75, l]} />
            {mat("#dfe3e8", 0.5)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Granite / stone countertop */}
          <mesh position={[0, 2.84, 0]} castShadow={showSolid}>
            <boxGeometry args={[w + 0.1, 0.18, l + 0.12]} />
            {mat("#475569", 0.35, 0.12)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {/* Stove burners */}
          {[-w * 0.22, -w * 0.08].map((bx, i) => (
            <mesh key={i} position={[bx, 2.95, 0]}>
              <cylinderGeometry args={[0.32, 0.36, 0.06, 14]} />
              {mat("#27272a", 0.4, 0.6)}
            </mesh>
          ))}
          {/* Stainless Sink Basin & Tap */}
          <mesh position={[w * 0.25, 2.94, 0]}>
            <boxGeometry args={[1.4, 0.06, 1.1]} />
            {mat("#cbd5e1", 0.28, 0.78)}
          </mesh>
          <mesh position={[w * 0.25, 3.28, -l * 0.32]}>
            <cylinderGeometry args={[0.06, 0.06, 0.65, 8]} />
            {mat("#e2e8f0", 0.2, 0.88)}
          </mesh>
        </group>
      );

    case "commode":
      return (
        <group>
          <mesh position={[0, 1.35, -l * 0.32]} castShadow={showSolid}>
            <boxGeometry args={[w * 0.85, 2.5, 0.65]} />
            {mat("#fafaf8", 0.2, 0.05)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[0, 0.72, 0.25]} castShadow={showSolid}>
            <cylinderGeometry args={[w * 0.38, w * 0.3, 1.38, 16]} />
            {mat("#ffffff", 0.18, 0.05)}
            {showEdges && <Edges color={edgeCol} threshold={20} />}
          </mesh>
        </group>
      );

    case "sink":
      return (
        <group>
          <mesh position={[0, 1.25, -l * 0.15]} castShadow={showSolid}>
            <cylinderGeometry args={[0.32, 0.38, 2.5, 12]} />
            {mat("#f8fafc", 0.2)}
          </mesh>
          <mesh position={[0, 2.58, 0]} castShadow={showSolid}>
            <boxGeometry args={[w, 0.48, l]} />
            {mat("#ffffff", 0.18)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[0, 3.05, -l * 0.32]}>
            <cylinderGeometry args={[0.05, 0.05, 0.48, 8]} />
            {mat("#d4d4d8", 0.2, 0.88)}
          </mesh>
        </group>
      );

    case "ceiling_fan":
      return (
        <group position={[0, Math.max(7.2, h - 0.5), 0]}>
          {/* Ceiling downrod */}
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 1.2, 8]} />
            {mat("#d4d4d8", 0.3, 0.7)}
          </mesh>
          {/* Motor hub */}
          <mesh>
            <cylinderGeometry args={[0.45, 0.48, 0.35, 16]} />
            {mat("#f4f4f5", 0.35, 0.25)}
            {showEdges && <Edges color={edgeCol} threshold={20} />}
          </mesh>
          {/* 3 Blades */}
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[w * 0.26, 0, 0]} rotation={[0.12, 0, 0]}>
                <boxGeometry args={[w * 0.42, 0.04, 0.35]} />
                {mat("#e4e4e7", 0.35, 0.3)}
                {showEdges && <Edges color={edgeCol} threshold={15} />}
              </mesh>
            </group>
          ))}
        </group>
      );

    case "split_ac":
      return (
        <group position={[0, Math.max(6.8, h - 0.6), 0]}>
          <mesh castShadow={showSolid}>
            <boxGeometry args={[w, 0.92, l]} />
            {mat("#fafafa", 0.28)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[0, -0.32, l / 2 + 0.02]}>
            <boxGeometry args={[w - 0.3, 0.14, 0.04]} />
            {mat("#94a3b8", 0.3, 0.4)}
          </mesh>
        </group>
      );

    case "prayer_mat":
      return (
        <group>
          <mesh position={[0, 0.04, 0]} receiveShadow={showSolid}>
            <boxGeometry args={[w, 0.07, l]} />
            {mat("#1f6b47", 0.9)}
            {showEdges && <Edges color="#14532d" threshold={15} />}
          </mesh>
          {/* Cream inner mihrab arch trim */}
          <mesh position={[0, 0.08, 0]} receiveShadow={showSolid}>
            <boxGeometry args={[w * 0.72, 0.02, l * 0.78]} />
            {mat("#d9c8a9", 0.85)}
          </mesh>
        </group>
      );

    case "car":
      return (
        <group>
          <mesh position={[0, 1.35, 0]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w * 0.92, 1.45, l * 0.94]} />
            {mat("#708294", 0.35, 0.38)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[0, 2.55, -l * 0.04]} castShadow={showSolid}>
            <boxGeometry args={[w * 0.8, 1.25, l * 0.48]} />
            {mat("#475569", 0.22, 0.3)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          {[
            [-w * 0.45, 0.72, l * 0.28],
            [w * 0.45, 0.72, l * 0.28],
            [-w * 0.45, 0.72, -l * 0.28],
            [w * 0.45, 0.72, -l * 0.28],
          ].map(([wx, wy, wz], idx) => (
            <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.78, 0.78, 0.58, 12]} />
              {mat("#27272a", 0.8)}
            </mesh>
          ))}
        </group>
      );

    case "study_table":
      return (
        <group>
          <mesh position={[0, 2.38, -0.25]} castShadow={showSolid} receiveShadow={showSolid}>
            <boxGeometry args={[w, 0.16, l * 0.72]} />
            {mat("#a3754a", 0.55)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[w * 0.32, 1.15, -0.25]} castShadow={showSolid}>
            <boxGeometry args={[w * 0.28, 2.3, l * 0.66]} />
            {mat("#8c623d", 0.6)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
          <mesh position={[-w * 0.42, 1.15, -0.25]} castShadow={showSolid}>
            <boxGeometry args={[0.2, 2.3, l * 0.64]} />
            {mat("#755233", 0.6)}
          </mesh>
          {/* Chair */}
          <mesh position={[0, 1.35, l * 0.35]} castShadow={showSolid}>
            <boxGeometry args={[1.35, 0.16, 1.25]} />
            {mat("#64748b", 0.7)}
            {showEdges && <Edges color={edgeCol} threshold={15} />}
          </mesh>
        </group>
      );

    default:
      return (
        <mesh position={[0, h / 2, 0]} castShadow={showSolid} receiveShadow={showSolid}>
          <boxGeometry args={[w, h, l]} />
          {mat("#c9b89f", 0.65)}
          {showEdges && <Edges color={edgeCol} threshold={15} />}
        </mesh>
      );
  }
}

export function FurnitureItem3D({
  item,
  plotW,
  plotL,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  item: FurnitureItem;
  plotW: number;
  plotL: number;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const cx = item.x + item.width / 2 - plotW / 2;
  const cz = item.y + item.length / 2 - plotL / 2;
  const rotY = -(item.rotation * Math.PI) / 180;
  const glbUrl = GLB_MODEL_MAP[item.type];

  const fallback = (
    <PrimitiveFurnitureMesh
      item={item}
      showSolid={showSolid}
      showEdges={showEdges}
      clipPlanes={clipPlanes}
    />
  );

  // Use crisp primitive meshes in wireframe mode, and lazy CC0 GLBs in realistic/both mode
  return (
    <group position={[cx, 0.06, cz]} rotation={[0, rotY, 0]}>
      {glbUrl && showSolid ? (
        <ModelErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <GlbFurnitureModel url={glbUrl} item={item} clipPlanes={clipPlanes} />
          </Suspense>
        </ModelErrorBoundary>
      ) : (
        fallback
      )}
    </group>
  );
}

/**
 * Renders an entire floor's furniture using GPU InstancedMesh whenever >= 2
 * items share the same CC0 GLB model, falling back cleanly otherwise.
 */
export function FloorFurnitureLayer3D({
  items,
  plotW,
  plotL,
  showSolid,
  showEdges,
  clipPlanes,
}: {
  items: FurnitureItem[];
  plotW: number;
  plotL: number;
  showSolid: boolean;
  showEdges: boolean;
  clipPlanes: THREE.Plane[];
}) {
  const { instancedGroups, singleItems } = useMemo(() => {
    const byType = new Map<FurnitureType, FurnitureItem[]>();
    items.forEach((item) => {
      const list = byType.get(item.type) || [];
      list.push(item);
      byType.set(item.type, list);
    });

    const groups: Array<{
      type: FurnitureType;
      url: string;
      items: FurnitureItem[];
    }> = [];
    const singles: FurnitureItem[] = [];

    byType.forEach((group, type) => {
      const url = GLB_MODEL_MAP[type];
      if (url && showSolid && group.length >= 2) {
        groups.push({ type, url, items: group });
      } else {
        singles.push(...group);
      }
    });

    return { instancedGroups: groups, singleItems: singles };
  }, [items, showSolid]);

  return (
    <group>
      {instancedGroups.map((grp) => {
        const fallback = grp.items.map((item) => {
          const cx = item.x + item.width / 2 - plotW / 2;
          const cz = item.y + item.length / 2 - plotL / 2;
          const rotY = -(item.rotation * Math.PI) / 180;
          return (
            <group key={`fb_${item.id}`} position={[cx, 0.06, cz]} rotation={[0, rotY, 0]}>
              <PrimitiveFurnitureMesh
                item={item}
                showSolid={showSolid}
                showEdges={showEdges}
                clipPlanes={clipPlanes}
              />
            </group>
          );
        });
        return (
          <ModelErrorBoundary key={`inst_${grp.type}`} fallback={fallback}>
            <Suspense fallback={fallback}>
              <GlbInstancedParts
                url={grp.url}
                items={grp.items}
                plotW={plotW}
                plotL={plotL}
                clipPlanes={clipPlanes}
              />
            </Suspense>
          </ModelErrorBoundary>
        );
      })}

      {singleItems.map((item) => (
        <FurnitureItem3D
          key={item.id}
          item={item}
          plotW={plotW}
          plotL={plotL}
          showSolid={showSolid}
          showEdges={showEdges}
          clipPlanes={clipPlanes}
        />
      ))}
    </group>
  );
}
