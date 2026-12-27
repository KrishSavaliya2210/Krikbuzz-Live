# Krikbuzz Live

A live cricket match centre. A demo match is always being played. Every ball reaches every fan in real time. Fans can predict overs, climb a leaderboard, chat, and ask questions about the match. If the network drops, the app still opens and shows the last scorecard.

| | |
|---|---|
| Live app | https://krikbuzz-match-centre.vercel.app |
| Live API | https://krikbuzz-backend-rrfh.onrender.com (`/api/health`) |
| Backend | Node.js 22, TypeScript, Express 5, MongoDB, plain `ws`, optional Redis and Groq |
| Frontend | React 18, Vite, TanStack Query, React Router |

The free Render plan sleeps when idle, so the first request after a quiet period can take about a minute. Open the live API link first to wake it.

## Quick tour (2 minutes)

1. Open the app. The **Live** page shows the score, the latest ball, this over, a runs-per-over chart and the ball-by-ball feed. It updates every 2 seconds with no refresh.
2. Click **Log in**, then **Sign up** (any email, a password of 6+ characters).
3. **Predict**: pick how many runs the next over will score (`0-5`, `6-10`, `11+`). 10 points for the right range, 3 for the neighbouring range.
4. **Board**: the leaderboard updates when an over ends.
5. **Chat**: send a message. Abuse is refused. More than 5 messages in 10 seconds is refused with a wait time.
6. **Ask**: try "Who is the top scorer?" (answered from the data) and "What's the weather?" (refused, not guessed).
7. Toggle the sun/moon button for light or dark. Resize to a phone width to see the bottom navigation.
8. Turn the network off and reload. The last scorecard still shows.

## Test logins

| Who | How |
|---|---|
| Fan | Sign up in the app with any email and a password of 6+ characters |
| Admin | Created at server start from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Local default from `.env.example`: `admin@krikbuzz.local` / `change-me-admin` |

The admin can use the **Admin controls** card on the Live page (bowl a ball, pause, resume, reset) and `POST /api/matches/:id/simulate`. A fan gets 403 there. Signup can never create an admin.
The live admin password is set in Render's environment and is not in this repository.

## Run it locally

You need Node 22 and a MongoDB database (a free MongoDB Atlas cluster is fine).

```
# backend
cd krikbuzz-backend
cp .env.example .env     # fill in MONGODB_URI and JWT_SECRET (see below)
npm install
npm run dev              # http://localhost:4000/api/health

# frontend (second terminal)
cd krikbuzz-frontend
cp .env.example .env
npm install
npm run dev              # http://localhost:5173
```

The demo match starts by itself when the backend starts. `GROQ_API_KEY` and `REDIS_URL` are optional. Without a Groq key, commentary and answers come from templates and the database. Without Redis, the app runs as one server.

### `.env.example` (backend)

```
PORT=4000
MONGODB_URI=
MONGODB_DB=krikbuzz
CORS_ORIGIN=http://localhost:5173
JWT_SECRET=change-me
ADMIN_EMAIL=admin@krikbuzz.local
ADMIN_PASSWORD=change-me-admin
SIM_INTERVAL_MS=2000
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
REDIS_URL=
```

### `.env.example` (frontend)

```
VITE_API_URL=http://localhost:4000
VITE_WS_URL=
```

| Name | What it is |
|---|---|
| `MONGODB_URI`, `MONGODB_DB` | the database (required) |
| `JWT_SECRET` | secret for login tokens (required; use a long random value) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the admin account, created at start |
| `CORS_ORIGIN` | the exact address of the frontend, no trailing slash |
| `GROQ_API_KEY`, `GROQ_MODEL` | optional AI |
| `REDIS_URL` | optional. Needed to run several servers (see below) |
| `SIM_INTERVAL_MS` | time between balls (default 2000) |
| `VITE_API_URL` | frontend: the backend address |
| `VITE_WS_URL` | frontend, optional: defaults to the API address with `ws://` or `wss://` |

## API (kept exactly as the brief)

| Method and path | What it does |
|---|---|
| `GET /api/health` | `{"status":"ok"}` |
| `POST /api/auth/signup`, `POST /api/auth/login` | return `{token, user}`. Use `Authorization: Bearer <token>` |
| `GET /api/matches` | `{matches:[...]}` |
| `GET /api/matches/:id/balls?since=<seq>` | `{balls:[...]}`, only balls after `seq`, oldest first |
| `POST /api/matches/:id/predictions` | body `{innings, over, bucket}`, bucket is `0-5`, `6-10` or `11+` |
| `GET /api/matches/:id/leaderboard` | ranked fans |
| `POST /api/matches/:id/chat` | body `{text}`. 422 if moderated, 429 if too fast |
| `POST /api/matches/:id/ask` | body `{question}`, returns `{answer}` |
| `POST /api/matches/:id/simulate` | admin only |

Extra endpoints used by the app: `GET /api/time`, `GET /api/matches/:id`, `GET /api/matches/:id/summary` (AI innings summary with 3 highlights), `GET /api/matches/:id/chat`, `GET /api/matches/:id/predictions/mine`, `GET /api/auth/me`.

**WebSocket:** `/ws?matchId=<id>&since=<seq>`. Every ball is a JSON message with `"type":"ball"` and an increasing integer `seq`. Other messages: `commentary`, `leaderboard`, `chat`, and `synced` (sent once the replay is finished). The server closes with code 4400 for bad input and 4404 for an unknown match.

## Feature status

