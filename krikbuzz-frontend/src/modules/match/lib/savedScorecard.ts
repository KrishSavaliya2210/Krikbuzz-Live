import { SAVED_BALLS, savedScorecardKey } from "../constants/match.constants";
import type { MatchDetails } from "../types/match.types";

// The last scorecard is kept in localStorage, so it can still be shown with no network.
export type SavedScorecard = { savedAt: number; data: MatchDetails };
type Store = Pick<Storage, "getItem" | "setItem">;

const browserStore = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // storage can be blocked (private mode)
  }
};

export function saveScorecard(matchId: string, data: MatchDetails, store: Store | null = browserStore(), now = Date.now()) {
  if (!store || data.score.lastSeq === 0) return;
  const small: MatchDetails = { ...data, recent: data.recent.slice(-SAVED_BALLS) };
  try {
    store.setItem(savedScorecardKey(matchId), JSON.stringify({ savedAt: now, data: small }));
  } catch {
    // storage full: skip, the live view still works
  }
}

export function loadScorecard(matchId: string, store: Store | null = browserStore()): SavedScorecard | null {
  if (!store) return null;
  try {
    const saved = JSON.parse(store.getItem(savedScorecardKey(matchId)) ?? "null");
    const ok = saved && typeof saved.savedAt === "number" && saved.data?.match && saved.data?.score && Array.isArray(saved.data?.recent);
    return ok ? (saved as SavedScorecard) : null;
  } catch {
    return null;
  }
}
