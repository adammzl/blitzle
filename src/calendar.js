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
    hostiles: Object.fromEntries(Object.entries(L.hostiles).map(([r, [name, tagline]]) => [r, { name, tagline, model: 'default', extras: [] }])),
    twist: twistForSeed(seed), weapon: weaponForSeed(seed), music: {} };
}

export function universeForSeed(seed, opts = {}) {
  const n = dayIndexFor(seed, opts.start);
  if (n < 1) return legacyUniverse(seed, opts.look);
  const rec = UNIVERSES[(((n - 1) % CALENDAR_LENGTH) + CALENDAR_LENGTH) % CALENDAR_LENGTH % UNIVERSES.length];
  if (opts.look && LOOK_KEYS.includes(opts.look) && opts.look !== rec.look) return legacyUniverse(seed, opts.look);
  return { ...rec, n, legacy: false };
}
