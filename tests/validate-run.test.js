import { describe, it, expect } from 'vitest';
import { validateGhostShape, validateRun } from '../src/validate-run.js';
import { scoreParts, finalScore } from '../src/scoring.js';
import { TWISTS } from '../src/twists.js';

const level = { enemies: 12, start: { x: 2, z: -2 }, exit: { x: 42, z: -2 } };
// a legitimate synthetic run: walk start -> exit at 7 m/s for ~5.7 s (too fast for min time? use a slower path with t >= 8)
function goodRun(over = {}) {
  const T = 20, hz = 20, s = [];
  for (let i = 0; i <= T * hz; i++) { const t = i / hz, k = Math.min(1, t / T); s.push(Math.round(t * 100), Math.round((level.start.x + (level.exit.x - level.start.x) * k) * 100), Math.round(level.start.z * 100), 0); }
  const ghost = { s, shots: [200, 400, 600, 800, 1000], kills: [300, 700, 900] };
  const tw = TWISTS.ammo, base = { t: T, hp: 80, shots: 5, hits: 4, ammo: 35, ammoMax: 40, kills: 3, total: 12, weights: tw.weights, timeLimit: tw.timeLimit || 75 };
  const run = { ...base, kind: 'CLEAR', headshots: 1, day: 20261204, ...over };
  run.score = over.score ?? finalScore(scoreParts(run), run.kind);
  return { run, ghost, level };
}
const check = (o = {}, g = {}, l = {}) => { const x = goodRun(o); return validateRun({ run: x.run, ghost: { ...x.ghost, ...g }, level: { ...x.level, ...l } }); };

describe('ghost shape', () => {
  it('accepts a normal ghost and rejects broken ones', () => {
    expect(validateGhostShape(goodRun().ghost).ok).toBe(true);
    for (const bad of [null, {}, { s: 'x' }, { s: [1, 2, 3], shots: [], kills: [] }, { s: [0, 0, 0, 0, NaN, 0, 0, 0], shots: [], kills: [] }, { s: [100, 0, 0, 0, 50, 0, 0, 0], shots: [], kills: [] }, { s: [-5, 0, 0, 0], shots: [], kills: [] }, { s: new Array(4 * 20 * 200).fill(0), shots: [], kills: [] }, { s: [0, 0, 0, 0], shots: new Array(500).fill(1), kills: [] }, { s: [0, 0, 0, 1.5], shots: [], kills: [] }]) expect(validateGhostShape(bad).ok, JSON.stringify(bad).slice(0, 40)).toBe(false);
  });
});

describe('run plausibility', () => {
  it('a legitimate run passes', () => { expect(check()).toEqual({ ok: true }); });
  it('rejects each violation with a reason', () => {
    expect(check({ t: 3 }).reason).toBe('time');
    expect(check({ t: 500 }).reason).toBe('time');
    expect(check({ kills: 13 }).reason).toBe('kills');
    expect(check({ total: 9 }).reason).toBe('level-mismatch');
    expect(check({ headshots: 4 }).reason).toBe('headshots');
    expect(check({ shots: 41 }).reason).toBe('shots');
    expect(check({ kills: 3, shots: 0 }).reason).toBe('shots');
    expect(check({ score: 99999 }).reason).toBe('score');
    expect(check({ hp: 80, score: undefined, kills: 3 }).ok).toBe(true);
    expect(check({ t: 12 }).reason).toBe('trace-length');
  });
  it('rejects teleporting, a wrong start and not reaching the exit on a CLEAR', () => {
    const g = goodRun().ghost, tp = { ...g, s: g.s.slice() }; tp.s[4 * 100 + 1] += 3000;
    expect(check({}, { s: tp.s }).reason).toBe('speed');
    const ws = g.s.slice(); for (let i = 1; i < ws.length; i += 4) ws[i] += 900; expect(check({}, { s: ws }).reason).toBe('start');
    expect(check({}, {}, { exit: { x: 90, z: 40 } }).reason).toBe('exit');
    expect(check({ kind: 'DEAD', kills: 3, score: undefined }, {}, { exit: { x: 90, z: 40 } }).ok).toBe(true);
  });
  it('never throws on junk', () => { for (const j of [null, undefined, {}, { run: null }, { run: {}, ghost: {}, level: {} }]) expect(validateRun(j).ok).toBe(false); });
});
