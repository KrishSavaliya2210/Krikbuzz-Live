# Krikbuzz Frontend

React (Vite + TypeScript) mobile-first match centre. Every API call is a TanStack Query hook.

```
cp .env.example .env     # VITE_API_URL=http://localhost:4000
npm install
npm run dev              # http://localhost:5173  (start the backend too)
npm test                 # unit tests for the pure helpers
npm run build
```

## Folder structure

Shared, reusable code lives directly in `src/`. Everything that belongs to one feature lives in `src/modules/<feature>/`.

```
src/
  components/    shared UI (Tabs)
  hooks/         shared hooks (useScrollToBottom)
  lib/           shared helpers (api.ts = fetch wrapper, token.ts)
  pages/         screens that put modules together (MatchPage)
  modules/
    auth/ match/ predictions/ leaderboard/ chat/ ask/
      components/   the feature's screens and widgets
      hooks/        one file per hook (useLogin.ts, useMatch.ts, ...): each wraps one API route with TanStack Query
      services/     plain functions that call the API (no React)
      types/        TypeScript types
      constants/    query keys, labels, limits
      lib/          pure helpers for this feature (match/lib/match.ts is unit tested)
```

A module only gets the folders it needs.

## How live data flows

`modules/match/hooks/useMatchSocket.ts` keeps one WebSocket open and writes every ball, commentary line, chat message and leaderboard update into the TanStack Query cache, so screens just read from their query hooks.
It remembers the last ball number, so after a dropped connection the server replays every missed ball in order before going live again. Reconnects use exponential backoff with jitter.

## Offline (PWA)

- `public/manifest.webmanifest` and the icons make the app installable.
- `sw/sw.js` is the service worker. The build (`vite.config.ts`) fills in the list of built files and writes it to `dist/sw.js`. It saves the app shell, so the app opens with no network. API calls and the WebSocket are never cached.
- `modules/match/lib/savedScorecard.ts` keeps the latest scorecard (score plus the last 12 balls) in `localStorage` every time the match data changes.
- When the server cannot be reached, `OfflineScorecard` shows that saved scorecard with the time it was saved. When the connection returns, the live data and the socket take over again.
- The service worker only runs in the production build (`npm run build && npm run preview`). When deploying, serve `sw.js` with `Cache-Control: no-cache` so updates are picked up.
