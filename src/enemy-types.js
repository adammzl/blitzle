// Pure enemy stat table (no three.js / DOM), shared by enemies.js, the briefing and tests.
export const ENEMY_TYPES = {
  grunt:  { name: 'grunt',  hp: 100, range: 22, windup: 0.42, cd: 1.0,  dmg: 9,  acc: 0.62, strafe: 2.6, turn: 10, weapon: 'gun',   shot: 'pistol' },
  rusher: { name: 'rusher', hp: 66,  range: 30, windup: 0.38, cd: 0.85, dmg: 14, acc: 0.85, speed: 5.8,  turn: 12, weapon: 'club',  melee: true },
  sniper: { name: 'sniper', hp: 68,  range: 36, windup: 0.95, cd: 2.1,  dmg: 20, acc: 0.9,  turn: 7,  weapon: 'rifle', shot: 'rifle', laser: true },
};
