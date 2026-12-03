import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { generateLevel } from '../src/level.js';
import { zoneKeys, zoneCameraAt, ZONE_DURATION } from '../src/zone-path.js';
import { SPACE_DURATION } from '../src/space-path.js';

// During the layout pass the viewer must be able to read the zone: the green exit beam and the teal start ring
// have to sit inside the area not covered by the cinematic bars (13vh top and bottom) and the captions.
const inSafe = (v) => v.z < 1 && Math.abs(v.x) < 0.92 && v.y > -0.5 && v.y < 0.7;

describe('space intro timing', () => {
  it('whole intro is about 12 seconds', () => {
    const total = SPACE_DURATION + ZONE_DURATION;
    expect(total).toBeGreaterThan(11.5); expect(total).toBeLessThan(12.5);
  });
});

describe('layout pass framing', () => {
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 900);
  for (const theme of [undefined, 'bunker', 'ruins', 'city', 'forest']) {
    it(`start ring and exit beam are both visible for the first 2 s (${theme || 'seed theme'})`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const lvl = generateLevel(20260000 + seed, theme);
        const K = zoneKeys(lvl, 0);
        for (let t = 0.2; t <= 2.2; t += 0.4) {
          const c = zoneCameraAt(K, t); cam.position.set(...c.pos); cam.lookAt(...c.target); cam.fov = c.fov; cam.aspect = 16 / 9; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          const ex = new THREE.Vector3(lvl.exit.x, 0.1, lvl.exit.z).project(cam);
          const st = new THREE.Vector3(lvl.start.x, 0.1, lvl.start.z).project(cam);
          expect(inSafe(ex), `seed ${seed} t ${t} exit ${ex.x.toFixed(2)},${ex.y.toFixed(2)}`).toBe(true);
          expect(inSafe(st), `seed ${seed} t ${t} start ${st.x.toFixed(2)},${st.y.toFixed(2)}`).toBe(true);
        }
      }
    });
  }
});
