# Architecture

Krikbuzz Live is a React single-page app talking to one Node.js server over HTTPS (REST) and a WebSocket. The server keeps all data in MongoDB. Redis and Groq are optional.

## Diagram

```
 Browser (React, TanStack Query, PWA)                 Render: Node server(s)                      MongoDB Atlas
 ┌───────────────────────────────┐   HTTPS /api/*     ┌─────────────────────────────┐            ┌───────────────┐
 │ pages: Live, Predict, Board,  │ ─────────────────▶ │ Express routes              │ ─────────▶ │ users         │
 │        Chat, Ask              │                    │  auth · matches · predictions│            │ matches       │
 │ useMatchSocket (remembers     │   WSS /ws?since=N  │  chat · ask                 │            │ balls         │
 │   lastSeq, reconnects)        │ ◀═════════════════ │ WebSocket hub (ws)          │ ◀───────── │ predictions   │
 │ offline: service worker +     │                    │ Simulator (one at a time)   │            │ chat_messages │
 │   saved scorecard             │                    │ AI: commentary · ask · mod. │            │ locks         │
 └───────────────────────────────┘                    └───────┬──────────────┬──────┘            └───────────────┘
                                                              │ pub/sub      │ HTTPS
                                                       ┌──────▼─────┐   ┌────▼──────┐
                                                       │ Redis      │   │ Groq LLM  │
                                                       │ (optional) │   │ (optional)│
                                                       └────────────┘   └───────────┘
```

One Node process does everything. With `REDIS_URL` set, several copies can run side by side. With no `GROQ_API_KEY` the app uses templates instead of the AI. Neither one is needed for the app to work.

## Code layout

Every backend module has exactly four files: `routes` (URLs), `controller` (reads the request), `service` (the rules), `dao` (all MongoDB code).

| Folder | What it does |
|---|---|
| `krikbuzz-backend/src/auth` | signup, login, JWT, admin created from `.env` |
| `src/matches` | match list and details, `balls?since=` |
| `src/sim` | the demo match: one ball every 2 s, forever; admin controls |
| `src/ws` | `hub.ts` (connected fans, replay) and `bus.ts` (in-process or Redis events) |
| `src/predictions` | one guess per fan per over, scoring, leaderboard |
| `src/chat` | fan chat, 5 messages per 10 s, moderation |
| `src/ai`, `src/ask` | commentary, "Ask the match", innings summary, validator |
| `src/scoring/scoreboard.ts` | pure functions: overs, run rate, buckets, points |
| `krikbuzz-frontend/src/pages` | one file per page, plus `MatchLayout` (header, navigation, the one live socket) |
| `src/modules/<feature>` | each feature has `components`, `hooks` (one per API route), `services`, `types`, `lib`, `constants` |

## Data model (MongoDB)

| Collection | Fields | Indexes |
|---|---|---|
| `users` | `email`, `name`, `passwordHash` (bcrypt), `role` (`fan` or `admin`), `createdAt` | unique `email` |
| `matches` | `_id` (`"demo"`), `title`, `teams[2]`, `oversPerInnings`, `sim` (`paused`, `pending`, `reset`) | `_id` |
| `balls` | `matchId`, `seq`, `cycle`, `innings`, `over`, `ballInOver`, `legal`, `battingTeam`, `batter`, `bowler`, `runsBat`, `extraType`, `extraRuns`, `runs`, `wicket`, `wicketKind`, **running totals** `totalRuns`, `totalWickets`, `legalBalls`, `overs`, `runRate`, `inningsEnd`, `commentary`, `emittedAt` | unique `(matchId, seq)` |
| `predictions` | `userId`, `userName`, `matchId`, `cycle`, `innings`, `over`, `bucket` (`0-5`, `6-10`, `11+`), `points` (null until the over ends), `createdAt` | unique `(userId, matchId, cycle, innings, over)` |
| `chat_messages` | `matchId`, `userId`, `userName`, `text`, `createdAt` | `(matchId, createdAt desc)` |
| `locks` | `_id` (lock name), `owner`, `expiresAt` | `_id` |

Rules that shape the data:
- **Over numbers start at 0.** Over 3, ball 4 is shown as "3.4". The screens show "Over 4" for the fourth over, which is how cricket counts it.
- **Only legal balls advance an over.** Wides and no-balls add runs and are bowled again.
- **Every ball stores the running totals**, so a single ball is enough to draw the scoreboard, and a replayed ball always carries a correct score.
- **`seq` rises by 1 for every ball for the whole match** and never goes back. The match loops (a new `cycle` starts after each match), but `seq` keeps growing, so a fan's `since=<seq>` always means the same thing.
- The unique index on `(matchId, seq)` makes a duplicate ball impossible, even if two servers bowled at once.

## One ball, from bowling to every screen

