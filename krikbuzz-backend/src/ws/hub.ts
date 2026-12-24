import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { findBallsAfter, findMatch, type BallRecord } from "../matches/matches.dao.js";
import { bus, type BusEvent } from "./bus.js";

// The hub keeps every connected fan and sends each new ball to all of them.

type Client = {
  socket: WebSocket;
  live: boolean; // false while we are still sending the fan the balls they missed
  waiting: { ballSeq?: number; text: string }[]; // live messages that arrived during that catch-up
  lastSeq: number; // the last ball number this fan has been sent (so no ball is ever sent twice)
  alive: boolean; // answered our last ping?
};

const clients = new Map<string, Set<Client>>(); // match id -> the fans watching it
let wss: WebSocketServer | undefined;
let heartbeat: NodeJS.Timeout | undefined;

// Call once with the HTTP server. Fans connect to ws://host/ws?matchId=demo&since=<last ball number>.
export function attachWebSocket(server: Server) {
  wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/ws") {
      socket.destroy();
      return;
    }
    wss!.handleUpgrade(request, socket, head, (ws) => {
      handleConnection(ws, url).catch((error) => {
        console.error("WebSocket error:", error);
        ws.close(1011, "Something went wrong");
      });
    });
  });

  // Every 20 seconds, drop fans whose connection died without telling us (for example a phone with no signal).
  heartbeat = setInterval(() => {
    for (const fans of clients.values()) {
      for (const client of fans) {
        if (!client.alive) client.socket.terminate();
        client.alive = false;
        client.socket.ping();
      }
    }
  }, 20_000);
  heartbeat.unref();
}

export function closeWebSocket() {
  clearInterval(heartbeat);
  for (const fans of clients.values()) for (const client of fans) client.socket.terminate();
  clients.clear();
  wss?.close();
}

// Sends a message to every fan of the match. The text is made once and reused for every fan.
function broadcast(matchId: string, text: string, ballSeq?: number) {
  for (const client of clients.get(matchId) ?? []) {
    if (client.socket.readyState !== WebSocket.OPEN) continue;

    // The ball can already have reached this fan through the catch-up. Never send a ball twice.
    if (ballSeq !== undefined && client.live && ballSeq <= client.lastSeq) continue;

    if (!client.live) {
      client.waiting.push({ ballSeq, text }); // still catching up: keep it for later, in order
    } else if (client.socket.bufferedAmount > 1_000_000) {
      client.socket.terminate(); // far too slow: drop it. It will reconnect and catch up.
    } else {
      client.socket.send(text);
      if (ballSeq !== undefined) client.lastSeq = ballSeq;
    }
  }
}

// Creating an event = putting it on the bus. The bus gives it to the hub of EVERY server (see bus.ts).
export function broadcastBall(ball: BallRecord) {
  bus.publish({ kind: "ball", ball });
}

// Any other kind of message (leaderboard, chat, commentary...) for every fan of the match.
export function broadcastMessage(matchId: string, message: object) {
  bus.publish({ kind: "message", matchId, message });
}

// The bus calls this on every server for every event: send it to the fans connected to THIS server.
function deliver(event: BusEvent) {
  if (event.kind === "ball") broadcast(event.ball.matchId, JSON.stringify({ type: "ball", ...event.ball }), event.ball.seq);
  else broadcast(event.matchId, JSON.stringify(event.message));
}

// After a Redis outage some events were lost. Give every live fan the balls they missed, in order.
async function resyncClients() {
  for (const [matchId, fans] of clients) {
    for (const client of [...fans]) {
      if (!client.live || client.lastSeq < 0 || client.socket.readyState !== WebSocket.OPEN) continue;
      client.live = false; // buffer new live messages while we catch up
      await catchUp(client, matchId, client.lastSeq).catch(() => client.socket.terminate());
    }
  }
}

bus.setHandlers(deliver, resyncClients);

async function handleConnection(socket: WebSocket, url: URL) {
  const matchId = url.searchParams.get("matchId");
  const sinceText = url.searchParams.get("since");

  if (!matchId) return socket.close(4400, "matchId is required");

  // "since" is the last ball number the fan has. No "since" means: live balls only.
  let since: number | null = null;
  if (sinceText) {
    since = Number(sinceText);
    if (!Number.isInteger(since) || since < 0) return socket.close(4400, "since must be a whole number, 0 or more");
  }

  if (!(await findMatch(matchId))) return socket.close(4404, "Match not found");

  const client: Client = { socket, live: false, waiting: [], lastSeq: -1, alive: true };
  socket.on("pong", () => (client.alive = true));
  socket.on("close", () => clients.get(matchId)?.delete(client));
  socket.on("error", () => clients.get(matchId)?.delete(client));

  // First join the match right away. New live balls now wait in `waiting`, so none can be missed.
  if (!clients.has(matchId)) clients.set(matchId, new Set());
  clients.get(matchId)!.add(client);

  await catchUp(client, matchId, since);
}

// Sends the fan every ball after `since` (in order), then the live messages that waited, then goes live.
async function catchUp(client: Client, matchId: string, since: number | null) {
  const socket = client.socket;
  // Step 1: send every ball the fan missed, oldest first.
  if (since !== null) {
    for (const ball of await findBallsAfter(matchId, since)) {
      socket.send(JSON.stringify({ type: "ball", ...ball }));
      client.lastSeq = ball.seq;
    }
    if (client.lastSeq === -1) client.lastSeq = since;
  }

  // Step 2: send the live messages that waited, skipping balls the fan already got in step 1,
  // then switch to live. There is no "await" between these lines, so no ball can slip in between.
  for (const message of client.waiting) {
    if (message.ballSeq !== undefined && message.ballSeq <= client.lastSeq) continue;
    socket.send(message.text);
    if (message.ballSeq !== undefined) client.lastSeq = message.ballSeq;
  }
  client.waiting = [];
  client.live = true;
  socket.send(JSON.stringify({ type: "synced" })); // "you are up to date"
}
