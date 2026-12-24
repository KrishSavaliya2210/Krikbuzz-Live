import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { WS_URL } from "../../../lib/api";
import { chatKey } from "../../chat/constants/chat.constants";
import type { ChatMessage } from "../../chat/types/chat.types";
import { leaderboardKey } from "../../leaderboard/constants/leaderboard.constants";
import { matchKey, summaryKey } from "../constants/match.constants";
import { applyBall, applyCommentary, reconnectDelay } from "../lib/match";
import type { MatchDetails, SocketMessage, SocketStatus } from "../types/match.types";

// Keeps one WebSocket open for the match and pushes every message into the TanStack Query cache.
// It remembers the last ball number (`since`), so after a dropped connection the server first replays
// every missed ball in order and only then goes live. Nothing is missed and nothing is shown twice.
export function useMatchSocket(matchId: string, startSeq: number | null) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const lastSeq = useRef<number | null>(null);

  // Wait for the first load, then start from its last ball number. After that the socket itself keeps count.
  const ready = startSeq !== null;
  if (ready && lastSeq.current === null) lastSeq.current = startSeq;

  useEffect(() => {
    if (!ready) return;
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    function handle(message: SocketMessage) {
      if (message.type === "ball") {
        if (message.seq <= (lastSeq.current ?? 0)) return;
        lastSeq.current = message.seq;
        const old = queryClient.getQueryData<MatchDetails>(matchKey(matchId));
        if (!old) return;
        const { data, refetch } = applyBall(old, message);
        queryClient.setQueryData(matchKey(matchId), data);
        if (refetch) queryClient.invalidateQueries({ queryKey: matchKey(matchId) });
        if (message.inningsEnd) queryClient.invalidateQueries({ queryKey: summaryKey(matchId) });
      } else if (message.type === "commentary") {
        queryClient.setQueryData<MatchDetails>(matchKey(matchId), (old) => old && applyCommentary(old, message.ballSeq, message.text));
      } else if (message.type === "leaderboard") {
        queryClient.setQueryData(leaderboardKey(matchId), { leaderboard: message.leaderboard });
      } else if (message.type === "chat") {
        queryClient.setQueryData<{ messages: ChatMessage[] }>(chatKey(matchId), (old) => {
          const messages = old?.messages ?? [];
          return messages.some((m) => m.id === message.message.id) ? old : { messages: [...messages, message.message].slice(-100) };
        });
      } else if (message.type === "synced") {
        attempt = 0;
        setStatus("live");
      }
    }

    function connect() {
      if (stopped) return;
      socket = new WebSocket(`${WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current ?? 0}`);
      socket.onmessage = (event) => handle(JSON.parse(event.data));
      socket.onclose = (event) => {
        if (stopped) return;
        if (event.code === 4400 || event.code === 4404) return setStatus("failed"); // retrying cannot help
        setStatus("reconnecting");
        timer = setTimeout(connect, reconnectDelay(attempt++));
      };
    }

    // When the phone gets its network back, do not wait for the timer.
    function reconnectNow() {
      if (socket && socket.readyState !== WebSocket.CLOSED) return;
      clearTimeout(timer);
      connect();
    }
    window.addEventListener("online", reconnectNow);

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("online", reconnectNow);
      socket?.close();
    };
  }, [ready, matchId, queryClient]);

  return status;
}
