// Briefing copy and stat bars for the three hostile behaviours. Universes re-skin names/taglines (universes.js).
import { ENEMY_TYPES } from './enemy-types.js';

export const HOSTILES = {
  grunt: { role: 'LINE INFANTRY', behaviour: 'Keeps its distance, strafes between shots and fires a pistol after a short wind-up.', counter: 'Shoot during the wind-up. One headshot drops it.' },
  rusher: { role: 'MELEE CHARGER', behaviour: 'Charges the moment it notices you and swings a club at close range. Fast and fragile.', counter: 'Hit it early while it runs straight. Do not back into a corner.' },
  sniper: { role: 'LONG-RANGE', behaviour: 'Holds position and paints you with a red laser before a heavy shot.', counter: 'Break line of sight when the laser lights, then close in.' },
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
export function statBars(type) {
  const T = ENEMY_TYPES[type];
  return { hp: clamp01(T.hp / 100), range: clamp01(T.range / 36), speed: clamp01((T.speed ?? T.strafe ?? 0) / 5.8) };
}
