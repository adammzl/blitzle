// Pure request handlers for the edge functions (dependencies injected, so they are unit-tested in node).
// Entries in supabase/functions/*/index.ts only wire Deno, auth and a real database around these.
import { signToken, verifyToken } from './run-token.js';
import { validateRun } from './validate-run.js';

const ok = (body) => ({ status: 200, body }), no = (status, reason) => ({ status, body: { reason } });
const dayOf = (ms) => { const d = new Date(ms); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };

export async function handleStartRun({ user, day, now }, { secret }) {
  if (!user) return no(401, 'unauthenticated');
  if (!Number.isInteger(day) || ![dayOf(now - 86400000), dayOf(now), dayOf(now + 86400000)].includes(day)) return no(400, 'bad-day');
  return ok({ token: await signToken({ user, day, startedAt: now }, secret), startedAt: now });
}

export async function handleSubmitRun({ user, body, now }, { secret, db, levelFor }) {
  try {
    if (!user) return no(401, 'unauthenticated');
    if (!body || typeof body !== 'object' || !body.run || typeof body.run !== 'object') return no(400, 'input');
    const { run, ghost, token } = body, day = run.day;
    const v = await verifyToken(token, secret, { now, day });
    if (!v.ok) return no(400, v.reason);
    if (v.user !== user) return no(400, 'token-user');
    if (await db.tokenUsed(user, v.startedAt)) return no(400, 'token-used');
    if (run.kind !== 'CLEAR') return ok({ accepted: false, reason: 'not-clear' });
    if (!Number.isFinite(run.t) || now - v.startedAt < (run.t - 2) * 1000) return no(400, 'too-fast');
    const facts = levelFor(day); // weights, time limit and ammo come from the server's own copy of the day, never from the client
    const checked = validateRun({ run: { ...run, weights: facts.weights, timeLimit: facts.timeLimit, ammoMax: facts.ammoMax }, ghost, level: facts });
    if (!checked.ok) return no(400, checked.reason);
    const best = await db.getBest(user, day);
    if (best && run.score <= best.score) return ok({ accepted: true, best: false, ...(await db.standing(day, best.score)) });
    const id = await db.saveRun({ user_id: user, day, score: run.score, t: run.t, kills: run.kills, total: run.total, hp: run.hp, headshots: run.headshots, universe: facts.universe, twist: facts.twist, weapon: facts.weapon, look: facts.look, started_at: v.startedAt });
    await db.saveGhost(id, ghost);
    return ok({ accepted: true, best: true, ...(await db.standing(day, run.score)) });
  } catch { return no(400, 'input'); }
}
