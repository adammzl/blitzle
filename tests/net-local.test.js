import { describe, it, expect } from 'vitest';
import { createLocalNet } from '../src/net-local.js';
import { getNet, setNet } from '../src/net.js';
import { runContract } from './net-contract.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k), _m: m }; };
const blocked = () => ({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } });
const run = (o = {}) => ({ day: 20261203, score: 1000, t: 40, kills: 10, total: 12, hp: 80, headshots: 3, kind: 'CLEAR', universe: 5, twist: 'sprint', weapon: 'pistol', look: 'frozen', ...o });

runContract('local (memory storage)', () => createLocalNet(mem(), { today: () => 20261203 }));
runContract('local (blocked storage falls back to memory)', () => createLocalNet(blocked(), { today: () => 20261203 }));

describe('local backend specifics', () => {
  it('persists across instances sharing storage', async () => {
    const s = mem(), a = createLocalNet(s, { today: () => 20261203 }); await a.setHandle('Persist'); await a.submitRun(run());
    const b = createLocalNet(s, { today: () => 20261203 }); expect((await b.getProfile()).handle).toBe('Persist'); expect((await b.getLeaderboard(20261203)).rows).toHaveLength(1);
  });
  it('a corrupt stored blob resets cleanly', async () => {
    const s = mem(); s.setItem('dfps:net:v1', '{not json'); const n = createLocalNet(s, { today: () => 20261203 });
    expect((await n.getProfile()).stats.runs).toBe(0); expect((await n.submitRun(run())).accepted).toBe(true);
  });
  it('a blob of the wrong shape resets cleanly', async () => {
    const s = mem(); s.setItem('dfps:net:v1', JSON.stringify({ days: 'nope', handle: 5 })); const n = createLocalNet(s, { today: () => 20261203 });
    expect((await n.getProfile()).stats.runs).toBe(0);
  });
  it('caps stored days at 120, keeping the newest', async () => {
    const n = createLocalNet(mem(), { today: () => 20270601 });
    for (let i = 0; i < 130; i++) await n.submitRun(run({ day: 20260101 + Math.floor(i / 28) * 100 + (i % 28) }));
    const p = await n.getProfile(); expect(p.history.length).toBeLessThanOrEqual(120);
    expect(p.history.some((h) => h.day === 20260101)).toBe(false);
  });
  it('the profile reports a streak from consecutive days', async () => {
    const n = createLocalNet(mem(), { today: () => 20261203 });
    for (const d of [20261201, 20261202, 20261203]) await n.submitRun(run({ day: d }));
    expect((await n.getProfile()).stats.streak).toBe(3);
  });
  it('dev mode adds clearly flagged sample rivals only when asked', async () => {
    const n = createLocalNet(mem(), { today: () => 20261203 }); await n.submitRun(run());
    expect((await n.getLeaderboard(20261203, 10)).rows.some((r) => r.sample)).toBe(false);
    expect((await n.getLeaderboard(20261203, 10, { dev: true })).rows.some((r) => r.sample)).toBe(true);
  });
});

describe('local ghosts', () => {
  const ghostKey = (day, r) => `dfps:ghost:v1:${[day, r.twist, r.weapon, r.look].join(':')}`;
  it('getGhost returns your own saved ghost for the day as mine and as the local top1; other ranks are null', async () => {
    const s = mem(), n = createLocalNet(s, { today: () => 20261203 }), r = run(); await n.setHandle('Ghost Owner'); await n.submitRun(r);
    s.setItem(ghostKey(20261203, r), JSON.stringify({ score: 1000, t: 40, s: [0, 0, 0, 0], shots: [], kills: [] }));
    for (const w of ['mine', 'top1']) { const g = await n.getGhost(20261203, w); expect(g).toMatchObject({ handle: 'Ghost Owner', score: 1000 }); expect(g.data.s).toEqual([0, 0, 0, 0]); }
    expect(await n.getGhost(20261203, 'rank:2')).toBeNull(); expect(await n.getGhost(20261202, 'mine')).toBeNull();
  });
  it('a missing or corrupt ghost entry gives null, never a throw', async () => {
    const s = mem(), n = createLocalNet(s, { today: () => 20261203 }), r = run(); await n.submitRun(r);
    expect(await n.getGhost(20261203, 'mine')).toBeNull(); s.setItem(ghostKey(20261203, r), '{bad'); expect(await n.getGhost(20261203, 'mine')).toBeNull();
  });
});

describe('adapter registry', () => {
  it('getNet returns a working default and setNet swaps it', async () => {
    const n = getNet(); expect(n.name).toBeTruthy(); expect(typeof n.submitRun).toBe('function');
    const fake = { name: 'fake' }; setNet(fake); expect(getNet()).toBe(fake); setNet(null); expect(getNet().name).toBe('local');
  });
});
