"use client";

import React, { Component, Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import {
  Bloom,
  EffectComposer,
  N8AO,
  SMAA,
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
    hemiIntensity: 0.55,
    ambientIntensity: 0.28,
    envIntensity: 0.65,
    skyTop: "#7bb6e8",
    skyBottom: "#f5efe6",
    groundColor: "#e6e7e1",
    interiorFillIntensity: 0.25,
  },
  noon: {
    sunOffset: [0.55, 1.35, 0.48],
    sunColor: "#fffdf8",
    sunIntensity: 2.15,
    hemiSky: "#d7edff",
    hemiGround: "#dcd8cf",
    hemiIntensity: 0.65,
    ambientIntensity: 0.34,
    envIntensity: 0.8,
    skyTop: "#65aee6",
    skyBottom: "#edf5fa",
    groundColor: "#e8eae5",
    interiorFillIntensity: 0.22,
  },
  golden_hour: {
    sunOffset: [-1.15, 0.38, 0.55],
    sunColor: "#ffae63",
    sunIntensity: 2.1,
    hemiSky: "#ffd3b6",
    hemiGround: "#8d7b74",
    hemiIntensity: 0.45,
    ambientIntensity: 0.24,
    envIntensity: 0.6,
    skyTop: "#5a74ab",
    skyBottom: "#fad3a5",
    groundColor: "#dedad2",
    interiorFillIntensity: 0.42,
  },
  evening: {
    sunOffset: [-0.6, 0.55, -0.6],
    sunColor: "#97b4e8",
    sunIntensity: 0.75,
    hemiSky: "#5f79a6",
    hemiGround: "#3b424d",
    hemiIntensity: 0.4,
    ambientIntensity: 0.3,
    envIntensity: 0.4,
    skyTop: "#1f2e47",
    skyBottom: "#5d7396",
    groundColor: "#cfd3d8",
    interiorFillIntensity: 1.15,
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
        intensity={1.6}
        color="#ffffff"
        position={[0, 12, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={20}
      />
      <Lightformer
        form="rect"
        intensity={0.9}
        color="#d7ebff"
        position={[-10, 6, -8]}
        scale={[14, 8, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.7}
        color="#fff0dc"
        position={[12, 5, 10]}
        scale={[12, 8, 1]}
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
        <SkyGradientDome
          topColor={preset.skyTop}
          bottomColor={preset.skyBottom}
        />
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

      {/* Subtle warm interior fill visible in evening / golden hour & cutaway */}
      {!isWireOnly && (
        <pointLight
          position={[cx, Math.max(6, totalHeight * 0.55), cz]}
          intensity={preset.interiorFillIntensity}
          distance={extent * 1.6}
          decay={1.4}
          color="#ffe3b5"
        />
      )}

      {/* Free CC0 Poly Haven 1k HDRI with safe Lightformer fallback */}
      {!isWireOnly && (
        <HdriErrorBoundary
          fallback={<FallbackEnvironment intensity={preset.envIntensity} />}
        >
          <Suspense
            fallback={<FallbackEnvironment intensity={preset.envIntensity} />}
          >
            <Environment
              files="/hdri/sky_1k.hdr"
              environmentIntensity={preset.envIntensity}
            />
          </Suspense>
        </HdriErrorBoundary>
      )}

      {/* Matte neutral ground plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, -0.06, cz]}
        receiveShadow={!isWireOnly}
      >
        <circleGeometry args={[Math.max(240, extent * 4.5), 48]} />
        <meshStandardMaterial
          color={isWireOnly ? "#fafafa" : preset.groundColor}
          roughness={0.96}
          metalness={0.0}
        />
      </mesh>

      {/* Soft contact shadow falloff on Medium / High (runs once to honor frameloop="demand") */}
      {!isWireOnly && qualityTier !== "low" && (
        <ContactShadows
          position={[cx, -0.03, cz]}
          opacity={timeOfDay === "evening" ? 0.25 : 0.38}
          scale={Math.max(70, extent * 2.2)}
          blur={2.2}
          far={18}
          resolution={qualityTier === "high" ? 512 : 256}
          frames={1}
        />
      )}

      {/* Post-processing (AO, subtle Bloom, SMAA) disabled on Low/mobile for 30+ fps */}
      {!isWireOnly && qualityTier !== "low" && (
        <EffectComposer multisampling={0}>
          <N8AO
            aoRadius={qualityTier === "high" ? 1.8 : 1.2}
            intensity={qualityTier === "high" ? 1.35 : 1.0}
            quality={qualityTier === "high" ? "medium" : "performance"}
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={1.12}
            intensity={0.18}
          />
          <SMAA />
        </EffectComposer>
      )}
    </>
  );
}
