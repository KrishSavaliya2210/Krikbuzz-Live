// Load test: many fans watch the live match and we check that every ball reaches every fan, in order, fast.
//
//   npx tsx scripts/loadtest.ts                                  (local server on port 4000)
//   npx tsx scripts/loadtest.ts --url https://your-app.onrender.com --clients 50 --balls 10
//
// Options: --url, --clients (default 50), --balls (how many new balls to watch, default 8),
//          --droppers (fans that lose the connection and come back, default 10), --max-latency (ms, default 1000)
// It exits with code 1 if anything fails.

import WebSocket from "ws";

const args = process.argv.slice(2);
const option = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};

const baseUrl = option("url", "http://localhost:4000").replace(/\/$/, "");
const wsUrl = baseUrl.replace(/^http/, "ws");
const clientCount = Number(option("clients", "50"));
const dropperCount = Math.min(Number(option("droppers", "10")), clientCount);
// Droppers leave after 2 balls and rejoin after 4, so we must watch at least 5 balls for them to prove the replay.
const ballsToWatch = Math.max(Number(option("balls", "8")), dropperCount > 0 ? 5 : 1);
const maxLatency = Number(option("max-latency", "1000"));
const matchId = "demo";

type Fan = {
  id: number;
  dropper: boolean;
  socket: WebSocket | null;
  synced: boolean; // true once the server said "synced": from then on, balls are live
  seqs: number[]; // every ball number received, in the order received (across reconnects)
  problems: string[];
  dropped: boolean;
  reconnected: boolean;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const percentile = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * p) / 100))] : 0);

// How far the server clock is ahead of ours. Several tries; the quickest round trip is the most exact.
async function clockOffset() {
  let best = { rtt: Infinity, offset: 0 };
  for (let i = 0; i < 8; i++) {
    const start = Date.now();
    const { now } = (await (await fetch(`${baseUrl}/api/time`)).json()) as { now: number };
    const rtt = Date.now() - start;
    if (rtt < best.rtt) best = { rtt, offset: now - (start + rtt / 2) };
  }
  return best;
}

const liveArrivals = new Map<number, { at: number; emittedAt: number }[]>(); // ball number -> when each fan got it (live only)
const fans: Fan[] = [];
let offset = 0;

function connect(fan: Fan, since: number) {
  fan.synced = false;
  const socket = new WebSocket(`${wsUrl}/ws?matchId=${matchId}&since=${since}`);
  fan.socket = socket;
  socket.on("message", (data) => {
    const received = Date.now();
    let message: { type?: string; seq?: unknown; emittedAt?: number };
    try {
      message = JSON.parse(data.toString());
    } catch {
      fan.problems.push("a message was not JSON");
      return;
    }
    if (message.type === "synced") fan.synced = true;
    if (message.type !== "ball") return;
    if (!Number.isInteger(message.seq)) {
      fan.problems.push("a ball had no whole-number seq");
      return;
    }
    const seq = message.seq as number;
    const previous = fan.seqs.at(-1);
    if (previous !== undefined && seq !== previous + 1) fan.problems.push(`ball ${seq} came after ${previous}`);
    fan.seqs.push(seq);
    if (fan.synced && typeof message.emittedAt === "number") {
      if (!liveArrivals.has(seq)) liveArrivals.set(seq, []);
      liveArrivals.get(seq)!.push({ at: received, emittedAt: message.emittedAt - offset });
    }
  });
  socket.on("error", (error) => fan.problems.push(`socket error: ${error.message}`));
  return new Promise<void>((resolve) => {
    socket.once("open", () => resolve());
    socket.once("error", () => resolve());
  });
}

