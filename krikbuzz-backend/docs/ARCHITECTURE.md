# Architecture

```
 Browser (React, TanStack Query)                       Render: Node server(s)                    MongoDB Atlas
 ┌──────────────────────────────┐   HTTPS /api/*     ┌────────────────────────────┐            ┌──────────────┐
 │ pages, tabs, offline cache   │ ─────────────────▶ │ Express: auth, matches,    │ ─────────▶ │ users        │
 │ useMatchSocket (lastSeq)     │                    │ predictions, chat, ask     │            │ matches      │
 │                              │   WSS /ws?since=N  │                            │            │ balls        │
 │                              │ ◀═════════════════ │ WebSocket hub (ws)         │ ◀───────── │ predictions  │
 └──────────────────────────────┘                    │ simulator (one at a time)  │            │ chat_messages│
                                                     │ AI: commentary, ask, mod.  │            │ locks        │
                                                     └──────┬──────────────┬──────┘            └──────────────┘
                                                            │ pub/sub      │ HTTPS
                                                     ┌──────▼─────┐   ┌────▼─────┐
                                                     │ Redis      │   │ Groq LLM │
                                                     │ (optional) │   │(optional)│
                                                     └────────────┘   └──────────┘
```

One Node process does everything. Redis (optional) lets you run several copies. Groq (optional) only rewords facts. If either is missing the app still works.

## Folders

Every backend module has exactly four files: `routes` (URLs), `controller` (reads the request), `service` (rules), `dao` (all MongoDB code).

| Folder | What it does |
|---|---|
| `src/auth` | signup, login, JWT, admin seeded from `.env` |
| `src/matches` | match list, match details, `balls?since=` |
| `src/sim` | the demo match: bowls a ball every 2 s, forever |
| `src/ws` | `hub.ts` (connected fans, replay) and `bus.ts` (Redis or in-process events) |
| `src/predictions` | one guess per fan per over, scoring, leaderboard |
| `src/chat` | fan chat, 5 messages per 10 s, moderation |
| `src/ai` + `src/ask` | commentary, "Ask the match", innings summary, validator |
| `src/scoring/scoreboard.ts` | pure functions: overs, run rate, buckets, prediction points |

## The data

- **`balls`**: one document per delivery. It stores the cumulative totals (runs, wickets, legal balls, overs, run rate), so any single ball carries a correct scoreboard. `seq` is 1, 2, 3 … for the whole match and never goes back. A unique index on `(matchId, seq)` makes a duplicate impossible.
- **`matches`**: title, teams, the simulator controls (paused or not).
- **`predictions`**: unique on (match, fan, innings, over), so a second guess for the same over is a 409.
- **`chat_messages`**, **`users`** (bcrypt hashes, role `fan` or `admin`), **`locks`** (the simulator lease).
- Over numbers start at 0: over 3, ball 4 is shown as "3.4". Only legal balls advance an over.

## One ball, from bowling to every screen

1. The simulator (`sim/simulator.ts`) builds the next ball from the previous one and saves it in `balls`.
2. `broadcastBall` puts the ball on the **bus**. With no Redis the bus calls the hub directly. With Redis it publishes the ball and every server's hub receives it.
3. The hub turns the ball into JSON **once** and sends the same text to every connected fan of that match.
4. In parallel (not waited for) the AI writes a commentary line. It arrives later as its own message `{type:"commentary", ballSeq, text}`.
5. If the ball ended an over, predictions for that over are scored and a `leaderboard` message is sent.

Only one server runs the simulator at a time. A server takes a lease (a document in `locks` with an expiry time) and renews it every ball. If it dies, another server takes over when the lease expires and continues from the last saved ball.

## How a reconnecting fan gets the balls they missed

The browser remembers `lastSeq`, the number of the last ball it showed. When the connection drops it reconnects (waiting 0.5 s, 1 s, 2 s … up to 15 s, plus random jitter, so a crowd does not return all at once) to:

```
/ws?matchId=demo&since=<lastSeq>
```

The hub then does this for that fan, in this exact order:

1. **Join the match in "buffer mode".** From now on every new live message for this fan is put in a waiting list instead of being sent.
2. **Replay.** Read `balls` with `seq > since`, oldest first, and send each one.
3. **Flush.** Send the waiting messages, skipping any ball whose `seq` is not above the last one sent.
4. **Go live** and send `{type:"synced"}`.

Steps 3 and 4 have no `await` between them, so no ball can arrive in the gap. Because of step 1, a ball that is created during the replay is never lost, and because of the skip rule in step 3 it is never sent twice. The browser also ignores any `seq` it already has.

The same code (`catchUp`) runs after a Redis outage: events published while Redis was down never reached this server, so the hub re-reads the database for every live fan and sends what is missing.

Other safety nets: servers ping every fan every 20 seconds and drop dead connections; a fan whose socket has more than 1 MB waiting to be sent is dropped (it reconnects and catches up from the database); `since` that is not a whole number gets close code 4400; an unknown match gets 4404.

## How the AI is stopped from inventing stats

See [AI-GUARDRAILS.md](AI-GUARDRAILS.md). In short: the server counts every number from the database, the AI may only reword those facts, and a validator throws away any answer containing a number or name that is not in the facts. Questions outside the supported topics are refused without calling the AI.

## Security basics

- Passwords are hashed with bcrypt. Tokens are JWTs sent as `Authorization: Bearer`.
- Signup can only create a `fan`. The admin comes from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- `POST /simulate` needs the admin role (401 without a token, 403 for a fan).
- Login, chat and Ask are rate limited (shared through Redis when it is on).
- CORS only allows `CORS_ORIGIN`. Secrets are only read from environment variables.

## Tests

`npm test` runs unit tests (scoring, validator, rate limiter) and contract tests against the real HTTP and WebSocket API, each file with its own throwaway database. The Redis tests skip themselves when no Redis is running. `npm run loadtest` is the live-feed check (see [SCALING.md](SCALING.md)).
