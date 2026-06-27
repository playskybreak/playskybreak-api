# SKYBREAK — backend (`playskybreak-api`)

Fastify + TypeScript API for SKYBREAK: stores leaderboard runs in Supabase and serves an
optional AI "mission debrief" via OpenRouter (Claude Haiku 4.5). The frontend
(`../frontend`, → playskybreak.xyz) works fully without this; the backend just adds the live
board and AI lines.

- **Runtime:** Node 22 (pinned) · **Host:** Railway
- **DB:** Supabase (Singapore) — table `skybreak_scores`
- **AI:** OpenRouter / Claude Haiku 4.5 — optional

```
backend/
├── src/
│   ├── server.ts      ← Fastify app + routes + CORS (www + non-www)
│   ├── db.ts          ← Supabase service-role client (lazy; boots without env)
│   └── ai.ts          ← OpenRouter Haiku 4.5 debrief
├── schema.sql         ← run once in Supabase
├── package.json       ← scripts: build (tsc) / start (node dist/server.js)
├── tsconfig.json      ← NodeNext ESM
├── nixpacks.toml      ← pins Node 22 on Railway
├── .nvmrc             ← 22
├── .env.example
└── .gitignore
```

---

## 1. Deploy → Railway

1. Push this folder to a GitHub repo (suggested name: `playskybreak-api`).
2. New Railway project → Deploy from that repo.
3. Railway auto-detects Node via `nixpacks.toml` (Node 22). Build/start from `package.json`:
   - build: `tsc`
   - start: `node dist/server.js`
4. **Do NOT set PORT** — Railway injects it; the server reads `process.env.PORT` (host `0.0.0.0`).
5. Set environment variables (see `.env.example`):

   | Variable | Required | Notes |
   |---|---|---|
   | `SUPABASE_URL` | yes | from Supabase project settings |
   | `SUPABASE_SERVICE_ROLE_KEY` | yes | **service role**, server-side only |
   | `ALLOWED_ORIGINS` | yes | `https://playskybreak.xyz,https://www.playskybreak.xyz` (www + non-www) |
   | `OPENROUTER_API_KEY` | no | omit to disable AI; frontend uses local debrief lines |

6. Copy the Railway URL (e.g. `https://playskybreak-api-production.up.railway.app`) and put it
   in the frontend's `js/config.js` → `API`. Re-upload `config.js`.

Health check: `GET /health` → `{"ok":true,...}`.

Routes:
- `GET  /health`
- `POST /api/score`        — body `{ name, score, altitude }`
- `GET  /api/leaderboard`  — `?limit=8` → `{ scores: [...] }`
- `GET  /api/stats`        — `{ runs, topScore, topAltitude }`
- `POST /api/debrief`      — body `{ altitude, score }` → `{ line }` (`null` if AI off)

The backend degrades gracefully: with no Supabase env it boots fine and score routes return
503; with no OpenRouter key `/api/debrief` returns `{ line: null }` and the frontend shows its
own one-liners.

---

## 2. Database → Supabase

In the Supabase SQL editor (Singapore project), run **`schema.sql`**. It creates
`skybreak_scores` with indexes on `score` and `altitude`, and enables RLS (the service-role
backend bypasses it; the anon key gets nothing).

---

## 3. Local dev

```bash
npm install
npm run build
npm start          # http://localhost:3000  (no env = degraded but boots)
```

Point the frontend's `config.js` → `API` at `http://localhost:3000` to test the live board.
