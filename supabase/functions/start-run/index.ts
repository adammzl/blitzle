// POST /start-run {day} -> {token, startedAt}. Needs a signed-in user. Secrets come from the function environment (RUN_TOKEN_SECRET), never from the repo.
import { handleStartRun } from '../_shared/handlers.js';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function userFrom(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization'); if (!auth) return null;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' } });
  return r.ok ? ((await r.json()).id ?? null) : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { reason: 'method' });
  let body: { day?: number } = {}; try { body = await req.json(); } catch { /* handled below */ }
  const r = await handleStartRun({ user: await userFrom(req), day: body.day as number, now: Date.now() }, { secret: Deno.env.get('RUN_TOKEN_SECRET') ?? '' });
  return json(r.status, r.body);
});
