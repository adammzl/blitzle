// Universe data (pure: no DOM, no three.js, so the future server can import it).
// A universe = look (map family) + variant + planet + hostiles + twist + weapon + music, one per calendar day.
export const LOOK_KEYS = ['bunker', 'ruins', 'city', 'forest'];
export const CALENDAR_LENGTH = 90;
// Day 1 starts when the game launches: set this to that UTC date (YYYYMMDD) at launch. While null, previews count from PREVIEW_START.
export const CALENDAR_START = null;
export const PREVIEW_START = 20261203;

// variant overrides are merged over a look's base params (see Task 3); `base` changes nothing
export const VARIANTS = Object.fromEntries(LOOK_KEYS.map((l) => [l, { base: { label: 'Base', overrides: {} } }]));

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
