import { useCallback, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "krikbuzz:theme";

// Dark or light. The choice is saved on the device; the page head script has already applied it before first paint.
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === "light" ? "light" : "dark"));

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#070b18" : "#eef2fb");
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // storage blocked: the choice lasts until the page closes
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
