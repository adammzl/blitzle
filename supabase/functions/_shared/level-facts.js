// What the server needs to know about a day's level without rendering it. Pure: generated from the same seeded code the game uses.
import { universeForSeed } from './calendar.js';
import { generateLevel } from './level.js';
import { TWISTS, WEAPONS } from './twists.js';

export function levelFacts(day) {
  const uni = universeForSeed(day, {}), tw = TWISTS[uni.twist], base = WEAPONS[uni.weapon];
  const level = generateLevel(day, uni.look, tw.level || {});
  return {
    enemies: level.enemies.length, start: { x: level.start.x, z: level.start.z }, exit: { x: level.exit.x, z: level.exit.z },
    weights: tw.weights, timeLimit: tw.timeLimit || 75, ammoMax: Math.max(4, Math.round(base.ammo * (tw.ammoMul || 1))),
    universe: uni.n, twist: uni.twist, weapon: uni.weapon, look: uni.look,
  };
}
