// Daily twist + weapon of the day. Both come from the date seed, so every player gets the same rules
// (needed for fair leaderboards). Each twist carries its own score weights so scores stay comparable.
import { mulberry32 } from './level.js';

const W = (time, hp, acc, ammo) => ({ time, hp, acc, ammo });

export const TWISTS = {
  ammo:     { label: 'AMMO CRUNCH',     blurb: 'Half the ammo. Make every bullet count.', ammoMul: 0.5, weights: W(0.35, 0.25, 0.25, 0.15) },
  headshot: { label: 'HEADSHOTS ONLY',  blurb: 'Body shots do nothing. Aim for the head.', bodyDmg: 0, weights: W(0.35, 0.20, 0.35, 0.10) },
  swarm:    { label: 'SWARM',           blurb: 'Rushers everywhere. Keep moving.', level: { mix: { rusher: 0.7, grunt: 0.3, sniper: 0 }, extraChance: 0.6, skipChance: 0.15 }, weights: W(0.35, 0.30, 0.20, 0.15) },
  sniper:   { label: 'SNIPER ALLEY',    blurb: 'Few enemies, mostly snipers. Watch for lasers.', level: { mix: { sniper: 0.55, grunt: 0.3, rusher: 0.15 }, extraChance: 0.2, skipChance: 0.35, minEnemies: 5 }, weights: W(0.40, 0.25, 0.20, 0.15) },
  blackout: { label: 'BLACKOUT',        blurb: 'Thick fog and darkness. Follow the glow.', fogMul: 2.4, exposureMul: 0.8, dim: 0.55, weights: W(0.40, 0.25, 0.20, 0.15) },
  sprint:   { label: 'SPRINT',          blurb: '45 seconds. Fewer enemies. Go.', timeLimit: 45, level: { extraChance: 0.15, skipChance: 0.35, minEnemies: 4 }, weights: W(0.50, 0.20, 0.15, 0.15) },
};
export const TWIST_KEYS = Object.keys(TWISTS);

// Each weapon has its own handling AND its own Time Steal perk, so the gun changes how you route the level.
export const WEAPONS = {
  carbine: { label: 'CARBINE', role: 'Marksman', dmg: 34, rate: 0.16, ammo: 40, auto: true, pellets: 1, spread: 0.018, bloom: 0, adsSpread: 0,
             ads: { fov: 46, moveMul: 0.55, sens: 0.5 }, sfx: 'carbine', perk: 'LONG SHOT: kills from 14 m+ steal +2 s. Right-click to aim.' },
  pistol:  { label: 'PISTOL',  role: 'Precision', dmg: 50, rate: 0.24, ammo: 36, auto: false, pellets: 1, spread: 0, bloom: 0.022, bloomMax: 0.06, bloomDecay: 0.08,
             sfx: 'pistol', headTime: 2, perk: 'PRECISION: headshots steal +2 s extra. Semi-auto: spam clicks and you lose accuracy.' },
  smg:     { label: 'SMG',     role: 'Run & gun', dmg: 20, rate: 0.075, ammo: 70, auto: true, pellets: 1, spread: 0.01, bloom: 0.008, bloomMax: 0.07, bloomDecay: 0.05,
             moveMul: 1.12, chainWindow: 6, sfx: 'smg', perk: 'RUN & GUN: +12% speed, kill chains last 6 s. Spray blooms wide.' },
  shotgun: { label: 'SHOTGUN', role: 'Breacher', dmg: 24, rate: 0.8, ammo: 14, auto: false, pellets: 7, spread: 0.055, bloom: 0, falloff: true, knockback: 1.1, stagger: 0.45,
             sfx: 'shotgun', multiTime: 2, perk: 'BREACHER: blasts stagger enemies; each extra kill in one blast steals +2 s.' },
};
export const WEAPON_KEYS = Object.keys(WEAPONS);

export const twistForSeed = (seed) => TWIST_KEYS[Math.floor(mulberry32(seed * 17 + 3)() * TWIST_KEYS.length)];
export const weaponForSeed = (seed) => WEAPON_KEYS[Math.floor(mulberry32(seed * 23 + 11)() * WEAPON_KEYS.length)];
