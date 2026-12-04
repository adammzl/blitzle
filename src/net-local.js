// Local net backend: your own runs only, kept in localStorage (in-memory fallback when storage is blocked or full).
// Implements the adapter contract in net.js; Part D adds a Supabase backend with the same methods.
import { validateHandle, defaultHandle, rankOf, profileStats, buildRows } from './net-core.js';
import { ghostKeyFor } from './calendar.js';

const KEY = 'dfps:net:v1', MAX_DAYS = 120;
const isDay = (d) => Number.isInteger(d) && d >= 19000101 && d <= 29991231;
const num = (v) => Number.isFinite(v) && v >= 0;
const utcToday = () => { const d = new Date(); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };

function sane(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  if (typeof b.handle !== 'string' || !validateHandle(b.handle).ok) return null;
  if (!b.days || typeof b.days !== 'object' || Array.isArray(b.days)) return null;
  const days = {};
  for (const [k, r] of Object.entries(b.days)) if (isDay(Number(k)) && r && num(r.score) && num(r.t)) days[k] = r;
  return { v: 1, handle: b.handle, days };
}

export function createLocalNet(storage, { today = utcToday } = {}) {
  let st = storage; if (st === undefined) { try { st = typeof localStorage !== 'undefined' ? localStorage : null; } catch { st = null; } }
  let mem = null;
  const fresh = () => ({ v: 1, handle: defaultHandle(), days: {} });
  const read = () => {
    let raw = null; try { raw = st ? st.getItem(KEY) : null; } catch { return mem || (mem = fresh()); }
    if (raw) { try { const b = sane(JSON.parse(raw)); if (b) return (mem = b); } catch { /* corrupt: reset below */ } }
    return mem || (mem = fresh());
  };
  const write = (b) => {
    const keys = Object.keys(b.days).map(Number).sort((a, c) => c - a);
    for (const k of keys.slice(MAX_DAYS)) delete b.days[k];
    mem = b; try { if (st) st.setItem(KEY, JSON.stringify(b)); } catch { /* blocked or full: stay in memory */ }
  };
  const row = (day, r) => ({ day, score: r.score, t: r.t, kind: r.kind, universe: r.universe });

  return {
    name: 'local',
    async submitRun(run) {
      if (!run || typeof run !== 'object') return { accepted: false, reason: 'invalid' };
      if (run.unranked) return { accepted: false, reason: 'unranked' };
      if (!isDay(run.day) || !num(run.score) || !num(run.t)) return { accepted: false, reason: 'invalid' };
      const b = read(), cur = b.days[run.day], clear = run.kind === 'CLEAR';
      const rec = { score: Math.round(run.score), t: run.t, kills: run.kills, total: run.total, hp: run.hp, headshots: run.headshots, kind: clear ? 'CLEAR' : 'DEAD', universe: run.universe, twist: run.twist, weapon: run.weapon, look: run.look };
      if (!clear) { if (!cur) { b.days[run.day] = rec; write(b); } return { accepted: false, reason: 'not-clear' }; }
      const better = !cur || cur.kind !== 'CLEAR' || rec.score > cur.score;
      if (better) { b.days[run.day] = rec; write(b); }
      const best = better ? rec : cur;
      return { accepted: true, ...rankOf([], best.score), best: better };
    },
    async getLeaderboard(day, limit = 10, { dev = false } = {}) {
      const b = read(), r = b.days[day];
      return buildRows([], r && r.kind === 'CLEAR' ? { handle: b.handle, score: r.score, t: r.t } : null, { dev, day, limit });
    },
    async getProfile() {
      const b = read(), history = Object.entries(b.days).map(([d, r]) => row(Number(d), r)).sort((a, c) => c.day - a.day);
      return { handle: b.handle, stats: profileStats(history, today()), history };
    },
    // your own saved ghost for the day (written by the game's ghost recorder); locally "top1" is also you
    async getGhost(day, which = 'mine') {
      if (which !== 'mine' && which !== 'top1') return null;
      try {
        const b = read(), r = b.days[day]; if (!r || r.kind !== 'CLEAR' || !st) return null;
        const raw = st.getItem('dfps:ghost:v1:' + ghostKeyFor(day, r.twist, r.weapon, r.look)); if (!raw) return null;
        const data = JSON.parse(raw); return data && Array.isArray(data.s) ? { data, handle: b.handle, score: r.score } : null;
      } catch { return null; }
    },
    async setHandle(name) {
      const v = validateHandle(name); if (!v.ok) return v;
      const b = read(); b.handle = v.value; write(b); return { ok: true, value: v.value };
    },
  };
}