| Item | Status | Notes |
|---|---|---|
| M1 Auth and roles | Done | JWT, bcrypt, fan and admin |
| M2 Live ball feed | Done | simulator never stops; many balls stored per match |
| M3 Realtime, reconnect replay | Done | replay by `seq`, no gaps, no repeats, in order |
| M4 Predictions, leaderboard | Done | one guess per over, locked when the over starts |
| M5 Chat | Done | 5 per 10 s limit, moderation returns 422 |
| M6 AI commentary, Ask the match | Done | numbers checked by a validator, fallbacks without AI |
| M7 UI quality | Done | dark and light, responsive, keyboard and screen-reader friendly |
| G1 Redis across 2 servers | Done | tested locally with 2 servers, not on the deployed service |
| G2 AI innings summary (3 highlights) | Done | |
| Bonus: PWA, offline scorecard | Done | |
| Bonus: wicket push notifications | Not built | |
| Bonus: voice "Ask the match" | Not built | |

## AI usage log

**1. AI inside the product** (Groq, model `openai/gpt-oss-20b`, temperature 0.2)

| Use | How it is controlled |
|---|---|
| Commentary line per ball | Sent after the ball, as a separate message. A template is used if the AI is slow or down. |
| "Ask the match" wording | The server works out the facts from the database. The AI only rewords them. A validator rejects any number or name that is not in the facts and falls back to a plain data answer. Unsupported questions are refused without calling the AI. |
| Innings summary and 3 highlights | Same facts-only and validator rules. |
| Chat moderation | A word list runs first. An AI classifier runs second. If the AI fails, chat stays open (fail open). |

Details: [AI-GUARDRAILS.md](krikbuzz-backend/docs/AI-GUARDRAILS.md).

**2. AI used to build it** (Claude Code)

The project was built with Claude Code, one phase at a time (setup, auth, scoring, simulator, WebSocket replay, predictions, chat, AI, frontend, Redis, offline, load test, docs, deploy, redesign). The rules I set: simple names, four files per backend module (`routes`, `controller`, `service`, `dao`), MongoDB only in the `dao`, TanStack Query for every API call, and no commit or push without asking. Every phase was checked with automated tests, and the UI and offline mode were also checked in a real Chrome browser. Real problems found and fixed on the way:

- The first Groq model was retired. The model was changed and is now a setting.
- `gpt-oss` spends tokens on hidden reasoning, so answers came back empty. Fixed with low reasoning effort and extra token room.
- Tests that called the real Groq were flaky. Tests now run with the key blank.
- The service worker missed its cache because the host sends `Vary: Origin`. Fixed with `ignoreVary`.
- Load test on the free Render plan sometimes passed the 1 second limit and sometimes did not (see Known limits).

All AI-written code was run and tested. It was not trusted by reading alone.

## Tests and load test

```
cd krikbuzz-backend  && npm test          # the Redis tests skip if no Redis is running
cd krikbuzz-frontend && npm test
```

Tests use their own throwaway databases (`krikbuzz_test_<name>`) and never call the real Groq.

```
cd krikbuzz-backend
npm run loadtest                                                       # 50 fans on localhost
npm run loadtest -- --url https://<your-backend> --clients 50 --balls 10
```

It opens 50 fans, makes some drop and rejoin with `since=<last ball>`, and checks that every fan got every ball once, in order, within 1 second. It exits with code 1 if anything fails. Measured results for 50 up to 5,000 fans are in [SCALING.md](krikbuzz-backend/docs/SCALING.md).

## Project structure

```
krikbuzz-backend/src
  auth/ matches/ predictions/ chat/ ask/   routes, controller, service, dao (four files each)
  sim/        the demo match simulator
  ws/         WebSocket hub and event bus
  ai/         Groq client, commentary, validator, summary, moderation
  scoring/    pure score functions
krikbuzz-frontend/src
  pages/      Live, Predict, Leaderboard, Chat, Ask, 404 (inside MatchLayout)
  components/ hooks/ lib/   shared
  modules/<feature>/{components,hooks,types,services,lib,constants}
```

## Deploy

1. **Database:** MongoDB Atlas. Allow the backend's access in Network Access.
2. **Backend (Render):** New, Blueprint, pick this repo (it reads `render.yaml`). Fill in the secrets Render asks for. Check `https://<backend>/api/health`.
3. **Frontend (Vercel):** import the repo, set the Root Directory to `krikbuzz-frontend`, and add `VITE_API_URL=https://<backend>`.
4. Put the exact Vercel address in the backend's `CORS_ORIGIN` and redeploy the backend.
5. Run the load test against `https://<backend>`.

## Design notes

- [ARCHITECTURE.md](ARCHITECTURE.md): diagram, data model, how a reconnecting fan gets missed balls, trade-offs
- [AI-GUARDRAILS.md](krikbuzz-backend/docs/AI-GUARDRAILS.md): how the AI is stopped from inventing stats
- [SCALING.md](krikbuzz-backend/docs/SCALING.md): what breaks first at 100,000 fans

## Known limits

- Render's free plan is slow and sleeps. A paid instance in the same region as the database is needed for a steady sub-second feed. On the free plan, 50 fans measured about 400 ms on average, and the slowest ball once went over 1 second.
- The simulator keeps bowling after a chase is won. The screen shows "Finished" as soon as the target is passed.
- Redis was tested with two local servers, not on the deployed service.
- Scaling numbers were measured on one machine, up to 5,000 fans. 100,000 is reasoned, not measured.
- No automated accessibility audit and no React component tests. Not tested on a real phone or in Safari.
