"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
  setTheme: (next: ThemePreference) => void;
}

interface ThemeSnapshot {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
}

const THEME_STORAGE_KEY = "achievex-theme";
const LEGACY_THEME_STORAGE_KEY = "prepai-theme";

const SERVER_SNAPSHOT: ThemeSnapshot = {
  theme: "dark",
  resolvedTheme: "dark",
  mounted: false,
};

let cachedClientSnapshot: ThemeSnapshot = SERVER_SNAPSHOT;

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  resolvedTheme: "dark",
  mounted: false,
  setTheme: () => {},
});

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

function getStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "dark";
  try {
    const raw =
      localStorage.getItem(THEME_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Ignore storage restriction errors
  }
  return "dark";
}

function resolveFromPreference(pref: ThemePreference): ResolvedTheme {
  if (pref === "light" || pref === "dark") return pref;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function getClientSnapshot(): ThemeSnapshot {
  const theme = getStoredPreference();
  const resolvedTheme = resolveFromPreference(theme);
  if (
    cachedClientSnapshot.mounted &&
    cachedClientSnapshot.theme === theme &&
    cachedClientSnapshot.resolvedTheme === resolvedTheme
  ) {
    return cachedClientSnapshot;
  }
  cachedClientSnapshot = {
    theme,
    resolvedTheme,
    mounted: true,
  };
  return cachedClientSnapshot;
}

function getServerSnapshot(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

function applyResolvedTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const media =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;

  const handleMediaChange = () => {
    const pref = getStoredPreference();
    if (pref === "system") {
      applyResolvedTheme(resolveFromPreference("system"));
      notifyListeners();
    }
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyResolvedTheme(resolveFromPreference(getStoredPreference()));
      notifyListeners();
    }
  };

  media?.addEventListener("change", handleMediaChange);
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(callback);
    media?.removeEventListener("change", handleMediaChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, resolvedTheme, mounted } = useSyncExternalStore<ThemeSnapshot>(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!mounted) return;
    applyResolvedTheme(resolvedTheme);
  }, [mounted, resolvedTheme]);

  const setTheme = useCallback((next: ThemePreference) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage restriction errors
    }
    applyResolvedTheme(resolveFromPreference(next));
    notifyListeners();
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, mounted, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
