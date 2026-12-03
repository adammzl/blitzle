// Universe data (pure: no DOM, no three.js, so the future server can import it).
// A universe = look (map family) + variant + planet + hostiles + twist + weapon + music, one per calendar day.
export const LOOK_KEYS = ['bunker', 'ruins', 'city', 'forest'];
export const CALENDAR_LENGTH = 90;
// Day 1 starts when the game launches: set this to that UTC date (YYYYMMDD) at launch. While null, previews count from PREVIEW_START.
export const CALENDAR_START = null;
export const PREVIEW_START = 20261203;

// variant overrides are merged over a look's base params (see Task 3); `base` changes nothing
export const VARIANT_KEYS = ['bg', 'fog', 'exposure', 'ambient', 'hemi', 'moon', 'lampColor', 'lampPower', 'dust', 'sky', 'exitColor', 'wallColor', 'floorColor', 'propDensity'];
export const mergeLook = (base, overrides) => ({ ...base, ...(overrides || {}) });
const V = (label, overrides) => ({ label, overrides });
export const VARIANTS = {
  bunker: {
    base: V('Base', {}),
    redalert: V('Red alert', { lampColor: 0xff4a3a, lampPower: 34, fog: [0x120707, 0.040], ambient: [0x40282c, 1.5], dust: { color: 0xc89080, size: 0.05, opacity: 0.5 } }),
    flooded: V('Flooded', { lampColor: 0x80d8ff, fog: [0x061014, 0.044], bg: 0x04090c, ambient: [0x24404c, 1.7], floorColor: 0x4a6a70, wallColor: 0x7a8a90, propDensity: 0.8 }),
  },
  ruins: {
    base: V('Base', {}),
    dawn: V('Dawn', { bg: 0x2a2030, fog: [0x4a3040, 0.026], sky: ['#2a2848', '#c0708a', '#ffc08a'], moon: [0xffc8b0, 1.1, [-8, 10, 6]], lampColor: 0xffc090, propDensity: 0.8 }),
    ashstorm: V('Ash storm', { fog: [0x4a3a30, 0.046], exposure: 1.25, sky: ['#2a2220', '#6a4a3a', '#a07050'], dust: { color: 0xb09078, size: 0.08, opacity: 0.8 }, wallColor: 0x6a6258 }),
  },
  city: {
    base: V('Base', {}),
    rain: V('Rain', { bg: 0x06100e, fog: [0x0a1a1a, 0.040], ambient: [0x284a48, 1.5], hemi: [0x4a8a88, 0x101818, 0.6], moon: [0x80d8c8, 0.8, [6, 12, -8]], sky: ['#040a0c', '#0c2024', '#1c3c40'], lampColor: 0xa0ffe8, dust: { color: 0x90c8c0, size: 0.05, opacity: 0.55 }, floorColor: 0x1e2c2e }),
    blackout: V('Blackout', { bg: 0x04060c, fog: [0x070a14, 0.038], exposure: 1.7, lampPower: 18, lampColor: 0xff9a60, moon: [0x6a88c0, 0.7, [6, 12, -8]] }),
  },
  forest: {
    base: V('Base', {}),
    ember: V('Ember', { bg: 0x100a04, fog: [0x1a1006, 0.040], ambient: [0x403020, 1.6], hemi: [0x8a6a48, 0x181008, 0.7], moon: [0xffa860, 1.1, [-6, 12, -4]], sky: ['#0a0604', '#2a1a0a', '#5a3418'], dust: { color: 0xffa050, size: 0.12, opacity: 0.9, glow: true }, wallColor: 0x6a5a2a }),
    mist: V('Mist', { bg: 0x0a1416, fog: [0x102022, 0.058], exposure: 1.6, moon: [0xb8e0e8, 1.0, [-6, 12, -4]], dust: { color: 0xc8f0e8, size: 0.14, opacity: 0.5, glow: true }, propDensity: 0.7 }),
  },
};

