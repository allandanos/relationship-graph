"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { ThemeMode } from "@/types/graph";

const DEFAULT_THEME: ThemeMode = "dark";

function getStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const stored = localStorage.getItem("graph-theme");
  return stored === "light" || stored === "dark" ? stored : DEFAULT_THEME;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(DEFAULT_THEME);
  const selfId = useRef(Symbol());

  useEffect(() => {
    setThemeState(getStoredTheme());
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("graph-theme", theme);
  }, [theme]);

  // Sync across hook instances (same tab via custom event, cross-tab via storage)
  useEffect(() => {
    const onCustom = (e: Event) => {
      const { detail, source } = (e as CustomEvent<{ detail: ThemeMode; source: symbol }>).detail;
      if (source !== selfId.current) {
        setThemeState(detail);
      }
    };
    window.addEventListener("theme-change", onCustom);

    const onStorage = (e: StorageEvent) => {
      if (e.key === "graph-theme") {
        const v = e.newValue;
        if (v === "light" || v === "dark") setThemeState(v);
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("theme-change", onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      // Schedule dispatch after React finishes the current batch
      queueMicrotask(() => {
        window.dispatchEvent(
          new CustomEvent("theme-change", {
            detail: { detail: next, source: selfId.current },
          })
        );
      });
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
