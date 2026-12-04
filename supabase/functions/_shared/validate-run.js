// Plausibility checks for a submitted run + its ghost trace. This stops casual tampering, it is NOT proof the run was played
// (that needs replay verification, Part F). Pure: no DOM, runs in node and Deno.
import { scoreParts, finalScore } from './scoring.js';

const MAX_SAMPLES = 20 * 110, MAX_EVENTS = 200, SPEED = 9, SLACK = 1.6;
const isInt = (v) => Number.isInteger(v);
const bad = (reason) => ({ ok: false, reason });

export function validateGhostShape(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.s) || !Array.isArray(g.shots) || !Array.isArray(g.kills)) return { ok: false, error: 'shape' };
  if (g.s.length === 0 || g.s.length % 4 !== 0 || g.s.length > MAX_SAMPLES * 4) return { ok: false, error: 'length' };
  if (g.shots.length > MAX_EVENTS || g.kills.length > MAX_EVENTS) return { ok: false, error: 'events' };
  if (!g.s.every(isInt) || !g.shots.every(isInt) || !g.kills.every(isInt)) return { ok: false, error: 'numbers' };
  let last = -1;
  for (let i = 0; i < g.s.length; i += 4) { if (g.s[i] < 0 || g.s[i] < last) return { ok: false, error: 'time-order' }; last = g.s[i]; }
  return { ok: true };
}

export function validateRun(input) {
  try {
    const { run, ghost, level } = input || {};
    if (!run || !level || !level.start || !level.exit) return bad('input');
    if (!validateGhostShape(ghost).ok) return bad('ghost');
    const { t, kills, total, headshots, shots, ammoMax, timeLimit } = run;
    if (![t, kills, total, headshots, shots, ammoMax, timeLimit, run.score].every(Number.isFinite)) return bad('input');
    if (total !== level.enemies) return bad('level-mismatch');
    if (t < 8 || t > timeLimit + 32) return bad('time');
    if (kills < 0 || kills > total) return bad('kills');
    if (headshots < 0 || headshots > kills) return bad('headshots');
    if (shots < 0 || shots > ammoMax || (kills > 0 && shots < 1)) return bad('shots');
    const s = ghost.s, n = s.length / 4, dur = s[s.length - 4] / 100;
    if (Math.abs(dur - t) > 1.5) return bad('trace-length');
    for (let i = 1; i < n; i++) {
      const dt = (s[i * 4] - s[(i - 1) * 4]) / 100, d = Math.hypot(s[i * 4 + 1] - s[(i - 1) * 4 + 1], s[i * 4 + 2] - s[(i - 1) * 4 + 2]) / 100;
      if (d > SLACK * SPEED * dt + 0.3) return bad('speed');
    }
    if (Math.hypot(s[1] / 100 - level.start.x, s[2] / 100 - level.start.z) > 3) return bad('start');
    if (run.kind === 'CLEAR' && Math.hypot(s[s.length - 3] / 100 - level.exit.x, s[s.length - 2] / 100 - level.exit.z) > 3) return bad('exit');
    if (Math.abs(finalScore(scoreParts(run), run.kind) - run.score) > 1) return bad('score');
    return { ok: true };
  } catch { return bad('input'); }
}
