import { useEffect } from "react";

// Puts the page name in the browser tab and history.
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Krikbuzz Live`;
  }, [title]);
}
