"use client";

import React, { Component, Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  ContactShadows,
  Environment,
  Lightformer,
  SoftShadows,
  useEnvironment,
} from "@react-three/drei";
import {
  Bloom,
  EffectComposer,
  HueSaturation,
  N8AO,
  SMAA,
  Vignette,
} from "@react-three/postprocessing";
import { Render3DMode } from "@/store/usePlannerStore";
import { QualityTier, TimeOfDay } from "@/lib/types";

interface TimePreset {
  sunOffset: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientIntensity: number;
  envIntensity: number;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  interiorFillIntensity: number;
}

const TIME_PRESETS: Record<TimeOfDay, TimePreset> = {
  morning: {
    sunOffset: [1.05, 0.72, -0.25],
    sunColor: "#ffe9cc",
    sunIntensity: 1.85,
    hemiSky: "#cce6ff",
    hemiGround: "#dfd5c7",
    hemiIntensity: 0.58,
    ambientIntensity: 0.3,
    envIntensity: 0.78,
    skyTop: "#7bb6e8",
    skyBottom: "#f5efe6",
    groundColor: "#dce0d5",
    interiorFillIntensity: 0.25,
  },
  noon: {
    sunOffset: [0.55, 1.35, 0.48],
    sunColor: "#fffdf6",
    sunIntensity: 2.15,
    hemiSky: "#d7edff",
    hemiGround: "#dcd8cf",
    hemiIntensity: 0.66,
    ambientIntensity: 0.36,
    envIntensity: 0.92,
    skyTop: "#65aee6",
    skyBottom: "#edf5fa",
    groundColor: "#dfe3da",
    interiorFillIntensity: 0.22,
  },
  golden_hour: {
    sunOffset: [-1.15, 0.42, 0.55],
    sunColor: "#ffb772",
    sunIntensity: 2.1,
    hemiSky: "#ffd7bc",
    hemiGround: "#9f8c82",
    hemiIntensity: 0.48,
    ambientIntensity: 0.28,
    envIntensity: 0.74,
    skyTop: "#5a74ab",
    skyBottom: "#fad3a5",
    groundColor: "#dad5cb",
    interiorFillIntensity: 0.42,
  },
  evening: {
    sunOffset: [-0.6, 0.55, -0.6],
    sunColor: "#97b4e8",
    sunIntensity: 0.85,
    hemiSky: "#637fa9",
    hemiGround: "#424a56",
    hemiIntensity: 0.45,
    ambientIntensity: 0.32,
    envIntensity: 0.52,
    skyTop: "#1f2e47",
    skyBottom: "#667da1",
    groundColor: "#c5cbd2",
    interiorFillIntensity: 1.15,
  },
  night: {
    sunOffset: [-0.45, 0.95, 0.45],
    sunColor: "#89a8e6",
    sunIntensity: 0.48,
    hemiSky: "#22345c",
    hemiGround: "#1c222b",
    hemiIntensity: 0.35,
    ambientIntensity: 0.2,
    envIntensity: 0.36,
    skyTop: "#081022",
    skyBottom: "#172642",
    groundColor: "#28303b",
    interiorFillIntensity: 1.45,
  },
};

class HdriErrorBoundary extends Component<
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

