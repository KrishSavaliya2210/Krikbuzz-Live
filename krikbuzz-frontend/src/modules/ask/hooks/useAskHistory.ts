import { useCallback, useState } from "react";
import { HISTORY_KEY, MAX_HISTORY } from "../constants/ask.constants";
import type { AskAnswer, AskItem } from "../types/ask.types";

function load(): AskItem[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

// The questions asked in this browser tab. Kept in sessionStorage so they survive moving between pages.
export function useAskHistory() {
  const [items, setItems] = useState<AskItem[]>(load);

  const add = useCallback((question: string, answer: AskAnswer) => {
    setItems((old) => {
      const next = [...old, { id: `${Date.now()}-${old.length}`, question, answer }].slice(-MAX_HISTORY);
      try {
        sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // storage blocked or full: the list still works for this visit
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    try {
      sessionStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { items, add, clear };
}
