// Seeded level generator: pure data, no three.js. Same seed => same level.
// Layout: 3x3 grid of rooms, spanning-tree doorways + 2 extra loops, exit in the farthest room.
// Spike 5 changes vs spike 4: fewer enemies (1-2 per room), no dormant/ambush enemies,
// every enemy must be visible from a doorway of its own room, and a per-seed theme.

export const DOOR_W = 3.4;
export const WALL_T = 0.6;
export const THEMES = ['bunker', 'ruins', 'city', 'forest'];

export function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function generateLevel(seed, forceTheme, opts = {}) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const lv = build(seed, attempt, false, forceTheme, opts);
    if (lv.ok) return Object.assign(lv, { attempt });
  }
  return Object.assign(build(seed, 999, true, forceTheme, opts), { attempt: 999 });
}

// does segment (ax,az)-(bx,bz) cross the box?  (slab test)
function segHitsBox(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, d, lo, hi] of [[ax, dx, b.minx, b.maxx], [az, dz, b.minz, b.maxz]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let u0 = (lo - p) / d, u1 = (hi - p) / d;
    if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
    if (t0 > t1) return false;
  }
  return true;
}

export const themeForSeed = (seed) => THEMES[Math.floor(mulberry32(seed * 31 + 7)() * THEMES.length)];

