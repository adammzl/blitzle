// Universe records. Part A: one per current theme (Part B turns this into the 90-day calendar).
// planet colours are CSS colours used to paint the procedural planet in the space intro.
const U = {
  bunker: {
    key: 'bunker', num: 1, world: 'KESSARA-9',
    planet: { base: '#6b6f66', atmo: '#9fb5a8', cloud: '#c9d3cc', ring: false },
    hostiles: {
      grunt: { name: 'VAULT GUARD', tagline: 'Hired muscle. Holds the corridor and trades shots.' },
      rusher: { name: 'BREACHER', tagline: 'Built to hit hard at arm’s length.' },
      sniper: { name: 'WATCHER', tagline: 'Sees you long before you see it.' },
    },
  },
  ruins: {
    key: 'ruins', num: 2, world: 'EMBER REACH',
    planet: { base: '#8a4a38', atmo: '#ff9a62', cloud: '#e8b48a', ring: true },
    hostiles: {
      grunt: { name: 'ASH TROOPER', tagline: 'Scavenger soldier in salvaged plate.' },
      rusher: { name: 'CINDER HOUND', tagline: 'Screams, sprints, swings.' },
      sniper: { name: 'DUSK MARKSMAN', tagline: 'Sets up where the light dies.' },
    },
  },
  city: {
    key: 'city', num: 3, world: 'NEON WARD-7',
    planet: { base: '#1d2c4f', atmo: '#4aa8ff', cloud: '#7a8fc2', ring: false },
    hostiles: {
      grunt: { name: 'SYNDICATE ENFORCER', tagline: 'Corporate security with a sidearm.' },
      rusher: { name: 'STREET BRUISER', tagline: 'Closes the gap through the crowd.' },
      sniper: { name: 'ROOFTOP EYE', tagline: 'High ground, long patience.' },
    },
  },
  forest: {
    key: 'forest', num: 4, world: 'PINE HOLLOW',
    planet: { base: '#1f4a3c', atmo: '#58e0c0', cloud: '#a8d8c8', ring: true },
    hostiles: {
      grunt: { name: 'OUTPOST RANGER', tagline: 'Patrols the treeline, keeps distance.' },
      rusher: { name: 'FERAL RAIDER', tagline: 'Hunts in a straight, fast line.' },
      sniper: { name: 'MOON SPOTTER', tagline: 'A glint in the pines, then a flash.' },
    },
  },
};
export function universeFor(theme) { return U[theme] || U.bunker; }
