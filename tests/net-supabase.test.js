import { describe, it, expect, beforeEach } from 'vitest';
import { createSupabaseNet, parseAuthHash } from '../src/net-supabase.js';
import { createLocalNet } from '../src/net-local.js';
import { getNet, setNet } from '../src/net.js';
import { createMock, ANON } from './mock-supabase.js';
import { levelFacts } from '../src/level-facts.js';
import { scoreParts, finalScore } from '../src/scoring.js';
import { signToken } from '../src/run-token.js';

const DAY = 20261204, facts = levelFacts(DAY);
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };

// a server-valid run + ghost for the day (walks start -> exit in 20 s)
function goodRun(over = {}) {
  const T = 20, s = [];
  for (let i = 0; i <= T * 20; i++) { const t = i / 20, k = Math.min(1, t / T); s.push(Math.round(t * 100), Math.round((facts.start.x + (facts.exit.x - facts.start.x) * k) * 100), Math.round((facts.start.z + (facts.exit.z - facts.start.z) * k) * 100), 0); }
  const run = { kind: 'CLEAR', t: T, hp: 90, shots: 6, hits: 5, ammo: 10, kills: 4, total: facts.enemies, headshots: 1, day: DAY, universe: facts.universe, twist: facts.twist, weapon: facts.weapon, look: facts.look, ...over };
  run.score = over.score ?? finalScore(scoreParts({ ...run, ammoMax: facts.ammoMax, weights: facts.weights, timeLimit: facts.timeLimit }), run.kind);
  return { ...run, ghost: { s, shots: [100, 200, 300, 400, 500, 600], kills: [150, 250, 450, 550] } };
}

function setup({ signedIn = true } = {}) {
  const mock = createMock(), store = mem(), local = createLocalNet(mem(), { today: () => DAY });
  const net = createSupabaseNet({ url: 'https://x.test', anonKey: ANON, fetch: mock.fetch, storage: store, local, now: () => mock.now });
  if (signedIn) net.adoptHash('#access_token=' + mock.user('u1', 'Ada Run') + '&expires_in=3600');
  return { mock, net, local, store };
}
const play = async (ctx, run, wait = 30_000) => { await ctx.net.beginRun(DAY); ctx.mock.now += wait; return ctx.net.submitRun(run); };

