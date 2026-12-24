# Krikbuzz Backend

Node.js + Express + MongoDB + `ws`. See the [root README](../README.md) for the full setup, settings, load test and deploy steps.

```
cp .env.example .env   # then put your MongoDB connection string in MONGODB_URI
npm install
npm run dev            # http://localhost:4000/api/health
npm test
npm run loadtest       # 50 fans, checks every ball arrives in order within 1 s
```

Docs: `docs/ARCHITECTURE.md`, `docs/AI-GUARDRAILS.md`, `docs/SCALING.md`.
