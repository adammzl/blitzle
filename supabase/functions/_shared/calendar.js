// Resolves a date seed (UTC YYYYMMDD) to its universe. Pure integer/UTC maths, deterministic everywhere.
import { UNIVERSES, LEGACY, LOOK_KEYS, CALENDAR_LENGTH, CALENDAR_START, PREVIEW_START } from './universe-data.js';
import { seedToDate, shiftSeed } from './lore.js';
import { themeForSeed } from './level.js';
import { twistForSeed, weaponForSeed } from './twists.js';

const startOf = (start) => (start === undefined ? (CALENDAR_START ?? PREVIEW_START) : (start ?? PREVIEW_START));
const DAY = 864e5;

// 1-based day number of `seed` in the calendar that starts on `start`; < 1 before the start.
export function dayIndexFor(seed, start) {
  return Math.round((seedToDate(seed).getTime() - seedToDate(startOf(start)).getTime()) / DAY) + 1;
}
// the seed (date) of calendar day n
export function seedForDay(n, start) { return shiftSeed(startOf(start), n - 1); }

// Universe for a date before the calendar starts (and for the dev look override): the original look-by-seed behaviour.
export function legacyUniverse(seed, look) {
  const key = LOOK_KEYS.includes(look) ? look : themeForSeed(seed), L = LEGACY[key];
  return { n: L.num, legacy: true, world: L.world, look: key, variant: 'base', planet: { ...L.planet },
    hostiles: Object.fromEntries(Object.entries(L.hostiles).map(([r, [name, tagline]]) => [r, { name, tagline, model: L.models?.[r] || 'default', extras: [] }])),
    twist: twistForSeed(seed), weapon: weaponForSeed(seed), music: {} };
}

export function universeForSeed(seed, opts = {}) {
  const n = dayIndexFor(seed, opts.start);
  if (n < 1) return legacyUniverse(seed, opts.look);
  const rec = UNIVERSES[(((n - 1) % CALENDAR_LENGTH) + CALENDAR_LENGTH) % CALENDAR_LENGTH % UNIVERSES.length];
  if (opts.look && LOOK_KEYS.includes(opts.look) && opts.look !== rec.look) return legacyUniverse(seed, opts.look);
  return { ...rec, n, legacy: false };
}

// Parse the page query into what the game should load. `today` is the UTC date seed. day/variant are dev-only.
export function resolveDay(search, today) {
  const p = new URLSearchParams(search), dev = p.has('dev'), out = { seed: today };
  const s = Number(p.get('seed'));
  if (Number.isInteger(s) && s >= 19000101 && s <= 29991231) out.seed = s;
  if (dev) {
    const d = Number(p.get('day'));
    if (Number.isInteger(d) && d >= 1 && d <= 100000) out.seed = seedForDay(d);
    if (p.get('variant')) out.variant = p.get('variant');
  }
  if (LOOK_KEYS.includes(p.get('theme'))) out.look = p.get('theme');
  return out;
}

// ghost / best-run storage key; format must never change (existing saved runs depend on it)
export const ghostKeyFor = (seed, twist, weapon, look) => [seed, twist, weapon, look].join(':');
