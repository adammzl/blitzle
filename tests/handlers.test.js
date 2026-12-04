import { describe, it, expect } from 'vitest';
import { handleStartRun, handleSubmitRun } from '../src/handlers.js';
import { levelFacts } from '../src/level-facts.js';
import { scoreParts, finalScore } from '../src/scoring.js';
import { signToken } from '../src/run-token.js';

const SECRET = 's3cret-test', DAY = 20261204, NOW = Date.UTC(2026, 11, 4, 12, 0, 0);
const facts = levelFacts(DAY);

function fakeDb() {
  const runs = new Map(), ghosts = new Map(), tokens = new Set();
  return {
    runs, ghosts,
    async getBest(user, day) { return runs.get(user + ':' + day) || null; },
    async tokenUsed(user, startedAt) { return tokens.has(user + ':' + startedAt); },
    async saveRun(row) { const id = 'run-' + (runs.size + 1); runs.set(row.user_id + ':' + row.day, { ...row, id }); tokens.add(row.user_id + ':' + row.started_at); return id; },
    async saveGhost(id, g) { ghosts.set(id, g); },
    async standing(day, score) { const all = [...runs.values()].filter((r) => r.day === day); return { rank: 1 + all.filter((r) => r.score > score).length, of: Math.max(1, all.length) }; },
  };
}
const deps = (db) => ({ secret: SECRET, db, levelFor: levelFacts });

function makeBody(over = {}, ghostOver = {}) {
  const T = 20, s = [];
  for (let i = 0; i <= T * 20; i++) { const t = i / 20, k = Math.min(1, t / T); s.push(Math.round(t * 100), Math.round((facts.start.x + (facts.exit.x - facts.start.x) * k) * 100), Math.round((facts.start.z + (facts.exit.z - facts.start.z) * k) * 100), 0); }
  const run = { kind: 'CLEAR', t: T, hp: 90, shots: 6, hits: 5, ammo: 10, kills: 4, total: facts.enemies, headshots: 1, day: DAY, universe: 1, twist: 'x', weapon: 'y', look: 'z', ...over };
  const parts = scoreParts({ ...run, ammoMax: facts.ammoMax, weights: facts.weights, timeLimit: facts.timeLimit });
  run.score = over.score ?? finalScore(parts, run.kind);
  return { run, ghost: { s, shots: [100, 200, 300, 400, 500, 600], kills: [150, 250, 450, 550], ...ghostOver } };
}
async function submit(db, o = {}, user = 'u1', now = NOW + 30_000, startedAt = NOW) {
  const token = o.token ?? await signToken({ user, day: DAY, startedAt }, SECRET);
  return handleSubmitRun({ user, body: { token, ...(o.body || makeBody(o.run, o.ghost)) }, now }, deps(db));
}

describe('start-run', () => {
  it('issues a token for an authenticated user on today (+-1)', async () => {
    const r = await handleStartRun({ user: 'u1', day: DAY, now: NOW }, { secret: SECRET });
    expect(r.status).toBe(200); expect(r.body.token).toMatch(/\./); expect(r.body.startedAt).toBe(NOW);
    expect((await handleStartRun({ user: 'u1', day: DAY - 1, now: NOW }, { secret: SECRET })).status).toBe(200);
  });
  it('rejects unauthenticated users and far days', async () => {
    expect((await handleStartRun({ user: null, day: DAY, now: NOW }, { secret: SECRET })).status).toBe(401);
    for (const d of [20261101, 20271204, 'x', null]) expect((await handleStartRun({ user: 'u1', day: d, now: NOW }, { secret: SECRET })).status).toBe(400);
  });
});

describe('submit-run', () => {
  it('saves a valid clear with its ghost and returns the standing', async () => {
    const db = fakeDb(), r = await submit(db);
    expect(r.status).toBe(200); expect(r.body).toMatchObject({ accepted: true, best: true, rank: 1, of: 1 });
    expect(db.runs.size).toBe(1); expect(db.ghosts.size).toBe(1);
  });
  it('401 without a user, 400 for forged / foreign-user / wrong-day / expired tokens', async () => {
    const db = fakeDb();
    expect((await handleSubmitRun({ user: null, body: {}, now: NOW }, deps(db))).status).toBe(401);
    const good = await signToken({ user: 'u1', day: DAY, startedAt: NOW }, SECRET);
    expect((await submit(db, { token: good + 'x' })).status).toBe(400);
    expect((await submit(db, { token: await signToken({ user: 'u2', day: DAY, startedAt: NOW }, SECRET) })).body.reason).toBe('token-user');
    expect((await submit(db, { token: await signToken({ user: 'u1', day: DAY - 1, startedAt: NOW }, SECRET) })).body.reason).toBe('wrong-day');
    expect((await submit(db, {}, 'u1', NOW + 700_000)).body.reason).toBe('expired');
    expect(db.runs.size).toBe(0);
  });
  it('rejects a run submitted faster than its claimed time', async () => {
    const db = fakeDb(); expect((await submit(db, {}, 'u1', NOW + 5_000)).body.reason).toBe('too-fast'); expect(db.runs.size).toBe(0);
  });
  it('rejects a score that disagrees with the recomputed one and never saves it', async () => {
    const db = fakeDb(); const r = await submit(db, { run: { score: 999999 } });
    expect(r.status).toBe(400); expect(r.body.reason).toBe('score'); expect(db.runs.size).toBe(0);
  });
  it('rejects broken or oversize ghosts', async () => {
    const db = fakeDb();
    expect((await submit(db, { ghost: { s: new Array(4 * 20 * 300).fill(0) } })).status).toBe(400);
    expect((await submit(db, { body: { run: makeBody().run, ghost: null } })).status).toBe(400);
    expect(db.runs.size).toBe(0);
  });
  it('a death is acknowledged but not saved', async () => {
    const db = fakeDb(); const r = await submit(db, { run: { kind: 'DEAD', kills: 1 } });
    expect(r.status).toBe(200); expect(r.body).toMatchObject({ accepted: false, reason: 'not-clear' }); expect(db.runs.size).toBe(0);
  });
  it('a lower score does not replace the best, a tie keeps the earlier, a higher one does', async () => {
    const db = fakeDb(); await submit(db, { run: { kills: 5, hp: 90 } });
    const best = db.runs.get('u1:' + DAY).score;
    const lower = await submit(db, { run: { kills: 2, hp: 50 } }, 'u1', NOW + 90_000, NOW + 60_000); expect(lower.body.best).toBe(false); expect(db.runs.get('u1:' + DAY).score).toBe(best);
    const tie = await submit(db, { run: { kills: 5, hp: 90 } }, 'u1', NOW + 150_000, NOW + 120_000); expect(tie.body.best).toBe(false);
    const higher = await submit(db, { run: { kills: 7, hp: 100 } }, 'u1', NOW + 210_000, NOW + 180_000); expect(higher.body.best).toBe(true); expect(db.runs.get('u1:' + DAY).score).toBeGreaterThan(best);
  });
  it('a token cannot be reused after it produced a saved run', async () => {
    const db = fakeDb(); expect((await submit(db)).status).toBe(200);
    const again = await submit(db, { run: { kills: 7, hp: 100 } }); expect(again.status).toBe(400); expect(again.body.reason).toBe('token-used');
  });
  it('never throws on junk bodies', async () => {
    const db = fakeDb(); for (const b of [undefined, null, 5, {}, { run: 3 }]) expect([400, 401]).toContain((await handleSubmitRun({ user: 'u1', body: b, now: NOW }, deps(db))).status);
  });
});
