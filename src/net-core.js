// Pure logic for the net adapter: handles, ranks, streaks, profile stats, leaderboard rows. No DOM, no storage.
const BLOCK = ['fuck', 'shit', 'cunt', 'nazi', 'nigg', 'rape', 'bitch', 'whore'];
const pad = (n, w) => String(n).padStart(w, '0');

export function validateHandle(s) {
  if (typeof s !== 'string') return { ok: false, error: 'Enter a name' };
  const v = s.trim().replace(/\s+/g, ' ');
  if (v.length < 3) return { ok: false, error: 'At least 3 characters' };
  if (v.length > 16) return { ok: false, error: 'At most 16 characters' };
  if (!/^[A-Za-z0-9 _-]+$/.test(v)) return { ok: false, error: 'Letters, numbers, space, _ and - only' };
  const flat = v.toLowerCase().replace(/[^a-z]/g, '');
  if (BLOCK.some((w) => flat.includes(w))) return { ok: false, error: 'Pick another name' };
  return { ok: true, value: v };
}

export const defaultHandle = (rand = Math.random) => 'RUNNER-' + pad(Math.min(9999, Math.floor(rand() * 10000)), 4);

// others = best entry per other player; score = yours. Rank = 1 + strictly higher; of includes you.
export function rankOf(others, score) {
  const list = Array.isArray(others) ? others : [];
  return { rank: 1 + list.filter((r) => r.score > score).length, of: list.length + 1 };
}

const toDate = (seed) => new Date(Date.UTC(Math.floor(seed / 10000), Math.floor((seed % 10000) / 100) - 1, seed % 100));
const toSeed = (d) => d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
export function prevDay(seed) { const d = toDate(seed); d.setUTCDate(d.getUTCDate() - 1); return toSeed(d); }

export function streakOf(days, today) {
  const set = new Set(days || []);
  let d = set.has(today) ? today : set.has(prevDay(today)) ? prevDay(today) : 0, n = 0;
  while (d && set.has(d)) { n++; d = prevDay(d); }
  return n;
}

export function profileStats(history, today) {
  const h = Array.isArray(history) ? history : [];
  const clears = h.filter((r) => r.kind === 'CLEAR'), best = clears.reduce((b, r) => (r.score > b.score ? r : b), { score: 0, day: 0 });
  return { runs: h.length, clears: clears.length, bestScore: best.score, bestDay: best.day, streak: streakOf(h.map((r) => r.day), today) };
}

// deterministic fake players for the dev-only SAMPLE rows
export function sampleRivals(day, n = 8) {
  let a = (Number(day) || 1) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const A = ['NOVA', 'ECHO', 'RIVET', 'KITE', 'ORBIT', 'MANTIS', 'COBALT', 'PIXEL', 'EMBER', 'DRIFT', 'SABLE', 'QUILL'], B = ['FOX', 'ONE', 'RUN', 'JET', 'AXE', 'MOTH', 'VEX', 'ZERO'];
  const out = [];
  for (let i = 0; i < n; i++) out.push({ handle: A[Math.floor(rnd() * A.length)] + '-' + B[Math.floor(rnd() * B.length)] + Math.floor(rnd() * 90 + 10), score: Math.round(2000 + rnd() * 7000), t: Math.round((30 + rnd() * 40) * 10) / 10, sample: true });
  return out;
}

// entries = other players' bests; you = your best or null. Returns ranked rows (capped) and your own row.
export function buildRows(entries, you, { dev = false, day = 0, limit = 10 } = {}) {
  const all = (Array.isArray(entries) ? entries : []).map((e) => ({ handle: e.handle, score: e.score, t: e.t, you: false, sample: !!e.sample }));
  if (dev) all.push(...sampleRivals(day).map((e) => ({ ...e, you: false })));
  if (you) all.push({ handle: you.handle, score: you.score, t: you.t, you: true, sample: false });
  all.sort((x, y) => y.score - x.score || x.t - y.t);
  const ranked = all.map((r) => ({ ...r, rank: 1 + all.filter((o) => o.score > r.score).length }));
  return { rows: ranked.slice(0, limit), you: ranked.find((r) => r.you) || null };
}

// A run only ranks on today's real zone with no developer overrides (so past maps and tweaked runs never reach a board).
export function isUnranked({ dev, seed, today, overrides = [], search = '' }) {
  if (dev || seed !== today || overrides.some(Boolean)) return true;
  const q = new URLSearchParams(search);
  return ['dev', 'seed', 'theme', 'twist', 'weapon', 'variant', 'day'].some((k) => q.has(k));
}

export function buildRunPayload(r, ctx) {
  return { day: ctx.day, score: r.score, t: r.t, kills: r.kills, total: r.total, hp: r.hp, headshots: r.headshots, kind: r.kind, universe: ctx.universe, twist: ctx.twist, weapon: ctx.weapon, look: ctx.look, unranked: !!ctx.unranked, ammo: r.ammo, shots: ctx.shots, hits: ctx.hits, ghost: ctx.ghost };
}

// Menu Ghost button: Off -> My best -> Today's #1 (only with a shared backend) -> Off
export function nextGhostSource(cur, { shared = false } = {}) {
  const order = shared ? ['off', 'mine', 'top1'] : ['off', 'mine'], i = order.indexOf(cur);
  return i < 0 ? 'mine' : order[(i + 1) % order.length];
}
