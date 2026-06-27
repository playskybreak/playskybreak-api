import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const hasDb = Boolean(url && key);

if (!hasDb) {
  console.warn(
    '[db] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — leaderboard routes will 503 until configured.'
  );
}

// Service-role client: server-side only, bypasses RLS.
// Constructed only when configured — the SDK throws on an empty URL,
// so routes guard on `hasDb` before touching this.
export const supabase: SupabaseClient = hasDb
  ? createClient(url!, key!, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : (null as unknown as SupabaseClient);