function FallbackEnvironment({ intensity }: { intensity: number }) {
  return (
    <Environment resolution={128} environmentIntensity={intensity}>
      <Lightformer
        form="ring"
        intensity={1.55}
        color="#ffffff"
        position={[0, 12, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={20}
      />
      <Lightformer
        form="rect"
        intensity={0.95}
        color="#d7ebff"
        position={[-10, 6, -8]}
        scale={[14, 8, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.75}
        color="#fff0dc"
        position={[12, 5, 10]}
        scale={[12, 8, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.38}
        color="#dfd8cc"
        position={[0, -6, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[26, 26, 1]}
      />
    </Environment>
  );
}

function SkyGradientDome({
  topColor,
  bottomColor,
}: {
  topColor: string;
  bottomColor: string;
}) {
  const mat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(topColor) },
        bottomColor: { value: new THREE.Color(bottomColor) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = smoothstep(-0.08, 0.55, h);
          gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
        }
      `,
    });
  }, [topColor, bottomColor]);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[420, 24, 16]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

function createGroundGrainTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#eceee8";
  ctx.fillRect(0, 0, size, size);

  let seed = 42;
  for (let i = 0; i < 2400; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rx = seed / 4294967296;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const ry = seed / 4294967296;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rr = seed / 4294967296;

    ctx.fillStyle =
      rr > 0.48 ? "rgba(116, 134, 102, 0.10)" : "rgba(130, 118, 102, 0.08)";
    ctx.beginPath();
    ctx.arc(rx * size, ry * size, 0.8 + rr * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(36, 36);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function useGroundGrainTexture(enabled: boolean): THREE.CanvasTexture | null {
  const tex = useMemo(() => {
    return enabled ? createGroundGrainTexture() : null;
  }, [enabled]);

  useEffect(() => {
    return () => {
      tex?.dispose();
    };
  }, [tex]);

  return tex;
}

export function SceneLighting({
  timeOfDay,
  qualityTier,
  render3DMode,
  extent,
  totalHeight,
  center = [0, 0],
}: {
  timeOfDay: TimeOfDay;
  qualityTier: QualityTier;
  render3DMode: Render3DMode;
  extent: number;
  totalHeight: number;
  center?: [number, number];
}) {
  const [cx, cz] = center;
  const preset = TIME_PRESETS[timeOfDay];
  const isWireOnly = render3DMode === "wireframe";
  const useHdri = !isWireOnly && qualityTier !== "low";
  const groundTex = useGroundGrainTexture(!isWireOnly);

  useEffect(() => {
    if (useHdri) {
      try {
        useEnvironment.preload({ files: "/hdri/sky_1k.hdr" });
      } catch {
        // Fallback environment takes over seamlessly
      }
    }
  }, [useHdri]);

  const shadowSize =
    qualityTier === "high" ? 2048 : qualityTier === "medium" ? 1024 : 512;
  const dist = Math.max(45, extent * 1.45);
  const shadowBound = Math.max(
    30,
    extent * 1.15 + Math.max(Math.abs(cx), Math.abs(cz))
  );

  const sunPos: [number, number, number] = [
    cx + preset.sunOffset[0] * dist,
    Math.max(12, preset.sunOffset[1] * dist),
    cz + preset.sunOffset[2] * dist,
  ];

  return (
    <>
      <color
        attach="background"
        args={[isWireOnly ? "#ffffff" : preset.skyBottom]}
      />

      {!isWireOnly && (
        <fog
          attach="fog"
          args={[
            preset.skyBottom,
            Math.max(105, extent * 2.1),
            Math.max(250, extent * 4.5),
          ]}
        />
      )}

      {!isWireOnly && (
        <SkyGradientDome
          topColor={preset.skyTop}
          bottomColor={preset.skyBottom}
        />
      )}

      {/* High quality PCSS soft shadows */}
      {!isWireOnly && qualityTier === "high" && (
        <SoftShadows size={28} samples={12} focus={0.45} />
      )}

      <ambientLight intensity={isWireOnly ? 0.9 : preset.ambientIntensity} />
      <hemisphereLight
        args={[
          isWireOnly ? "#ffffff" : preset.hemiSky,
          isWireOnly ? "#f4f4f5" : preset.hemiGround,
          isWireOnly ? 0.45 : preset.hemiIntensity,
        ]}
      />

      {!isWireOnly && (
        <directionalLight
          position={sunPos}
          intensity={preset.sunIntensity}
          color={preset.sunColor}
          castShadow
          shadow-mapSize={[shadowSize, shadowSize]}
          shadow-camera-near={2}
          shadow-camera-far={dist * 3.5}
          shadow-camera-left={-shadowBound}
          shadow-camera-right={shadowBound}
          shadow-camera-top={shadowBound}
          shadow-camera-bottom={-shadowBound}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
      )}

      {/* Subtle warm interior fill visible in evening / night / golden hour & cutaway */}
      {!isWireOnly && (
        <pointLight
          position={[cx, Math.max(6, totalHeight * 0.55), cz]}
          intensity={preset.interiorFillIntensity}
          distance={extent * 1.8}
          decay={1.4}
          color="#ffe1b0"
        />
      )}

      {/* Free CC0 Poly Haven 1k HDRI on Medium/High; Lightformer rig on Low/fallback */}
      {!isWireOnly &&
        (useHdri ? (
          <HdriErrorBoundary
            fallback={<FallbackEnvironment intensity={preset.envIntensity} />}
          >
            <Suspense
              fallback={<FallbackEnvironment intensity={preset.envIntensity} />}
            >
              <Environment
                files="/hdri/sky_1k.hdr"
                environmentIntensity={preset.envIntensity * 1.28}
              />
            </Suspense>
          </HdriErrorBoundary>
        ) : (
          <FallbackEnvironment intensity={preset.envIntensity} />
        ))}

      {/* Subtle textured ground plane with soft shadow falloff */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, -0.06, cz]}
        receiveShadow={!isWireOnly}
      >
        <circleGeometry args={[Math.max(240, extent * 4.5), 48]} />
        <meshStandardMaterial
          color={isWireOnly ? "#fafafa" : preset.groundColor}
          map={isWireOnly ? null : groundTex}
          roughness={0.96}
          metalness={0.0}
        />
      </mesh>

      {/* Soft contact shadow falloff on Medium / High (runs once to honor frameloop="demand") */}
      {!isWireOnly && qualityTier !== "low" && (
        <ContactShadows
          position={[cx, -0.03, cz]}
          opacity={timeOfDay === "night" ? 0.18 : timeOfDay === "evening" ? 0.25 : 0.36}
          scale={Math.max(70, extent * 2.2)}
          blur={2.4}
          far={18}
          resolution={qualityTier === "high" ? 512 : 256}
          frames={1}
        />
      )}

      {/* Subtle Post-processing (AO, Bloom, Color Grade, Vignette, SMAA) on Medium/High */}
      {!isWireOnly && qualityTier !== "low" && (
        <EffectComposer multisampling={0}>
          <N8AO
            aoRadius={qualityTier === "high" ? 1.8 : 1.15}
            intensity={qualityTier === "high" ? 1.25 : 0.9}
            quality={qualityTier === "high" ? "medium" : "performance"}
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={1.08}
            intensity={timeOfDay === "night" ? 0.3 : 0.16}
          />
          <HueSaturation hue={0} saturation={0.05} />
          <Vignette offset={0.28} darkness={0.2} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  );
}
