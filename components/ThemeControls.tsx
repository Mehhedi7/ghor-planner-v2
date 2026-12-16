"use client";

import { EyeOff, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

export function ThemeControls({ compact = false }: { compact?: boolean }) {
  const {
    theme,
    resolvedTheme,
    reduceTransparency,
    backdropSupported,
    setTheme,
    toggleTheme,
    setReduceTransparency,
  } = useTheme();

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggleTheme}
        onContextMenu={(e) => {
          e.preventDefault();
          setTheme("system");
        }}
        title={
          theme === "system"
            ? `Theme: System (${resolvedTheme}) — click to switch`
            : `Theme: ${resolvedTheme} — right-click for system`
        }
        aria-label="Toggle light or dark theme"
        className="glass-subtle h-8 px-2 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:brightness-95 cursor-pointer"
      >
        {theme === "system" ? (
          <Monitor className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
        ) : resolvedTheme === "dark" ? (
          <Moon className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Sun className="w-3.5 h-3.5 text-amber-600" />
        )}
        {!compact && (
          <span className="hidden sm:inline capitalize">
            {theme === "system" ? "Auto" : resolvedTheme}
          </span>
        )}
      </button>

      {backdropSupported && (
        <button
          type="button"
          onClick={() => setReduceTransparency(!reduceTransparency)}
          title={
            reduceTransparency
              ? "Glass effects paused (Solid UI) — click to enable blur"
              : "Reduce transparency (solid panels for battery/contrast)"
          }
          aria-pressed={reduceTransparency}
          aria-label="Toggle reduced transparency"
          className={`h-8 px-2 rounded-xl inline-flex items-center gap-1 text-[11px] font-medium border transition-colors cursor-pointer ${
            reduceTransparency
              ? "btn-accent-gradient border-transparent"
              : "glass-subtle text-zinc-700 dark:text-zinc-200 hover:brightness-95"
          }`}
        >
          <EyeOff className="w-3.5 h-3.5" />
          {!compact && <span className="hidden xl:inline">Solid UI</span>}
        </button>
      )}
    </div>
  );
}
