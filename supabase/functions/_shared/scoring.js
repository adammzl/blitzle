// Score formula shared by the game and the edge functions. Pure: no DOM, no three.js.
// Behaviour is identical to the original inline formulas (tests/scoring.test.js pins it).
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export function scoreParts({ t, hp, shots, hits, ammo, ammoMax, kills, total, weights, timeLimit }) {
  t = fin(t); hp = fin(hp); shots = Math.max(0, fin(shots)); hits = fin(hits); ammo = fin(ammo); kills = fin(kills); total = fin(total);
  const t0 = timeLimit * 0.2;
  const timeP = clamp(100 - (t - t0) * (100 / (timeLimit - t0)), 0, 100), hpP = clamp(hp, 0, 100);
  const acc = shots ? hits / shots : 0, ammoP = ammoMax > 0 ? clamp((ammo / ammoMax) * 100, 0, 100) : 0;
  return {
    timeP, hpP, acc, ammoP,
    base: timeP * weights.time + hpP * weights.hp + acc * 100 * weights.acc + ammoP * weights.ammo,
    mult: total > 0 ? 0.4 + 0.6 * (kills / total) : 1, total,
  };
}

export const finalScore = (parts, kind) => Math.round(parts.base * parts.mult * (kind === 'CLEAR' ? 1 : 0.3) * 100);
