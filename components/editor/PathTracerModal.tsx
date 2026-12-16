"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Download, Square, X } from "lucide-react";
import { cloneForPathTracer } from "@/lib/pathTraceBridge";

export function PathTracerModal({
  designName,
  onClose,
}: {
  designName: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopFlagRef = useRef(false);

  const [status, setStatus] = useState<string>("Initializing path tracer...");
  const [progress, setProgress] = useState(0);
  const [samples, setSamples] = useState(0);
  const [running, setRunning] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const maxSamples = 64;

  useEffect(() => {
    stopFlagRef.current = false;
    let rafId = 0;
    let disposeAll: (() => void) | null = null;

    async function startPathTracing() {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const snapshot = cloneForPathTracer();
      if (!snapshot) {
        setError("3D view is not ready yet. Orbit once and try again.");
        setRunning(false);
        return;
      }

      try {
        const { WebGLPathTracer } = await import("three-gpu-pathtracer");

        const width = 960;
        const height = 600;
        canvas.width = width;
        canvas.height = height;

        snapshot.camera.aspect = width / height;
        snapshot.camera.updateProjectionMatrix();

        const renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          preserveDrawingBuffer: true,
        });
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setSize(width, height, false);
        renderer.setPixelRatio(1);

        const pt = new WebGLPathTracer(renderer);
        pt.bounces = 4;
        pt.renderScale = 1.0;
        pt.rasterizeScene = false;
        pt.renderToCanvas = true;

        setStatus("Preparing BVH acceleration structure...");
        await pt.setSceneAsync(snapshot.scene, snapshot.camera, {
          onProgress: (v: number) => {
            if (!stopFlagRef.current) {
              setStatus(`Preparing scene (${Math.round(v * 100)}%)...`);
            }
          },
        });

        disposeAll = () => {
          pt.dispose();
          renderer.dispose();
          snapshot.dispose();
        };

        if (stopFlagRef.current) {
          disposeAll();
          return;
        }

        setStatus("Rendering progressive path-traced samples...");

        const tick = () => {
          if (stopFlagRef.current) {
            setRunning(false);
            setStatus("Render stopped");
            return;
          }

          pt.renderSample();
          const currentSamples = Math.min(maxSamples, Math.floor(pt.samples));
          setSamples(currentSamples);
          setProgress(Math.min(100, Math.round((currentSamples / maxSamples) * 100)));

          if (currentSamples >= maxSamples) {
            setProgress(100);
            setRunning(false);
            setStatus("Render complete");
            return;
          }

          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "WebGL2 Path Tracing is not supported on this device."
        );
        setRunning(false);
        snapshot.dispose();
      }
    }

    void startPathTracing();

    return () => {
      stopFlagRef.current = true;
      if (rafId) cancelAnimationFrame(rafId);
      disposeAll?.();
    };
  }, []);

  function handleStop() {
    stopFlagRef.current = true;
    setRunning(false);
    setStatus("Render stopped");
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${designName.replace(/[^a-z0-9-_]+/gi, "_") || "ghor-render"}-photo.png`;
    a.click();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-strong animate-glass-in w-full max-w-4xl rounded-2xl overflow-hidden flex flex-col">
        <div className="glass-subtle px-5 py-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Photo Render (GPU Path Tracer)
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-300">{status}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glass-subtle w-8 h-8 rounded-xl inline-flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-zinc-950/95 relative flex items-center justify-center min-h-[320px] max-h-[68vh]">
          {error ? (
            <div className="p-6 text-center max-w-md space-y-2 text-white">
              <div className="text-sm font-semibold text-red-300">
                Could not start GPU Path Tracer
              </div>
              <p className="text-xs text-zinc-300">{error}</p>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[65vh] object-contain"
            />
          )}
        </div>

        <div className="glass-subtle px-5 py-3.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px] space-y-1">
            <div className="flex justify-between text-xs text-zinc-700 dark:text-zinc-300">
              <span>
                Samples: {samples} / {maxSamples}
              </span>
              <span className="font-mono font-medium">{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-zinc-300/60 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full btn-accent-gradient transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {running && (
              <button
                type="button"
                onClick={handleStop}
                className="rounded-xl border border-red-300/70 bg-red-50/90 dark:bg-red-950/70 text-red-700 dark:text-red-300 px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(error) || samples === 0}
              onClick={handleDownloadPng}
              className="btn-accent-gradient rounded-xl px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
