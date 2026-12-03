// World-building text: the setting, zone names and the intro script. Pure data + tiny helpers.
export const ZONES = {
  bunker: { name: 'SUBLEVEL 9', place: 'Meridian Missile Silo', line: 'Concrete, rust and one working lamp per room.' },
  ruins:  { name: 'THE ASH DISTRICT', place: 'Old Meridian, dusk', line: 'Burnt-out blocks. The sky never finished going dark.' },
  city:   { name: 'NEON WARD', place: 'Meridian Downtown, night', line: 'Rain-slick streets under a billion lit windows.' },
  frozen: { name: 'WHITE STATION', place: 'Outpost 31, polar day', line: 'Bright snow, a pale sky, and something huge moving in it.' },
  orbital: { name: 'HELIOS RING', place: 'Low orbit, night side', line: 'Cold metal, humming lights, and something drifting through the dark.' },
  desert: { name: 'KHARAZ DUNES', place: 'The Salt Reach, midday', line: 'Sun-bleached sandstone and a heat that watches you back.' },
  forest: { name: 'PINE HOLLOW', place: 'Outpost 14, moonlit', line: 'A moon, a treeline, and something watching from it.' },
};

export const PREMISE = [
  'MERIDIAN. 2091.',
  'The Syndicate learned to sell time.',
  'Every dawn the Clock posts one contract: one zone, one countdown, the same for every runner on Earth.',
  'Its hostiles carry stolen seconds. Take them back.',
];

const DAY0 = Date.UTC(2026, 0, 1);
export function seedToDate(seed) { return new Date(Date.UTC(Math.floor(seed / 10000), Math.floor((seed % 10000) / 100) - 1, seed % 100)); }
export function dateToSeed(d) { return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }
export function shiftSeed(seed, days) { const d = seedToDate(seed); d.setUTCDate(d.getUTCDate() + days); return dateToSeed(d); }
export const contractNo = (seed) => Math.max(1, Math.round((seedToDate(seed).getTime() - DAY0) / 864e5) + 1);
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const prettyDate = (seed) => { const d = seedToDate(seed); return `${String(d.getUTCDate()).padStart(2, '0')} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export function untilNextDrop() { // ms until 00:00 UTC
  const n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime();
}
export function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}H ${String(m).padStart(2, '0')}M`;
}

export const TIPS = [
  'Kills steal time. Headshots steal more.',
  'Chain kills inside the window for bonus seconds.',
  'Gunshots alert everything within 15 metres.',
  'The exit is never locked. Speed is a choice.',
  'Beat your ghost, not the clock.',
  'A headshot is always an instant kill.',
];
