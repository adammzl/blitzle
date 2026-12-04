import { describe, it, expect } from 'vitest';
import { scoreParts, finalScore } from '../src/scoring.js';
import { TWISTS } from '../src/twists.js';

// the OLD inline formulas from main.js scoreOf/endRun, kept here as the parity reference
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function oldScore(S, GUN, TWIST, TIME_LIMIT, totalEnemies, kind) {
  const t0 = TIME_LIMIT * 0.2, timeP = clamp(100 - (S.t - t0) * (100 / (TIME_LIMIT - t0)), 0, 100), hpP = clamp(S.hp, 0, 100);
  const acc = S.shots ? S.hits / S.shots : 0, ammoP = clamp((S.ammo / GUN.ammo) * 100, 0, 100), total = totalEnemies;
  const r = { timeP, hpP, acc, ammoP, base: timeP * TWIST.weights.time + hpP * TWIST.weights.hp + acc * 100 * TWIST.weights.acc + ammoP * TWIST.weights.ammo, mult: total > 0 ? 0.4 + 0.6 * (S.kills / total) : 1, total };
  return { r, final: Math.round(r.base * r.mult * (kind === 'CLEAR' ? 1 : 0.3) * 100) };
}

describe('shared scoring matches the old inline formula', () => {
  it('over a grid of runs, every twist and both kinds', () => {
    let n = 0;
    for (const tw of Object.values(TWISTS)) for (const t of [0, 5, 15, 30, 44.9, 60, 75, 105]) for (const hp of [-5, 0, 37, 100, 130]) for (const [shots, hits] of [[0, 0], [10, 4], [40, 40]]) for (const ammo of [0, 13, 40, 99]) for (const [kills, total] of [[0, 0], [0, 12], [7, 12], [12, 12]]) for (const kind of ['CLEAR', 'DEAD']) {
      const TL = tw.timeLimit || 75, GUN = { ammo: 40 }, S = { t, hp, shots, hits, ammo, kills };
      const o = oldScore(S, GUN, tw, TL, total, kind);
      const p = scoreParts({ t, hp, shots, hits, ammo, ammoMax: 40, kills, total, weights: tw.weights, timeLimit: TL });
      for (const k of ['timeP', 'hpP', 'acc', 'ammoP', 'base', 'mult', 'total']) expect(p[k]).toBe(o.r[k]);
      expect(finalScore(p, kind)).toBe(o.final); n++;
    }
    expect(n).toBeGreaterThan(5000);
  });
  it('survives junk inputs without NaN', () => {
    const p = scoreParts({ t: NaN, hp: undefined, shots: -1, hits: 5, ammo: NaN, ammoMax: 0, kills: 3, total: 0, weights: TWISTS.ammo.weights, timeLimit: 75 });
    for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
    expect(Number.isFinite(finalScore(p, 'CLEAR'))).toBe(true);
  });
});