async function main() {
  console.log(`Target ${baseUrl} | ${clientCount} fans (${dropperCount} will drop and come back) | watching ${ballsToWatch} new balls\n`);

  const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json() as Promise<{ status?: string }>);
  if (health.status !== "ok") throw new Error("health check failed");
  const clock = await clockOffset();
  offset = clock.offset;
  console.log(`Clock: server is ${Math.round(offset)} ms from us (accurate to about ±${Math.round(clock.rtt / 2)} ms)`);

  const match = (await (await fetch(`${baseUrl}/api/matches/${matchId}`)).json()) as { lastSeq: number };
  const startSeq = match.lastSeq;
  const targetSeq = startSeq + ballsToWatch;

  // Connect everyone (in small groups, like a real crowd arriving).
  const connectStart = Date.now();
  for (let id = 0; id < clientCount; id++) {
    const fan: Fan = { id, dropper: id < dropperCount, socket: null, synced: false, seqs: [], problems: [], dropped: false, reconnected: false };
    fans.push(fan);
  }
  for (let i = 0; i < fans.length; i += 10) await Promise.all(fans.slice(i, i + 10).map((fan) => connect(fan, startSeq)));
  console.log(`Connected ${fans.filter((f) => f.socket?.readyState === WebSocket.OPEN).length}/${clientCount} fans in ${Date.now() - connectStart} ms\n`);

  // Droppers lose their connection after 2 balls, stay away for 2 more, then rejoin with "since" = their last ball.
  const droppers = fans.filter((f) => f.dropper);
  const deadline = Date.now() + (ballsToWatch + 6) * 4000 + 30_000;
  let lastProgress = 0;
  while (Date.now() < deadline) {
    const furthest = Math.max(startSeq, ...fans.map((f) => f.seqs.at(-1) ?? 0));
    for (const fan of droppers) {
      if (!fan.dropped && furthest >= startSeq + 2) {
        fan.dropped = true;
        fan.socket?.terminate();
      } else if (fan.dropped && !fan.reconnected && furthest >= startSeq + 4) {
        fan.reconnected = true;
        await connect(fan, fan.seqs.at(-1) ?? startSeq);
      }
    }
    const stillWaiting = fans.filter((f) => (f.seqs.at(-1) ?? 0) < targetSeq).length;
    if (stillWaiting === 0) break;
    if (furthest !== lastProgress) {
      lastProgress = furthest;
      console.log(`  ball ${furthest} sent: ${fans.filter((f) => (f.seqs.at(-1) ?? 0) >= furthest).length}/${clientCount} fans have it (done at ball ${targetSeq})`);
    }
    await sleep(250);
  }
  await sleep(1000); // let the last messages arrive
  for (const fan of fans) fan.socket?.close();

  // ---- Check everything ----
  const failures: string[] = [];
  const wanted = Array.from({ length: ballsToWatch }, (_, i) => startSeq + 1 + i);
  let incomplete = 0;
  for (const fan of fans) {
    const got = fan.seqs.filter((seq) => seq > startSeq && seq <= targetSeq);
    const unique = new Set(got);
    const missing = wanted.filter((seq) => !unique.has(seq));
    if (missing.length) {
      incomplete++;
      if (incomplete <= 3) failures.push(`fan ${fan.id} missed balls: ${missing.join(", ")}`);
    }
    if (unique.size !== got.length) failures.push(`fan ${fan.id} got a ball twice`);
    for (const problem of fan.problems) failures.push(`fan ${fan.id}: ${problem}`);
  }
  if (incomplete > 3) failures.push(`${incomplete} fans in total missed balls`);
  const didRejoin = droppers.filter((f) => f.reconnected).length;
  if (dropperCount > 0 && didRejoin < dropperCount) failures.push(`only ${didRejoin}/${dropperCount} fans rejoined`);

  // Speed: for each ball, how long from the server making it to each fan getting it, and how far apart the fans were.
  const latencies: number[] = [];
  const spreads: number[] = [];
  for (const seq of wanted) {
    const arrivals = liveArrivals.get(seq) ?? [];
    if (!arrivals.length) continue;
    for (const arrival of arrivals) latencies.push(arrival.at - arrival.emittedAt);
    spreads.push(Math.max(...arrivals.map((a) => a.at)) - Math.min(...arrivals.map((a) => a.at)));
  }
  latencies.sort((a, b) => a - b);
  const tolerance = Math.ceil(clock.rtt / 2); // clock error: do not blame the server for it
  const worst = latencies.at(-1) ?? 0;
  if (!latencies.length) failures.push("no live ball was measured (is the simulator running?)");
  if (worst - tolerance > maxLatency) failures.push(`slowest ball took ${Math.round(worst)} ms (limit ${maxLatency} ms)`);

  const rejoined = droppers.filter((f) => f.reconnected && f.problems.length === 0).length;
  console.log("\nResults");
  console.log(`  Balls watched:      ${ballsToWatch} (numbers ${wanted[0]} to ${wanted.at(-1)})`);
  console.log(`  Fans with all balls: ${clientCount - incomplete}/${clientCount}`);
  console.log(`  Rejoined in order:   ${rejoined}/${dropperCount} (replayed with since=<last ball>)`);
  console.log(`  Latency (live):      average ${Math.round(latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1))} ms, p95 ${Math.round(percentile(latencies, 95))} ms, slowest ${Math.round(worst)} ms  (limit ${maxLatency} ms)`);
  console.log(`  Fan-out spread:      slowest ball reached its last fan ${Math.round(Math.max(0, ...spreads))} ms after its first`);

  if (failures.length) {
    console.log("\nFAILED");
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exit(1);
  }
  console.log("\nPASSED: every fan got every ball, in order, within the limit.");
  process.exit(0);
}

main().catch((error) => {
  console.error("Load test could not run:", error.message);
  process.exit(1);
});
