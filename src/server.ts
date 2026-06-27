import Fastify from 'fastify';
import cors from '@fastify/cors';
import { supabase, hasDb } from './db.js';
import { debriefLine, hasAI } from './ai.js';

const TABLE = 'skybreak_scores';

const app = Fastify({
  logger: true,
  trustProxy: true // behind Railway's proxy
});

/* ── CORS: www + non-www (+ any extra origins from env) ───────── */
const allowed = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

await app.register(cors, {
  origin(origin, cb) {
    // allow same-origin / curl / server-to-server (no Origin header)
    if (!origin) return cb(null, true);
    if (allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
    cb(null, false);
  },
  methods: ['GET', 'POST', 'OPTIONS']
});

/* ── helpers ─────────────────────────────────────────────────── */
const clampInt = (v: unknown, min: number, max: number, dflt = 0): number => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, n));
};

const cleanName = (v: unknown): string => {
  let s = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (!s) s = 'PILOT';
  return s.slice(0, 24);
};

/* ── health ──────────────────────────────────────────────────── */
app.get('/health', async () => ({
  ok: true,
  service: 'playskybreak-api',
  db: hasDb,
  ai: hasAI,
  ts: Date.now()
}));

/* ── submit a run ────────────────────────────────────────────── */
app.post('/api/score', async (req, reply) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const row = {
    name: cleanName(b.name),
    score: clampInt(b.score, 0, 1_000_000_000),
    altitude: clampInt(b.altitude, 0, 100_000_000), // metres
    wallet: typeof b.wallet === 'string' ? b.wallet.slice(0, 64) : null
  };

  if (!hasDb) return reply.code(503).send({ ok: false, error: 'db_unconfigured' });

  const { error } = await supabase.from(TABLE).insert(row);
  if (error) {
    app.log.error(error);
    return reply.code(500).send({ ok: false, error: 'insert_failed' });
  }
  return { ok: true };
});

/* ── leaderboard (top by score) ──────────────────────────────── */
app.get('/api/leaderboard', async (req, reply) => {
  const q = (req.query ?? {}) as Record<string, unknown>;
  const limit = clampInt(q.limit, 1, 50, 8);

  if (!hasDb) return { scores: [] };

  const { data, error } = await supabase
    .from(TABLE)
    .select('name, score, altitude, created_at')
    .order('score', { ascending: false })
    .limit(limit);

  if (error) {
    app.log.error(error);
    return reply.code(500).send({ scores: [], error: 'query_failed' });
  }
  return { scores: data ?? [] };
});

/* ── stats (aggregate) ───────────────────────────────────────── */
app.get('/api/stats', async (_req, reply) => {
  if (!hasDb) return { runs: 0, topScore: 0, topAltitude: 0 };

  const [{ count }, top, high] = await Promise.all([
    supabase.from(TABLE).select('*', { count: 'exact', head: true }),
    supabase.from(TABLE).select('score').order('score', { ascending: false }).limit(1),
    supabase.from(TABLE).select('altitude').order('altitude', { ascending: false }).limit(1)
  ]);

  return {
    runs: count ?? 0,
    topScore: top.data?.[0]?.score ?? 0,
    topAltitude: high.data?.[0]?.altitude ?? 0
  };
});

/* ── AI mission debrief (optional) ───────────────────────────── */
app.post('/api/debrief', async (req) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const altitude = clampInt(b.altitude, 0, 100_000_000);
  const score = clampInt(b.score, 0, 1_000_000_000);
  const line = await debriefLine(altitude, score); // null if AI disabled
  return { line };
});

/* ── boot ────────────────────────────────────────────────────── */
const port = Number(process.env.PORT) || 3000; // Railway injects PORT
app
  .listen({ port, host: '0.0.0.0' })
  .then((addr) => app.log.info(`SKYBREAK API up on ${addr}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
