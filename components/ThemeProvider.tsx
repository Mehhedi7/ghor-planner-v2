"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  reduceTransparency: boolean;
  backdropSupported: boolean;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
  setReduceTransparency: (next: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  resolvedTheme: "light",
  reduceTransparency: false,
  backdropSupported: true,
  setTheme: () => {},
  toggleTheme: () => {},
  setReduceTransparency: () => {},
});

function detectBackdropSupport(): boolean {
  if (typeof window === "undefined" || typeof CSS === "undefined" || !CSS.supports) {
    return true;
  }
  return (
    CSS.supports("backdrop-filter", "blur(1px)") ||
    CSS.supports("-webkit-backdrop-filter", "blur(1px)")
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [systemDark, setSystemDark] = useState(false);
  const [reduceTransparency, setReduceState] = useState(false);
  const [backdropSupported, setBackdropSupported] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const supported = detectBackdropSupport();
    const savedTheme = window.localStorage.getItem("gp2_theme");
    const savedReduce = window.localStorage.getItem("gp2_reduce_transparency");

    const rafId = requestAnimationFrame(() => {
      setSystemDark(mq.matches);
      setBackdropSupported(supported);

      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        setThemeState(savedTheme);
      }

      if (savedReduce === "1") {
        setReduceState(true);
      } else if (savedReduce === "0") {
        setReduceState(false);
      } else if (!supported) {
        setReduceState(true);
      }
    });

    const onMediaChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onMediaChange);
    return () => {
      cancelAnimationFrame(rafId);
      mq.removeEventListener("change", onMediaChange);
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");

    if (reduceTransparency || !backdropSupported) {
      root.classList.add("reduce-transparency");
    } else {
      root.classList.remove("reduce-transparency");
    }
  }, [resolvedTheme, reduceTransparency, backdropSupported]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("gp2_theme", next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const currentResolved =
        prev === "system" ? (systemDark ? "dark" : "light") : prev;
      const next: ThemePreference = currentResolved === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        window.localStorage.setItem("gp2_theme", next);
      }
      return next;
    });
  }, [systemDark]);

  const setReduceTransparency = useCallback((next: boolean) => {
    setReduceState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("gp2_reduce_transparency", next ? "1" : "0");
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      reduceTransparency,
      backdropSupported,
      setTheme,
      toggleTheme,
      setReduceTransparency,
    }),
    [
      theme,
      resolvedTheme,
      reduceTransparency,
      backdropSupported,
      setTheme,
      toggleTheme,
      setReduceTransparency,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
