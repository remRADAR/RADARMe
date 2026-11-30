/* eslint-disable react-refresh/only-export-components -- ThemeProvider and useTheme form one public API. */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";
export type ThemeMode = "system" | "dark" | "light";

const MODE_STORAGE_KEY = "radarme.themeMode";
const LEGACY_STORAGE_KEY = "radarme.theme";

type ThemeCtx = {
  theme: Theme;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  setTheme: (t: Theme) => void;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeCtx | null>(null);

function resolveDeviceTheme(): Theme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeClass(theme: Theme, mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.dataset.theme = theme;
  root.dataset.themeMode = mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Default to "system" so Day/Night syncs automatically to the device screen mode.
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    let initialMode: ThemeMode = "system";
    try {
      const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY) as ThemeMode | null;
      if (savedMode === "system" || savedMode === "light" || savedMode === "dark") {
        initialMode = savedMode;
      } else {
        const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY) as Theme | null;
        if (legacy === "light" || legacy === "dark") {
          initialMode = legacy;
        }
      }
    } catch {
      initialMode = "system";
    }

    const resolved = initialMode === "system" ? resolveDeviceTheme() : initialMode;
    setModeState(initialMode);
    setThemeState(resolved);
    applyThemeClass(resolved, initialMode);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const syncFromDevice = () => {
      if (mode !== "system") return;
      const next = media.matches ? "dark" : "light";
      setThemeState(next);
      applyThemeClass(next, "system");
    };

    syncFromDevice();
    media.addEventListener("change", syncFromDevice);
    return () => media.removeEventListener("change", syncFromDevice);
  }, [mode]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    const resolved = nextMode === "system" ? resolveDeviceTheme() : nextMode;
    setModeState(nextMode);
    setThemeState(resolved);
    applyThemeClass(resolved, nextMode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, nextMode);
      if (nextMode === "system") {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } else {
        window.localStorage.setItem(LEGACY_STORAGE_KEY, nextMode);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      setMode(nextTheme);
    },
    [setMode],
  );

  const toggle = useCallback(() => {
    setMode(theme === "dark" ? "light" : "dark");
  }, [theme, setMode]);

  return (
    <ThemeContext.Provider value={{ theme, mode, setMode, setTheme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}