function build(seed, attempt, bare, forceTheme, opts = {}) {
  const rng = mulberry32(seed + attempt * 7919);
  const theme = forceTheme || themeForSeed(seed);
  const colW = [0, 0, 0].map(() => 12 + Math.floor(rng() * 7));
  const rowD = [0, 0, 0].map(() => 12 + Math.floor(rng() * 7));
  const xOff = [0], zTop = [0];
  for (let i = 0; i < 3; i++) xOff.push(xOff[i] + colW[i]);
  for (let i = 0; i < 3; i++) zTop.push(zTop[i] - rowD[i]);

  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x0 = xOff[c], x1 = xOff[c + 1], z0 = zTop[r], z1 = zTop[r + 1];
      cells.push({
        idx: r * 3 + c, c, r, x0, x1, z0, z1, w: x1 - x0, d: z0 - z1,
        cx: (x0 + x1) / 2, cz: (z0 + z1) / 2,
        ceilH: +(3.6 + rng() * 2.2).toFixed(2),
      });
    }

  const neighbours = (i) => {
    const c = i % 3, r = Math.floor(i / 3), out = [];
    if (c > 0) out.push(i - 1);
    if (c < 2) out.push(i + 1);
    if (r > 0) out.push(i - 3);
    if (r < 2) out.push(i + 3);
    return out;
  };
  const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  // random spanning tree (DFS) + 2 extra doorways for loops
  const open = new Set();
  {
    const seen = new Set([0]), stack = [0];
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const free = neighbours(cur).filter((n) => !seen.has(n));
      if (!free.length) { stack.pop(); continue; }
      const nx = free[Math.floor(rng() * free.length)];
      open.add(key(cur, nx)); seen.add(nx); stack.push(nx);
    }
    const extra = [];
    for (let i = 0; i < 9; i++) for (const n of neighbours(i)) if (i < n && !open.has(key(i, n))) extra.push([i, n]);
    for (let k = 0; k < 2 && extra.length; k++) {
      const [a, b] = extra.splice(Math.floor(rng() * extra.length), 1)[0];
      open.add(key(a, b));
    }
  }
  const connected = (a, b) => open.has(key(a, b));

  // BFS distance from start room
  const dist = Array(9).fill(-1);
  dist[0] = 0;
  for (const q = [0]; q.length; ) {
    const cur = q.shift();
    for (const n of neighbours(cur)) if (connected(cur, n) && dist[n] < 0) { dist[n] = dist[cur] + 1; q.push(n); }
  }
  const exitCell = dist.indexOf(Math.max(...dist));

  const colliders = [], walls = [], lintels = [], props = [], decor = [], doors = [], lamps = [];
  const addBox = (minx, maxx, minz, maxz, kind) => colliders.push({ minx, maxx, minz, maxz, kind });
  const addWall = (x, z, w, d) => { walls.push({ x, z, w, d }); addBox(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 'wall'); };

  const W = xOff[3], Dp = -zTop[3];
  addWall(0, zTop[3] / 2, WALL_T, -zTop[3]);
  addWall(W, zTop[3] / 2, WALL_T, -zTop[3]);
  addWall(W / 2, 0, W, WALL_T);
  addWall(W / 2, zTop[3], W, WALL_T);

  const cellDoors = Array.from({ length: 9 }, () => []);
  for (const cell of cells)
    for (const dir of ['E', 'S']) {
      const nb = dir === 'E' ? (cell.c < 2 ? cells[cell.idx + 1] : null) : (cell.r < 2 ? cells[cell.idx + 3] : null);
      if (!nb) continue;
      const vertical = dir === 'E';
      const a = vertical ? cell.z1 : cell.x0, b = vertical ? cell.z0 : cell.x1;
      const at = vertical ? cell.x1 : cell.z1, len = b - a;
      if (connected(cell.idx, nb.idx)) {
        const mid = (a + b) / 2 + (rng() - 0.5) * Math.max(0, len - DOOR_W - 5);
        const lo = mid - DOOR_W / 2, hi = mid + DOOR_W / 2;
        if (vertical) {
          addWall(at, (a + lo) / 2, WALL_T, lo - a); addWall(at, (hi + b) / 2, WALL_T, b - hi);
          lintels.push({ x: at, z: mid, w: WALL_T, d: DOOR_W });
          doors.push({ x: at, z: mid, vertical, a: cell.idx, b: nb.idx });
        } else {
          addWall((a + lo) / 2, at, lo - a, WALL_T); addWall((hi + b) / 2, at, b - hi, WALL_T);
          lintels.push({ x: mid, z: at, w: DOOR_W, d: WALL_T });
          doors.push({ x: mid, z: at, vertical, a: cell.idx, b: nb.idx });
        }
        const d = doors[doors.length - 1];
        cellDoors[cell.idx].push(d); cellDoors[nb.idx].push(d);
      } else if (vertical) addWall(at, (a + b) / 2, WALL_T, len);
      else addWall((a + b) / 2, at, len, WALL_T);
    }

  const hitsWall = (x, z, pad) => {
    for (const b of colliders) if (x > b.minx - pad && x < b.maxx + pad && z > b.minz - pad && z < b.maxz + pad) return true;
    return false;
  };
  const nearDoor = (cell, x, z, pad) => cellDoors[cell.idx].some((d) => Math.hypot(d.x - x, d.z - z) < 3.1 + pad);
  const fits = (cell, x, z, hw, hd) => {
    if (nearDoor(cell, x, z, Math.max(hw, hd)) || x - hw < cell.x0 + 1.2 || x + hw > cell.x1 - 1.2 || z - hd < cell.z1 + 1.2 || z + hd > cell.z0 - 1.2) return false;
    for (const b of colliders)
      if (b.kind !== 'wall' && x + hw + 1.2 > b.minx && x - hw - 1.2 < b.maxx && z + hd + 1.2 > b.minz && z - hd - 1.2 < b.maxz) return false;
    return true;
  };
  const place = (cell, w, d) => {
    for (let i = 0; i < 30; i++) {
      const x = cell.x0 + 1.5 + w / 2 + rng() * (cell.w - 3 - w);
      const z = cell.z1 + 1.5 + d / 2 + rng() * (cell.d - 3 - d);
      if (fits(cell, x, z, w / 2, d / 2)) return { x, z };
    }
    return null;
  };

  if (!bare)
    for (const cell of cells) {
      if (cell.idx === 0) continue;
      const area = cell.w * cell.d;
      if (area > 150 && rng() < 0.55) { // corner block (building / rock mass)
        const w = 3 + rng() * 2.6, d = 3 + rng() * 2.6;
        const sx = rng() < 0.5 ? -1 : 1, sz = rng() < 0.5 ? -1 : 1;
        const x = sx < 0 ? cell.x0 + WALL_T / 2 + w / 2 : cell.x1 - WALL_T / 2 - w / 2;
        const z = sz < 0 ? cell.z1 + WALL_T / 2 + d / 2 : cell.z0 - WALL_T / 2 - d / 2;
        if (!cellDoors[cell.idx].some((dd) => Math.hypot(dd.x - x, dd.z - z) < 5.4 + Math.max(w, d) / 2)) {
          props.push({ kind: 'block', x, z, w, d, h: 6 });
          addBox(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 'block');
        }
      }
      if (cell.w >= 14 && rng() < 0.4) { // short divider wall
        const len = 4.5 + rng() * 2, top = rng() < 0.5;
        const x = cell.x0 + 4 + rng() * (cell.w - 8);
        const z = top ? cell.z0 - len / 2 - WALL_T / 2 : cell.z1 + len / 2 + WALL_T / 2;
        if (fits(cell, x, z, 0.3, len / 2)) {
          props.push({ kind: 'divider', x, z, w: 0.5, d: len, h: 4.6 });
          addBox(x - 0.25, x + 0.25, z - len / 2, z + len / 2, 'divider');
        }
      }
      const pillars = area > 170 ? Math.floor(rng() * 3) : 0;
      for (let i = 0; i < pillars; i++) {
        const p = place(cell, 1.2, 1.2);
        if (p) { props.push({ kind: 'pillar', x: p.x, z: p.z, w: 1.1, d: 1.1, h: cell.ceilH }); addBox(p.x - 0.55, p.x + 0.55, p.z - 0.55, p.z + 0.55, 'pillar'); }
      }
      const crates = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < crates; i++) {
        const s = 1.6 + rng() * 0.9, p = place(cell, s, s);
        if (p) {
          props.push({ kind: 'crate', x: p.x, z: p.z, w: s, d: s, h: 1.2 + rng() * 1.5, rot: (rng() - 0.5) * 0.4 });
          addBox(p.x - s / 2, p.x + s / 2, p.z - s / 2, p.z + s / 2, 'crate');
        }
      }
      const barrels = Math.floor(rng() * 4);
      for (let i = 0; i < barrels; i++) {
        const p = place(cell, 0.9, 0.9);
        if (p) { props.push({ kind: 'barrel', x: p.x, z: p.z, w: 0.85, d: 0.85, h: 1.1 }); addBox(p.x - 0.43, p.x + 0.43, p.z - 0.43, p.z + 0.43, 'barrel'); }
      }
    }

  // purely visual decoration (no collision): scatter, beams, wall lamps
  for (const cell of cells) {
    const nScatter = 8 + Math.floor(rng() * 8);
    for (let i = 0; i < nScatter; i++) {
      const x = cell.x0 + 1.2 + rng() * (cell.w - 2.4), z = cell.z1 + 1.2 + rng() * (cell.d - 2.4);
      if (!hitsWall(x, z, 0.3) && !nearDoor(cell, x, z, 0)) decor.push({ kind: 'scatter', x, z, s: 0.15 + rng() * 0.3, rot: rng() * 3, pick: rng(), cell: cell.idx });
    }
    const nBeams = 1 + Math.floor(rng() * 3), tall = cell.w < cell.d;
    for (let i = 0; i < nBeams; i++) {
      const f = (i + 1) / (nBeams + 1);
      decor.push({ kind: 'beam', x: tall ? cell.cx : cell.x0 + cell.w * f, z: tall ? cell.z1 + cell.d * f : cell.cz,
        w: tall ? cell.w : 0.26, d: tall ? 0.26 : cell.d, y: cell.ceilH - 0.3, cell: cell.idx });
    }
    for (let tries = 0; tries < 12; tries++) { // one lamp per room on a wall, not in a doorway
      const side = Math.floor(rng() * 4), f = 0.2 + rng() * 0.6;
      let x, z, nx = 0, nz = 0;
      if (side === 0) { x = cell.x0 + 0.35; z = cell.z1 + f * cell.d; nx = 1; }
      else if (side === 1) { x = cell.x1 - 0.35; z = cell.z1 + f * cell.d; nx = -1; }
      else if (side === 2) { x = cell.x0 + f * cell.w; z = cell.z0 - 0.35; nz = -1; }
      else { x = cell.x0 + f * cell.w; z = cell.z1 + 0.35; nz = 1; }
      if (nearDoor(cell, x, z, 0.4)) continue;
      lamps.push({ x, z, nx, nz, y: 2.5, cell: cell.idx });
      break;
    }
  }

  // exit: on a wall of the farthest room that has no doorway
  let exit = null;
  {
    const cell = cells[exitCell], sides = [];
    if (!(cell.c !== 0 && connected(cell.idx, cell.idx - 1))) sides.push('W');
    if (!(cell.c !== 2 && connected(cell.idx, cell.idx + 1))) sides.push('E');
    if (!(cell.r !== 0 && connected(cell.idx, cell.idx - 3))) sides.push('N');
    if (!(cell.r !== 2 && connected(cell.idx, cell.idx + 3))) sides.push('S');
    for (let i = sides.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [sides[i], sides[j]] = [sides[j], sides[i]]; }
    for (const side of sides)
      for (let t = 0; t < 8 && !exit; t++) {
        const f = 0.3 + rng() * 0.4;
        let x, z, rot, fx, fz;
        if (side === 'W') { x = cell.x0 + 0.5; z = cell.z1 + f * cell.d; rot = Math.PI / 2; fx = x + 2; fz = z; }
        else if (side === 'E') { x = cell.x1 - 0.5; z = cell.z1 + f * cell.d; rot = -Math.PI / 2; fx = x - 2; fz = z; }
        else if (side === 'N') { x = cell.x0 + f * cell.w; z = cell.z0 - 0.5; rot = Math.PI; fx = x; fz = z - 2; }
        else { x = cell.x0 + f * cell.w; z = cell.z1 + 0.5; rot = 0; fx = x; fz = z + 2; }
        const blocked = hitsWall(x, z, 1.4) && !colliders.every((b) => b.kind === 'wall' || !(x > b.minx - 1.6 && x < b.maxx + 1.6 && z > b.minz - 1.6 && z < b.maxz + 1.6));
        if (!(blocked || hitsWall(fx, fz, 0.7))) exit = { x, z, rot, cell: cell.idx, fx, fz };
      }
  }
  let ok = !!exit;

  // enemies: 1-2 per room (never the start room), always placed in plain view of a doorway
  const enemies = [];
  if (ok)
    for (const cell of cells) {
      if (cell.idx === 0) continue;
      const depth = dist[cell.idx];
      if (opts.skipChance && cell.idx !== exitCell && rng() < opts.skipChance) continue; // sprint: some rooms stay empty
      const count = clamp(1 + (rng() < (opts.extraChance ?? 0.55) ? 1 : 0) + (cell.idx === exitCell && rng() < 0.5 ? 1 : 0), 1, 2);
      const doorsHere = cellDoors[cell.idx];
      for (let i = 0; i < count; i++) {
        let spot = null;
        for (let tries = 0; tries < 40 && !spot; tries++) {
          const x = cell.x0 + 2 + rng() * (cell.w - 4), z = cell.z1 + 2 + rng() * (cell.d - 4);
          if (hitsWall(x, z, 0.8) || nearDoor(cell, x, z, 0.2)) continue;
          if (enemies.some((e) => Math.hypot(e.x - x, e.z - z) < 4)) continue;
          // visible from at least one doorway (walls and props included as blockers)
          const seen = doorsHere.some((d) => {
            // standing point just inside this room, on the room side of the door
            const sx = d.x + (d.vertical ? (d.x < cell.cx ? 1.2 : -1.2) : 0), sz = d.z + (d.vertical ? 0 : (d.z < cell.cz ? 1.2 : -1.2));
            return !colliders.some((b) => segHitsBox(sx, sz, x, z, b));
          });
          if (seen) spot = { x, z };
        }
        if (!spot) continue;
        const roll = rng();
        const m = opts.mix; // daily twist can bias the enemy mix; otherwise depth decides
        const type = m ? (roll < m.sniper ? 'sniper' : roll < m.sniper + m.rusher ? 'rusher' : 'grunt')
          : depth >= 3 && roll < 0.3 ? 'sniper' : (depth >= 2 && roll < 0.62) || (depth >= 1 && roll < 0.2) ? 'rusher' : 'grunt';
        enemies.push({ cell: cell.idx, x: spot.x, z: spot.z, type, face: rng() * Math.PI * 2 });
      }
    }
  if (enemies.length < (opts.minEnemies ?? 6)) ok = false;

  // fairness: flood-fill 0.5 m grid from start; exit approach, every enemy and every doorway must be reachable
  const start = { x: cells[0].cx, z: cells[0].cz };
  if (ok) {
    const g = 0.5, nx = Math.ceil(W / g), nz = Math.ceil(Dp / g);
    const grid = new Uint8Array(nx * nz);
    const gx = (x) => clamp(Math.floor(x / g), 0, nx - 1), gz = (z) => clamp(Math.floor(-z / g), 0, nz - 1);
    const blocked = (i, j) => hitsWall((i + 0.5) * g, -(j + 0.5) * g, 0.45);
    const sx = gx(start.x), sz = gz(start.z);
    if (blocked(sx, sz)) ok = false;
    else {
      const stack = [[sx, sz]];
      grid[sz * nx + sx] = 1;
      while (stack.length) {
        const [i, j] = stack.pop();
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= nx || b >= nz || grid[b * nx + a] || blocked(a, b)) continue;
          grid[b * nx + a] = 1; stack.push([a, b]);
        }
      }
      const reach = (x, z) => grid[gz(z) * nx + gx(x)] === 1;
      if (!reach(exit.fx, exit.fz)) ok = false;
      for (const e of enemies) if (!reach(e.x, e.z)) { ok = false; break; }
      for (const d of doors) if (!reach(d.x, d.z)) { ok = false; break; }
    }
  }

  return { ok, bare, seed, theme, cols: 3, rows: 3, colW, rowD, xOff, zTop, cells, dist, exitCell,
    walls, lintels, props, decor, doors, lamps, exit, enemies, start, colliders, hitsWall, W, D: Dp };
}