// The four original worlds, used for dates before the calendar starts and for the dev look override.
export const LEGACY = {
  bunker: { num: 1, world: 'KESSARA-9', planet: { base: '#6b6f66', atmo: '#9fb5a8', cloud: '#c9d3cc', ring: false },
    hostiles: { grunt: ['VAULT GUARD', 'Hired muscle. Holds the corridor and trades shots.'], rusher: ['BREACHER', 'Built to hit hard at arm’s length.'], sniper: ['WATCHER', 'Sees you long before you see it.'] } },
  ruins: { num: 2, world: 'EMBER REACH', planet: { base: '#8a4a38', atmo: '#ff9a62', cloud: '#e8b48a', ring: true },
    hostiles: { grunt: ['ASH TROOPER', 'Scavenger soldier in salvaged plate.'], rusher: ['CINDER HOUND', 'Screams, sprints, swings.'], sniper: ['DUSK MARKSMAN', 'Sets up where the light dies.'] } },
  city: { num: 3, world: 'NEON WARD-7', planet: { base: '#1d2c4f', atmo: '#4aa8ff', cloud: '#7a8fc2', ring: false },
    hostiles: { grunt: ['SYNDICATE ENFORCER', 'Corporate security with a sidearm.'], rusher: ['STREET BRUISER', 'Closes the gap through the crowd.'], sniper: ['ROOFTOP EYE', 'High ground, long patience.'] } },
  forest: { num: 4, world: 'PINE HOLLOW', planet: { base: '#1f4a3c', atmo: '#58e0c0', cloud: '#a8d8c8', ring: true },
    hostiles: { grunt: ['OUTPOST RANGER', 'Patrols the treeline, keeps distance.'], rusher: ['FERAL RAIDER', 'Hunts in a straight, fast line.'], sniper: ['MOON SPOTTER', 'A glint in the pines, then a flash.'] } },
};

// Stub calendar (12 days) so the machinery can run; Task 6 replaces it with the authored 90.
const H = (l) => Object.fromEntries(Object.entries(LEGACY[l].hostiles).map(([r, [name, tagline]]) => [r, { name, tagline, model: 'default', extras: [] }]));
const TWIST_CYCLE = ['ammo', 'headshot', 'swarm', 'sniper', 'blackout', 'sprint'];
const WEAPON_CYCLE = ['carbine', 'pistol', 'smg', 'shotgun'];
export const UNIVERSES = Array.from({ length: 12 }, (_, i) => {
  const look = LOOK_KEYS[i % 4];
  return { world: `${LEGACY[look].world} ${i < 4 ? '' : '/' + (i + 1)}`.trim(), look, variant: 'base', planet: { ...LEGACY[look].planet },
    hostiles: H(look), twist: TWIST_CYCLE[i % 6], weapon: WEAPON_CYCLE[(i * 3 + 1) % 4], music: {} };
});

// Music mood per look (moved from music.js unchanged). A universe may shift the key and set the tempo.
export const LOOK_MOODS = {
  bunker: { bpm: 92,  root: 45, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 4], lead: 'triangle', bright: 900,  drums: 1.0, swing: 0 },
  ruins:  { bpm: 86,  root: 50, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, 6], lead: 'triangle', bright: 1100, drums: 0.8, swing: 0.1 },
  city:   { bpm: 108, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], lead: 'sawtooth', bright: 1700, drums: 1.2, swing: 0 },
  forest: { bpm: 78,  root: 48, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 5, 4], lead: 'sine',     bright: 1300, drums: 0.45, swing: 0.12 },
};
export function moodFor(uni) {
  const base = LOOK_MOODS[uni?.look] || LOOK_MOODS.bunker, m = uni?.music || {};
  const out = { ...base };
  if (Number.isFinite(m.key)) out.root = base.root + m.key;
  if (Number.isFinite(m.bpm)) out.bpm = Math.max(60, Math.min(140, m.bpm));
  return out;
}
