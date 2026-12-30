"use client";

import { useEffect, useRef } from "react";
import {
  preference,
  SYSTEM_DARK,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

function apply(mode: Theme) {
  const root = document.documentElement;
  root.dataset.preference = mode;
  root.dataset.theme =
    mode === "system"
      ? window.matchMedia?.(SYSTEM_DARK).matches
        ? "dark"
        : "light"
      : mode;
}

export function ThemeToggle() {
  const control = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const media = window.matchMedia?.(SYSTEM_DARK);
    function refresh() {
      const mode = preference(
        document.documentElement.dataset.preference ?? null,
      );
      if (control.current) control.current.value = mode;
      apply(mode);
    }
    function sync(e: StorageEvent) {
      if (e.key === THEME_STORAGE_KEY || e.key === null) {
        apply(preference(e.newValue));
        refresh();
      }
    }
    refresh();
    media?.addEventListener("change", refresh);
    window.addEventListener("storage", sync);
    return () => {
      media?.removeEventListener("change", refresh);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return (
    <label className="theme-switch" title="Choose appearance">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" />
      </svg>
      <select
        aria-label="Appearance"
        ref={control}
        defaultValue="system"
        onChange={(e) => {
          const mode = preference(e.target.value);
          apply(mode);
          try {
            localStorage.setItem(THEME_STORAGE_KEY, mode);
          } catch {
            /* Session-only choice */
          }
        }}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </label>
  );
}
