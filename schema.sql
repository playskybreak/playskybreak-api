-- ============================================================
-- SKYBREAK — Supabase schema
-- Run this once in the Supabase SQL editor (Singapore project).
-- ============================================================

create table if not exists public.skybreak_scores (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 24),
  score      integer not null check (score >= 0),
  altitude   integer not null default 0 check (altitude >= 0),  -- peak altitude in metres
  wallet     text,                                              -- optional, nullable (future use)
  created_at timestamptz not null default now()
);

-- Leaderboard reads: top scores, and top altitudes.
create index if not exists skybreak_scores_score_idx
  on public.skybreak_scores (score desc);

create index if not exists skybreak_scores_altitude_idx
  on public.skybreak_scores (altitude desc);

-- ── Row Level Security ──────────────────────────────────────
-- The API uses the SERVICE ROLE key, which bypasses RLS entirely.
-- RLS is enabled so that the anon/public key (if ever exposed)
-- cannot read or write. Keep all access going through the backend.
alter table public.skybreak_scores enable row level security;

-- (Intentionally NO anon policies — the backend service role is the
--  only writer/reader. If you later want public read-only access
--  directly from the browser, uncomment:)
--
-- create policy "public read" on public.skybreak_scores
--   for select using (true);
