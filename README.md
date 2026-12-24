# Krikbuzz Live

A live cricket match centre. A demo match is always being played: every ball reaches every fan in real time, fans can predict overs, chat, and ask questions about the match. It also works offline (it shows the last scorecard).

- `krikbuzz-backend/`: Node.js, Express, MongoDB, plain `ws` WebSockets, optional Redis and Groq
- `krikbuzz-frontend/`: React, Vite, TanStack Query

Design notes: [ARCHITECTURE](krikbuzz-backend/docs/ARCHITECTURE.md) (including how a reconnecting fan gets missed balls), [AI-GUARDRAILS](krikbuzz-backend/docs/AI-GUARDRAILS.md) (how the AI is stopped from inventing stats), [SCALING](krikbuzz-backend/docs/SCALING.md) (what breaks first at 100,000 fans).

## Run it locally

You need Node 22 and a MongoDB database (a free MongoDB Atlas cluster is fine).

```
# backend
cd krikbuzz-backend
cp .env.example .env     # fill in MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run dev              # http://localhost:4000/api/health

# frontend (second terminal)
cd krikbuzz-frontend
cp .env.example .env
npm install
npm run dev              # http://localhost:5173
```

`GROQ_API_KEY` and `REDIS_URL` are optional. Without a Groq key, commentary and answers come from templates and the database. Without Redis, the app runs as one server.

## Settings (backend `.env`)

| Name | What it is |
|---|---|
| `MONGODB_URI`, `MONGODB_DB` | the database |
| `JWT_SECRET` | secret for login tokens (required) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the admin account, created at start |
| `CORS_ORIGIN` | the exact address of the frontend |
| `GROQ_API_KEY`, `GROQ_MODEL` | optional AI |
| `REDIS_URL` | optional, needed to run several servers |
| `SIM_INTERVAL_MS` | time between balls (default 2000) |

Frontend: `VITE_API_URL` (the backend address), `VITE_WS_URL` (optional).

## Tests

```
cd krikbuzz-backend  && npm test          # 109+ tests; the Redis ones skip if no Redis is running
cd krikbuzz-frontend && npm test
```

### Load test

With the backend running:

```
cd krikbuzz-backend
npm run loadtest                                           # 50 fans on localhost
npm run loadtest -- --url https://<your-backend> --clients 50 --balls 10
```

It opens the fans, makes some of them drop and rejoin with `since=<last ball>`, and checks that every fan got every ball once, in order, within 1 second. It exits with code 1 if anything fails.

## Deploy

1. **Database:** MongoDB Atlas. Allow the backend's access in Network Access.
2. **Backend (Render):** New, Blueprint, pick this repo (it reads `render.yaml`). Fill in the secrets Render asks for. Set `CORS_ORIGIN` to the frontend address once you have it. Check `https://<backend>/api/health`.
3. **Frontend (Vercel):** import the repo, set the Root Directory to `krikbuzz-frontend`, and add `VITE_API_URL=https://<backend>`.
4. Put the Vercel address in the backend's `CORS_ORIGIN` and redeploy the backend.
5. Run the load test against `https://<backend>`.

Render's free plan sleeps when idle, so the first request can take about a minute. For a live evaluation use a paid instance, or open the app first.
