import type { SocketStatus } from "../types/match.types";

export const MATCH_ID = "demo"; // the always-live demo match

export const matchKey = (matchId: string) => ["match", matchId] as const;
export const summaryKey = (matchId: string) => ["summary", matchId] as const;

export const MATCH_TABS = [
  { id: "live", label: "Live" },
  { id: "predict", label: "Predict" },
  { id: "board", label: "Board" },
  { id: "chat", label: "Chat" },
  { id: "ask", label: "Ask" },
];

export const STATUS_TEXT: Record<SocketStatus, string> = {
  connecting: "Connecting…",
  live: "Live",
  reconnecting: "Reconnecting…",
  failed: "Disconnected",
};

export const savedScorecardKey = (matchId: string) => `krikbuzz:scorecard:${matchId}`;
export const SAVED_BALLS = 12; // how many recent balls to keep for offline
