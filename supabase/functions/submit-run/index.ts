// POST /submit-run {token, run, ghost} -> {accepted, best, rank, of}. Validates and recomputes the score on the server, then saves with the service role
// (provided automatically to the function by Supabase as SUPABASE_SERVICE_ROLE_KEY; it is never in the repo or sent to the browser).
import { handleSubmitRun } from '../_shared/handlers.js';
import { levelFacts } from '../_shared/level-facts.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const URL_ = Deno.env.get('SUPABASE_URL'), SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const rest = (path: string, init: RequestInit = {}) => fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });

async function userFrom(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization'); if (!auth) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' } });
  return r.ok ? ((await r.json()).id ?? null) : null;
}

const db = {
  async getBest(user: string, day: number) { const r = await rest(`runs?user_id=eq.${user}&day=eq.${day}&select=id,score`); const a = await r.json(); return a[0] ?? null; },
  async tokenUsed(user: string, startedAt: number) { const r = await rest(`runs?user_id=eq.${user}&started_at=eq.${startedAt}&select=id`); return (await r.json()).length > 0; },
  async saveRun(row: Record<string, unknown>) {
    const r = await rest('runs?on_conflict=user_id,day', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
    const a = await r.json(); return a[0].id as string;
  },
  async saveGhost(runId: string, data: unknown) { await rest('ghosts?on_conflict=run_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ run_id: runId, data }) }); },
  async standing(day: number, score: number) {
    const higher = await rest(`runs?day=eq.${day}&score=gt.${score}&select=id`, { headers: { Prefer: 'count=exact', Range: '0-0' } });
    const all = await rest(`runs?day=eq.${day}&select=id`, { headers: { Prefer: 'count=exact', Range: '0-0' } });
    const n = (r: Response) => Number((r.headers.get('content-range') ?? '*/0').split('/')[1]) || 0;
    return { rank: 1 + n(higher), of: Math.max(1, n(all)) };
  },
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { reason: 'method' });
  let body: unknown = null; try { body = await req.json(); } catch { /* handled by the handler */ }
  const r = await handleSubmitRun({ user: await userFrom(req), body, now: Date.now() }, { secret: Deno.env.get('RUN_TOKEN_SECRET') ?? '', db, levelFor: levelFacts });
  return json(r.status, r.body);
});
