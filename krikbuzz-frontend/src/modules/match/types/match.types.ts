import type { ChatMessage } from "../../chat/types/chat.types";
import type { LeaderRow } from "../../leaderboard/types/leaderboard.types";

export type Ball = {
  matchId: string;
  seq: number;
  cycle: number;
  innings: number;
  over: number;
  ballInOver: number;
  legal: boolean;
  battingTeam: string;
  batter: string;
  bowler: string;
  runsBat: number;
  extraType: "wide" | "noball" | null;
  extraRuns: number;
  runs: number;
  wicket: boolean;
  wicketKind: string | null;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  inningsEnd: boolean;
  commentary: string | null;
};

export type Score = {
  cycle: number;
  innings: number;
  battingTeam: string | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  inningsEnd: boolean;
  lastSeq: number;
  oversPerInnings: number;
  innings1: { team: string; runs: number; wickets: number; overs: string } | null;
  target: number | null;
};

export type MatchDetails = {
  match: { id: string; title: string; teams: string[]; oversPerInnings: number };
  score: Score;
  lastSeq: number;
  recent: Ball[];
};

export type Summary = { cycle: number; innings: number; team: string; runs: number; wickets: number; overs: string; summary: string; highlights: string[]; source: string };

// Everything the server can push over the WebSocket.
export type SocketMessage =
  | ({ type: "ball" } & Ball)
  | { type: "commentary"; ballSeq: number; text: string }
  | { type: "leaderboard"; leaderboard: LeaderRow[] }
  | { type: "chat"; message: ChatMessage }
  | { type: "synced" };

export type SocketStatus = "connecting" | "live" | "reconnecting" | "failed";