1. The simulator builds the next ball from the previous one and saves it in `balls`.
2. `broadcastBall` puts it on the **bus**. With no Redis the bus calls the hub directly. With Redis it publishes the ball and the hub of every server receives it.
3. The hub turns the ball into JSON **once** and sends that same text to every fan watching the match.
4. In parallel, and never waited for, the AI writes a commentary line. It arrives later as its own message `{type:"commentary", ballSeq, text}`.
5. If the ball ended an over, predictions for that over are scored and a `leaderboard` message is sent.

Only one server runs the simulator at a time. It holds a lease (a document in `locks` with an expiry time) and renews it every ball. If that server dies, another one takes the lease when it expires and carries on from the last saved ball.

## How a reconnecting fan gets the balls they missed

The browser remembers `lastSeq`, the number of the last ball it showed. When the connection drops it reconnects (waiting about 0.5 s, 1 s, 2 s … up to 15 s, with random jitter so a crowd does not return together) to:

```
/ws?matchId=demo&since=<lastSeq>
```

For that fan the hub then does this, in this order:

1. **Join the match in "buffer mode".** New live messages for this fan wait in a list instead of being sent.
2. **Replay.** Read `balls` with `seq > since`, oldest first, and send each one.
3. **Flush.** Send the waiting messages, skipping any ball whose `seq` was already sent.
4. **Go live** and send `{type:"synced"}`.

Steps 3 and 4 have no `await` between them, so no ball can arrive in the gap. A ball created during the replay is not lost (step 1) and not sent twice (the skip in step 3). The browser also ignores any `seq` it already has.

The same code (`catchUp`) runs after a Redis outage: events published while Redis was down never reached this server, so the hub re-reads MongoDB for every live fan and sends what they are missing.

Other safety nets: servers ping every fan every 20 s and drop dead connections; a fan with more than 1 MB waiting to be sent is dropped (it reconnects and catches up from MongoDB); a bad `since` closes with code 4400, an unknown match with 4404.

## How the AI is stopped from inventing stats

Short version (full detail in [AI-GUARDRAILS.md](krikbuzz-backend/docs/AI-GUARDRAILS.md)):
1. **The server counts every number** from the saved balls. The AI never sees the database and never does the maths.
2. **The AI only rewords.** It gets a small JSON of facts and is told to use nothing else.
3. **A validator checks the answer** before anyone sees it. Every number, spelled-out number and capitalised name in the answer must appear in the facts. If not, the AI text is thrown away and the plain data answer is used.
4. **Unsupported questions are refused**, not guessed (weather, "who will win", other matches). The AI is not even called.
5. **The AI cannot slow the live feed.** A ball is saved and sent first. Every AI call has a timeout and never throws.

## What breaks first at 100,000 fans

See [SCALING.md](krikbuzz-backend/docs/SCALING.md), with measurements (5,000 fans on one process: every fan got every ball, slowest ball 117 ms). In short: chat fan-out first, then the single sending thread, then a reconnect storm on MongoDB.

## Trade-offs

| Decision | Why | What it costs |
|---|---|---|
| **Plain `ws`, not Socket.IO** | Less code, nothing hidden, we control replay exactly | We wrote the heartbeat and reconnect ourselves |
| **MongoDB, one document per ball with running totals** | A ball is self-contained, replay is a simple range query on `seq` | Some data is repeated on every ball |
| **`seq` and a replay from the database** (not a server-side buffer per client) | Survives server restarts and works across several servers | A reconnect storm becomes a database read storm (see SCALING.md) |
| **Buffer, replay, flush, go live** with no `await` at the end | No missed ball and no repeated ball, in order | A little more logic in `hub.ts` than a plain broadcast |
| **Redis is optional** (in-process bus by default) | The app runs anywhere with just MongoDB | Without Redis only one server can run |
| **Commentary after the ball, as its own message** | A slow AI can never delay a ball | The line appears a moment after the ball |
| **Facts computed by the server, AI only rewords, validator on top** | The answer cannot contain a number the data does not have | Answers are plainer than free-form AI, and some are refused |
| **Moderation: word list first, then AI, fail open** | Cheap, fast, and chat keeps working if Groq is down | An AI outage means only the word list protects the chat |
| **Rate limits in memory, or in Redis when it is set** | Correct across servers when it matters | In-memory limits reset when the server restarts |
| **Demo match simulator inside the API server** | One thing to deploy, always live for the evaluators | The simulator shares a CPU with the fans (SCALING.md says how to split it) |
| **JWT in `localStorage`** | Simple and works with a separate frontend host | Readable by script if the site had an XSS bug (no user HTML is ever rendered) |
| **Theme, layout and chart written by hand** (no UI or chart library) | Small bundle (about 80 KB gzipped), full control | More CSS to maintain |
| **Offline: service worker for the shell + last scorecard in `localStorage`** | The app opens with no network and shows the last score | Only the scorecard works offline, not chat or predictions |

## Known gaps

- The simulator keeps bowling after a chase is won, until the overs run out. The screen shows "Finished" as soon as the target is passed.
- Redis was tested with two local servers, not on the deployed service.
- Wicket push notifications and voice "Ask the match" (bonus) are not built.
- No automated accessibility audit and no React component tests (only unit tests of the logic, plus checks in a real browser).
