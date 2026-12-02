"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  BUBBLE_STORAGE_KEY,
  DEFAULT_BUBBLE_STYLE,
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_STORAGE_KEY,
  STORAGE_KEY,
  isBubbleStyle,
  isMode,
  isThemeId,
  type BubbleStyleId,
  type Mode,
  type ThemeId,
} from "@/lib/themes";

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
  mode: Mode;
  setMode: (next: Mode) => void;
  toggleMode: () => void;
  bubbleStyle: BubbleStyleId;
  setBubbleStyle: (next: BubbleStyleId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialAttr<T extends string>(
  attr: string,
  storageKey: string,
  guard: (v: unknown) => v is T,
  fallback: T,
): T {
  if (typeof window === "undefined") return fallback;
  const fromAttr = document.documentElement.dataset[attr];
  if (guard(fromAttr)) return fromAttr;
  try {
    const stored = localStorage.getItem(storageKey);
    if (guard(stored)) return stored;
  } catch {
    // localStorage can throw in private-browsing / sandboxed contexts.
  }
  return fallback;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() =>
    readInitialAttr("theme", STORAGE_KEY, isThemeId, DEFAULT_THEME),
  );
  const [mode, setModeState] = useState<Mode>(() =>
    readInitialAttr("mode", MODE_STORAGE_KEY, isMode, DEFAULT_MODE),
  );
  const [bubbleStyle, setBubbleStyleState] = useState<BubbleStyleId>(() =>
    readInitialAttr(
      "bubble",
      BUBBLE_STORAGE_KEY,
      isBubbleStyle,
      DEFAULT_BUBBLE_STYLE,
    ),
  );

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
    }
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.mode = next;
    }
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {}
  }, []);

  const setBubbleStyle = useCallback((next: BubbleStyleId) => {
    setBubbleStyleState(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.bubble = next;
    }
    try {
      localStorage.setItem(BUBBLE_STORAGE_KEY, next);
    } catch {}
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY && isThemeId(e.newValue) && e.newValue !== theme) {
        setThemeState(e.newValue);
        document.documentElement.dataset.theme = e.newValue;
      } else if (
        e.key === MODE_STORAGE_KEY &&
        isMode(e.newValue) &&
        e.newValue !== mode
      ) {
        setModeState(e.newValue);
        document.documentElement.dataset.mode = e.newValue;
      } else if (
        e.key === BUBBLE_STORAGE_KEY &&
        isBubbleStyle(e.newValue) &&
        e.newValue !== bubbleStyle
      ) {
        setBubbleStyleState(e.newValue);
        document.documentElement.dataset.bubble = e.newValue;
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [theme, mode, bubbleStyle]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        mode,
        setMode,
        toggleMode,
        bubbleStyle,
        setBubbleStyle,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: DEFAULT_THEME,
      setTheme: () => {},
      mode: DEFAULT_MODE,
      setMode: () => {},
      toggleMode: () => {},
      bubbleStyle: DEFAULT_BUBBLE_STYLE,
      setBubbleStyle: () => {},
    };
  }
  return ctx;
}
