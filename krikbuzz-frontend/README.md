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

## Pages

One page per job, with a header and navigation (top on desktop, bottom on phones) that stay while you move around. The live WebSocket connection is opened once in `pages/MatchLayout.tsx` and shared by every page.

| Address | Page | What it is for |
|---|---|---|
| `/` | `LivePage` | scoreboard for both teams, what is happening, this over, latest ball, innings summary, ball by ball |
| `/predict` | `PredictPage` | steps explained, choose an over and a range, my predictions and their points |
| `/leaderboard` | `LeaderboardPage` | top three, everyone's points, where you stand |
| `/chat` | `ChatPage` | fan chat with rules, bubbles, moderation and rate-limit messages |
| `/ask` | `AskPage` | a conversation with the match data, with what can and cannot be asked |

`vercel.json` sends every address to `index.html`, so a direct link such as `/predict` works.

## Look and layout

- Two themes, dark (default) and light, switched with the button in the header. The choice is saved on the device (`hooks/useTheme.ts`) and applied before the page paints. Every colour is a variable at the top of `src/index.css`.
- Phones (under 900 px): one column, navigation at the bottom.
- Tablets (900 px and up): navigation at the top (icons only below 1200 px), two columns. Laptops use the full width: the live page has the scoreboard on the left and a scrolling ball-by-ball feed on the right, and the Predict, Chat, Ask and Leaderboard pages have a side panel with the live score or help.
- The header shows a small live score on every page except the Live page itself.
- The runs-per-over chart (`RunsChart.tsx`) is drawn in SVG from the recent balls, so it needs no chart library.
