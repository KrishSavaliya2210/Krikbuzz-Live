import { getRedis } from "../lib/redis.js";
import type { BallRecord } from "../matches/matches.dao.js";

// The bus carries live events (balls, chat, leaderboard) to EVERY server.
//   - without Redis: publish() hands the event straight to this server's own fans
//   - with Redis:    publish() goes through Redis, and every server (this one too) hands it to its own fans
// So any server can create an event (the one running the simulator, or whichever one got a chat message)
// and all fans see it, whichever server they are connected to.

export type BusEvent = { kind: "ball"; ball: BallRecord } | { kind: "message"; matchId: string; message: object };

export function makeBus(channel = "krikbuzz:events") {
  let handle: (event: BusEvent) => void = () => {};
  let afterReconnect: () => void = () => {};
  let subscriber: ReturnType<NonNullable<ReturnType<typeof getRedis>>["duplicate"]> | null = null;

  // Who gets the events, and what to do after Redis comes back from an outage.
  function setHandlers(onEvent: (event: BusEvent) => void, onReconnect: () => void) {
    handle = onEvent;
    afterReconnect = onReconnect;
  }

  // Starts listening to the other servers. Does nothing when Redis is not used.
  async function start() {
    const redis = getRedis();
    if (!redis) return;

    subscriber = redis.duplicate();
    subscriber.on("error", (error) => console.error("Redis subscriber error:", error.message));

    // Events sent while we were disconnected are lost, so the hub re-sends the missed balls to its fans.
    let wasConnected = false;
    subscriber.on("ready", () => {
      if (wasConnected) afterReconnect();
      wasConnected = true;
    });

    await subscriber.connect();
    await subscriber.subscribe(channel, (text) => {
      try {
        handle(JSON.parse(text));
      } catch (error) {
        console.error("Bad event from Redis:", error);
      }
    });
  }

  function publish(event: BusEvent) {
    const redis = getRedis();
    if (!redis) return handle(event); // single server, or Redis is down right now: at least our own fans get it

    redis.publish(channel, JSON.stringify(event)).catch((error) => {
      console.error("Could not publish to Redis:", error.message);
      handle(event);
    });
  }

  async function stop() {
    const old = subscriber;
    subscriber = null;
    if (old?.isOpen) await old.quit();
  }

  return { setHandlers, start, publish, stop };
}

export const bus = makeBus();