describe('auth helpers', () => {
  it('parses a magic-link redirect hash and ignores junk', () => {
    const s = parseAuthHash('#access_token=abc&refresh_token=r&expires_in=60'); expect(s.access_token).toBe('abc'); expect(s.expires_at).toBeGreaterThan(Date.now());
    for (const j of ['', '#', '#foo=bar', null, undefined, 5]) expect(parseAuthHash(j)).toBeNull();
  });
  it('sign-in link points at the project and carries the redirect', () => {
    const { net } = setup({ signedIn: false }); expect(net.signInWithGoogle('https://game.test/')).toBe('https://x.test/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent('https://game.test/'));
  });
  it('an expired session counts as signed out', () => {
    const { net, mock } = setup(); expect(net.isSignedIn()).toBe(true); mock.now += 4000 * 1000; expect(net.isSignedIn()).toBe(false);
  });
});

describe('signed-in run through the real handlers', () => {
  it('beginRun gets a token, submitRun is accepted and ranked #1 of 1, and shows on the board with your name', async () => {
    const ctx = setup(), r = await play(ctx, goodRun());
    expect(r).toMatchObject({ accepted: true, best: true, rank: 1, of: 1 });
    const lb = await ctx.net.getLeaderboard(DAY); expect(lb.rows).toHaveLength(1); expect(lb.rows[0]).toMatchObject({ handle: 'Ada Run', you: true, rank: 1 }); expect(lb.you.rank).toBe(1);
  });
  it('a lower later run is accepted but not a new best; a higher one is', async () => {
    const ctx = setup(); await play(ctx, goodRun({ kills: 5, hp: 90 }));
    expect((await play(ctx, goodRun({ kills: 2, hp: 50 }))).best).toBe(false);
    expect((await play(ctx, goodRun({ kills: 7, hp: 100 }))).best).toBe(true);
  });
  it('a tampered score is rejected by the server and not on the board', async () => {
    const ctx = setup(), r = await play(ctx, goodRun({ score: 999999 }));
    expect(r).toMatchObject({ accepted: false, reason: 'score', rejected: true }); expect((await ctx.net.getLeaderboard(DAY)).rows).toHaveLength(0);
  });
  it('a run submitted without beginRun falls back to local and says offline', async () => {
    const ctx = setup(); ctx.mock.now += 30_000; const r = await ctx.net.submitRun(goodRun());
    expect(r.offline).toBe(true); expect(ctx.mock.calls.some((c) => c.includes('submit-run'))).toBe(false);
  });
  it('deaths, dev runs and guests never call submit-run', async () => {
    const ctx = setup(); await ctx.net.beginRun(DAY);
    await ctx.net.submitRun(goodRun({ kind: 'DEAD', kills: 1 })); await ctx.net.submitRun({ ...goodRun(), unranked: true });
    expect(ctx.mock.calls.filter((c) => c.includes('submit-run'))).toHaveLength(0);
    const g = setup({ signedIn: false }); expect(await g.net.beginRun(DAY)).toBe(false); expect((await g.net.submitRun(goodRun())).accepted).toBe(true); // local result
    expect(g.mock.calls.filter((c) => c.includes('start-run') || c.includes('submit-run'))).toHaveLength(0);
  });
});

describe('failure handling', () => {
  it('server down: submitRun, leaderboard and ghost never throw and fall back to local', async () => {
    const ctx = setup(); await ctx.net.beginRun(DAY); ctx.mock.down = true; ctx.mock.now += 30_000;
    const r = await ctx.net.submitRun(goodRun()); expect(r.offline).toBe(true); expect(r.accepted).toBe(true);
    expect((await ctx.net.getLeaderboard(DAY)).rows).toHaveLength(1); // the local copy
    expect(await ctx.net.getGhost(DAY, 'top1')).toBeNull();
  });
  it('a 401 from submit-run signs you out and flags needsSignIn', async () => {
    const ctx = setup(); await ctx.net.beginRun(DAY); ctx.mock.status['/functions/v1/submit-run'] = 401; ctx.mock.now += 30_000;
    const r = await ctx.net.submitRun(goodRun()); expect(r.needsSignIn).toBe(true); expect(ctx.net.isSignedIn()).toBe(false);
  });
  it('a replayed token is refused by the server', async () => {
    const ctx = setup(); await ctx.net.beginRun(DAY); ctx.mock.now += 30_000; await ctx.net.submitRun(goodRun());
    const token = await signToken({ user: 'u1', day: DAY, startedAt: ctx.mock.now - 30_000 }, 'mock-run-secret');
    const r = await ctx.mock.fetch('https://x.test/functions/v1/submit-run', { method: 'POST', headers: { Authorization: 'Bearer tok-u1' }, body: JSON.stringify({ token, run: (({ ghost, ...x }) => x)(goodRun({ kills: 7, hp: 100 })), ghost: goodRun().ghost }) });
    expect((await r.json()).reason).toBe('token-used');
  });
});

describe('handles and ghosts', () => {
  it('setHandle validates locally, saves on the server and reports a taken name', async () => {
    const ctx = setup(); ctx.mock.handles.set('u2', 'Taken Name');
    expect((await ctx.net.setHandle('x')).ok).toBe(false);
    expect(await ctx.net.setHandle('Grace H')).toEqual({ ok: true, value: 'Grace H' }); expect(ctx.mock.handles.get('u1')).toBe('Grace H');
    expect(await ctx.net.setHandle('Taken Name')).toEqual({ ok: false, error: 'That name is taken' });
    expect((await ctx.net.getProfile()).handle).toBe('Grace H');
  });
  it('getGhost top1 / rank:n return the owner, handle and ghost data; unknown ranks and junk return null', async () => {
    const ctx = setup(); await play(ctx, goodRun({ kills: 7, hp: 100 }));
    const g = await ctx.net.getGhost(DAY, 'top1'); expect(g.handle).toBe('Ada Run'); expect(g.data.s.length).toBeGreaterThan(100); expect(g.score).toBeGreaterThan(0);
    expect(await ctx.net.getGhost(DAY, 'rank:2')).toBeNull(); expect(await ctx.net.getGhost(DAY, 'rank:abc')).toBeNull(); expect(await ctx.net.getGhost(DAY, 'rank:999')).toBeNull();
  });
});

describe('adapter selection', () => {
  beforeEach(() => { setNet(null); delete globalThis.window; });
  it('empty config selects the local backend with no network', () => { expect(getNet().name).toBe('local'); setNet(null); globalThis.window = { DFPS_CONFIG: {} }; expect(getNet().name).toBe('local'); delete globalThis.window; });
  it('a filled config selects supabase', () => { globalThis.window = { DFPS_CONFIG: { url: 'https://x.test', anonKey: 'k' } }; expect(getNet().name).toBe('supabase'); setNet(null); delete globalThis.window; });
});
