// Creature bodies for the hostile rig (three.js primitives only, no canvas: unit-testable in node).
// A creature exposes the same members enemies.js expects from buildHuman, plus animate(e, dt, ms) that replaces the human limb block.
// Model front is +Z, like the humans. Hit lists: every visible part that should be shootable is in `body` or `head`.
import * as THREE from 'three';
import { outlineMat } from './characters.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, flatShading: true, ...o });
const glow = (color, k = 0.9) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });

const REAR = 0.9; // max rear-up angle (radians) of the front half; keeps the head <= 2.6 m

// The mutated white bear (rusher). Quadruped: four leg pivots, front legs double as forepaws (arm = right, armL = left).
export const BEAR_EXTRAS = ['scarf', 'patch', 'badge', 'antenna'];

// extras (day cosmetics): scarf = tattered station-issue collar, patch = extra armour plates on the flank, badge = ear tag, antenna = radio collar mast
export function buildBear(extras = []) {
  const root = new THREE.Group(), body = [], head = [];
  const fur = std(0xe8eef2), plate = std(0x5e6268), vein = std(0x55687c), bone = std(0xd8d2c0), dark = std(0x2a2e34);
  const eyeM = glow(0x9ad8ff, 1.4), jawGlow = glow(0x9ad8ff, 0.7);
  const put = (geo, mat, x, y, z, parent, list, hull = 0, rot = null, scale = null) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); parent.add(m);
    if (hull) { const o = new THREE.Mesh(geo, outlineMat); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale).multiplyScalar(hull); parent.add(o); }
    if (list) list.push(m); return m;
  };

  // torso pivots at the hips so the front half can rear up
  const torso = new THREE.Group(); torso.position.set(0, 0.82, -0.5); root.add(torso);
  put(new THREE.IcosahedronGeometry(0.5, 1), fur, 0, 0.05, 0.5, torso, body, 1.05, null, [1.08, 0.82, 1.35]);      // barrel
  put(new THREE.IcosahedronGeometry(0.36, 1), fur, 0, 0.2, 0.85, torso, body, 1.05, null, [1.15, 0.9, 0.95]);     // shoulder hump
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.36 - i * 0.03, 0.06, 0.26), plate, (i % 2 ? 1 : -1) * 0.14, 0.4 - (i % 2) * 0.05, 0.3 + i * 0.26, torso, body, 0, [0.1, i * 0.3, (i - 1) * 0.25]); // fur plates
  for (let i = 0; i < 6; i++) put(new THREE.ConeGeometry(0.05, 0.16 + (i % 2) * 0.06, 5), bone, ((i % 2) - 0.5) * 0.12, 0.42 + (i === 2 || i === 3 ? 0.02 : 0), 0.05 + i * 0.2, torso, body); // spine spurs
  put(new THREE.IcosahedronGeometry(0.2, 0), fur, 0, 0.0, -0.18, torso, body, 0, null, [1, 1, 0.9]);               // rump/tail stub

  // head: oversized skull, snout, hinged-looking jaw with teeth, glowing eyes
  const headG = new THREE.Group(); headG.position.set(0, 0.22, 1.5); torso.add(headG);
  put(new THREE.IcosahedronGeometry(0.34, 1), fur, 0, 0, 0, headG, head, 1.06, null, [1.0, 0.92, 1.05]);
  put(new THREE.BoxGeometry(0.28, 0.2, 0.34), fur, 0, -0.07, 0.3, headG, head, 1.06);
  put(new THREE.BoxGeometry(0.3, 0.1, 0.36), vein, 0, -0.2, 0.26, headG, head);                                  // jaw
  for (const s of [-1, 1]) {
    put(new THREE.ConeGeometry(0.03, 0.12, 5), bone, s * 0.1, -0.13, 0.42, headG, head, 0, [Math.PI, 0, 0]);       // lower tusks
    put(new THREE.SphereGeometry(0.045, 8, 6), eyeM, s * 0.13, 0.09, 0.24, headG, head);
    put(new THREE.ConeGeometry(0.055, 0.12, 5), fur, s * 0.17, 0.27, -0.04, headG, head);                          // ears
  }
  put(new THREE.BoxGeometry(0.24, 0.025, 0.2), jawGlow, 0, -0.145, 0.28, headG, head);                           // glowing mouth seam
  put(new THREE.SphereGeometry(0.035, 8, 6), dark, 0, -0.02, 0.5, headG, head);                                  // nose
  const ex = new Set(extras || []), red = std(0xc0442c);
  if (ex.has('scarf')) put(new THREE.TorusGeometry(0.3, 0.06, 6, 14), red, 0, -0.02, -0.18, headG, body, 0, [0, 0, 0], [1, 1, 1.4]);
  if (ex.has('badge')) put(new THREE.BoxGeometry(0.06, 0.08, 0.02), glow(0xff8a30, 0.9), 0.2, 0.2, -0.04, headG, head);
  if (ex.has('patch')) for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.22, 0.05, 0.2), plate, 0.42, 0.1 - i * 0.1, 0.35 + i * 0.18, torso, body, 0, [0, 0.2 * i, 0.5]);
  if (ex.has('antenna')) { put(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), dark, 0.15, 0.62, 0.9, torso, body); put(new THREE.SphereGeometry(0.03, 6, 6), glow(0xff3020, 1.2), 0.15, 0.84, 0.9, torso, body); }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.05, 0.5); headG.add(muzzle);
  const flash = new THREE.Object3D(); flash.visible = false; muzzle.add(flash);

  // legs: [front-left, front-right, back-left, back-right]; fronts hang from the torso so they rise with it
  const mkLeg = (parent, x, y, z, swollen = false) => {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    const k = swollen ? 1.55 : 1.18;
    put(new THREE.CylinderGeometry(0.13 * k, 0.1 * k, 0.72, 7), fur, 0, -0.36, 0, g, body, 1.06);
    put(new THREE.BoxGeometry(0.22 * k, 0.1, 0.32 * k), swollen ? vein : fur, 0, -0.76, 0.05, g, body);
    for (let c = -1; c <= 1; c++) put(new THREE.ConeGeometry(0.02, 0.1, 4), bone, c * 0.06 * k, -0.78, 0.22 * k, g, body, 0, [HALFPI, 0, 0]);
    if (swollen) put(new THREE.IcosahedronGeometry(0.17, 0), vein, 0.12, -0.18, 0.05, g, body);
    return g;
  };
  const HALFPI = Math.PI / 2;
  const fl = mkLeg(torso, -0.34, 0, 1.0, true), fr = mkLeg(torso, 0.34, 0, 1.0);
  const bl = mkLeg(root, -0.32, 0.82, -0.5), br = mkLeg(root, 0.32, 0.82, -0.5);
  const legs = [fl, fr, bl, br];

  // animation (replaces the human limb block in updateEnemy): diagonal gait, rear-up on `raise`, forepaw slam on `swing`
  function animate(e, dt, ms) {
    const a = e.moving ? Math.sin(e.walkPhase) * 0.6 : 0, raise = Math.min(1, Math.max(0, e.raise || 0)), swing = Math.min(1, Math.max(0, e.swing || 0));
    const f = (v) => (Number.isFinite(v) ? v : 0);
    fl.rotation.x = f(a * (1 - raise) - raise * 1.5 + swing * 1.9); fr.rotation.x = f(-a * (1 - raise) - raise * 1.5 + swing * 1.9);
    bl.rotation.x = f(-a); br.rotation.x = f(a);
    torso.rotation.x = f((e.aware && e.moving ? 0.06 : 0) - raise * REAR - f(e.kick) * 0.05);
    headG.rotation.x = f(raise * REAR * 0.8 + (e.aware ? -0.05 : 0));
    headG.rotation.y = f(e.aware ? 0 : Math.sin(ms * 0.0012 + (e.phase || 0)) * 0.3);
    torso.position.y = 0.82 + (e.moving ? Math.abs(Math.sin(e.walkPhase)) * 0.03 : Math.sin(f(e.bob)) * 0.01);
    flash.visible = false;
  }
  return { root, body, head, torso, headG, legs, arm: fr, armL: fl, flash, muzzle, animate };
}

export const SCORPION_EXTRAS = ['scarf', 'patch', 'badge', 'antenna'];

// The mutated sand scorpion (rusher of the desert look): flat armoured carapace, eight legs, two pincers (arm = right and swollen, armL = left),
// a curled stinger tail and an eye-cluster head. Front is +Z. `raise` uncurls the tail and lifts the front, `swing` snaps the pincers and lashes the tail.
export function buildScorpion(extras = []) {
  const root = new THREE.Group(), body = [], head = [];
  const shell = std(0xd8c49a), plate = std(0xf2ead8), dark = std(0x4a3a28), vein = std(0x8a6a3a), bone = std(0xf4eede);
  const eyeM = glow(0xffe060, 1.2), venom = glow(0x7aff4a, 1.3), sting = glow(0x7aff4a, 0.8);
  const put = (geo, mat, x, y, z, parent, list, hull = 0, rot = null, scale = null) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); parent.add(m);
    if (hull) { const o = new THREE.Mesh(geo, outlineMat); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale).multiplyScalar(hull); parent.add(o); }
    if (list) list.push(m); return m;
  };

  const torso = new THREE.Group(); torso.position.set(0, 0.5, -0.3); root.add(torso);   // pivots at the rear so the front can lift
  put(new THREE.IcosahedronGeometry(0.5, 1), shell, 0, 0, 0.3, torso, body, 1.05, null, [1.0, 0.45, 1.15]);                 // carapace
  for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.62 - i * 0.08, 0.07, 0.2), plate, 0, 0.2 - i * 0.015, 0.05 + i * 0.22, torso, body, 0, [0.08, 0, 0]); // back plates
  put(new THREE.IcosahedronGeometry(0.34, 1), shell, 0, -0.02, -0.3, torso, body, 1.05, null, [1.0, 0.55, 1.05]);          // abdomen
  for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.05, 0.2, 5), bone, s * 0.3, 0.2, 0.25, torso, body, 0, [0, 0, -s * 0.5]); // shoulder spikes

  // head with eye cluster and mandibles (the weak point)
  const headG = new THREE.Group(); headG.position.set(0, 0.02, 0.88); torso.add(headG);
  put(new THREE.IcosahedronGeometry(0.3, 1), shell, 0, 0, 0, headG, head, 1.06, null, [1.1, 0.8, 1.0]);
  for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(0.04 + (i % 2) * 0.012, 8, 6), eyeM, ((i % 3) - 1) * 0.1, 0.13 + (i > 2 ? 0.05 : 0), 0.2 - (i > 2 ? 0.05 : 0), headG, head);
  for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.045, 0.22, 5), bone, s * 0.1, -0.1, 0.3, headG, head, 0, [Math.PI / 2 + 0.2, 0, s * 0.3]);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, -0.05, 0.4); headG.add(muzzle);
  const flash = new THREE.Object3D(); flash.visible = false; muzzle.add(flash);

  // pincers: hinge at the front shoulders; the right one is swollen
  const mkPincer = (x, swollen) => {
    const g = new THREE.Group(); g.position.set(x, 0.0, 0.55); torso.add(g);
    const k = swollen ? 1.45 : 1.05;
    put(new THREE.CylinderGeometry(0.06 * k, 0.07 * k, 0.5, 6), shell, 0, 0, 0.25, g, body, 1.06, [Math.PI / 2, 0, 0]);
    put(new THREE.IcosahedronGeometry(0.15 * k, 0), swollen ? vein : shell, 0, 0, 0.55, g, body, 1.06, null, [0.9, 0.7, 1.2]);
    for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.05 * k, 0.28 * k, 5), bone, s * 0.07 * k, 0, 0.66 * (swollen ? 1.05 : 1), g, body, 0, [Math.PI / 2, 0, s * 0.15]);
    return g;
  };
  const armL = mkPincer(-0.36, false), arm = mkPincer(0.36, true);

  // tail: six curled segments ending in a glowing stinger; segment curl is animated
  const tailRoot = new THREE.Group(); tailRoot.position.set(0, 0.05, -0.5); torso.add(tailRoot);
  const segs = []; let parent = tailRoot;
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(); g.position.set(0, i ? 0.27 : 0.12, 0); g.rotation.x = 0.42; parent.add(g); segs.push(g);
    put(new THREE.IcosahedronGeometry(0.15 - i * 0.012, 0), i % 2 ? plate : shell, 0, 0.12, 0, g, body, 1.06, null, [1, 1.3, 1]);
    parent = g;
  }
  put(new THREE.ConeGeometry(0.06, 0.26, 6), sting, 0, 0.38, 0, parent, body, 0);
  put(new THREE.SphereGeometry(0.05, 8, 6), venom, 0, 0.24, 0, parent, body);

  // eight legs in four pairs (left = even index, right = odd), jointed outwards then down
  const legs = [], base = [];
  const ex = new Set(extras || []);
  for (let p = 0; p < 4; p++) for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.3, 0.0, 0.5 - p * 0.3); torso.add(g);
    put(new THREE.CylinderGeometry(0.035, 0.028, 0.45, 5), dark, s * 0.13, -0.1, 0, g, body, 1.1, [0, 0, s * 1.15]);
    put(new THREE.CylinderGeometry(0.028, 0.018, 0.45, 5), dark, s * 0.27, -0.26, 0, g, body, 1.1, [0, 0, -s * 0.2]);
    g.rotation.y = s * (0.15 + p * 0.05) * (p < 2 ? -1 : 1);
    legs.push(g); base.push(g.rotation.y);
  }
  if (ex.has('scarf')) put(new THREE.TorusGeometry(0.26, 0.05, 6, 14), std(0xc0442c), 0, 0, -0.2, headG, body, 0, [0, 0, 0], [1.1, 0.8, 1.2]);
  if (ex.has('badge')) put(new THREE.BoxGeometry(0.07, 0.07, 0.02), glow(0xff8a30, 0.9), 0.22, 0.12, 0.1, headG, head);
  if (ex.has('patch')) for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.2, 0.05, 0.2), plate, 0.38, 0.1 - i * 0.04, 0.0 + i * 0.2, torso, body, 0, [0, 0.2 * i, 0.5]);
  if (ex.has('antenna')) { put(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), dark, -0.2, 0.42, 0.05, torso, body); put(new THREE.SphereGeometry(0.03, 6, 6), glow(0xff3020, 1.2), -0.2, 0.62, 0.05, torso, body); }

  function animate(e, dt, ms) {
    const f = (v) => (Number.isFinite(v) ? v : 0);
    const raise = Math.min(1, Math.max(0, f(e.raise))), swing = Math.min(1, Math.max(0, f(e.swing)));
    for (let i = 0; i < 8; i++) { // alternating tripod-style groups
      const ph = f(e.walkPhase) * 1.3 + ((i % 2) ^ (Math.floor(i / 2) % 2)) * Math.PI;
      legs[i].rotation.x = e.moving ? Math.sin(ph) * 0.35 : 0; legs[i].rotation.y = base[i] + (e.moving ? Math.cos(ph) * 0.18 : 0);
    }
    torso.rotation.x = f(-raise * 0.3 - f(e.kick) * 0.05 + (e.aware && e.moving ? 0.04 : 0));
    arm.rotation.x = f(-raise * 0.7 + swing * 0.5); armL.rotation.x = f(-raise * 0.7 + swing * 0.5);
    arm.rotation.y = f(-0.2 + swing * 0.45); armL.rotation.y = f(0.2 - swing * 0.45);
    for (let i = 0; i < segs.length; i++) segs[i].rotation.x = f(0.42 - raise * 0.28 + swing * (i < 3 ? 0.5 : 0.6) + (e.aware ? Math.sin(ms * 0.004 + i) * 0.03 : 0));
    headG.rotation.y = f(e.aware ? 0 : Math.sin(ms * 0.0012 + (e.phase || 0)) * 0.3);
    torso.position.y = 0.5 + (e.moving ? Math.abs(Math.sin(f(e.walkPhase))) * 0.03 : Math.sin(f(e.bob)) * 0.01);
    flash.visible = false;
  }
  return { root, body, head, torso, headG, legs, arm, armL, flash, muzzle, animate };
}

export const JELLYFISH_EXTRAS = ['halo', 'spines', 'barnacles', 'antenna'];

// The jellyfish drifter (rusher of the orbital look): a translucent bell hovering ~1.4 m up, a glowing core under the bell (the weak point),
// four tentacle clusters and two long lash tentacles (arm = right, armL = left). Front is +Z. `raise` swells and lifts the bell (pulse before a lunge),
// `swing` flares the lashes forward. The bell is hit-scannable body, the core is head and hangs below the bell rim so it can be shot.
export function buildJellyfish(extras = []) {
  const root = new THREE.Group(), body = [], head = [];
  const bellM = new THREE.MeshStandardMaterial({ color: 0x8fe8ff, emissive: 0x2a9ad0, emissiveIntensity: 0.7, roughness: 0.3, transparent: true, opacity: 0.62, flatShading: true });
  const ribM = std(0xd8f6ff), tentM = new THREE.MeshStandardMaterial({ color: 0xff7ad8, emissive: 0xff3ab8, emissiveIntensity: 0.6, roughness: 0.5, flatShading: true });
  const coreM = glow(0xfff2a0, 1.5), tipM = glow(0xff5ae0, 1.4), dark = std(0x30405a);
  const put = (geo, mat, x, y, z, parent, list, rot = null, scale = null) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); parent.add(m);
    if (list) list.push(m); return m;
  };

  const torso = new THREE.Group(); torso.position.set(0, 1.55, 0); root.add(torso);          // the bell pivot; bobs and pulses
  put(new THREE.SphereGeometry(0.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bellM, 0, 0, 0, torso, body, null, [1.0, 0.8, 1.05]); // dome
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; put(new THREE.CylinderGeometry(0.015, 0.02, 0.62, 4), ribM, Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3, torso, body, [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]); }
  put(new THREE.TorusGeometry(0.58, 0.04, 6, 18), tentM, 0, -0.18, 0, torso, body, [Math.PI / 2, 0, 0], [1.0, 1.05, 1]);   // rim

  // the core (weak point) hangs under the rim, slightly forward so shots at the front reach it
  const headG = new THREE.Group(); headG.position.set(0, -0.3, 0.12); torso.add(headG);
  put(new THREE.SphereGeometry(0.28, 12, 10), coreM, 0, 0, 0, headG, head);
  put(new THREE.SphereGeometry(0.1, 8, 6), glow(0xffffff, 1.6), 0, 0.02, 0.2, headG, head);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 0.3); headG.add(muzzle);
  const flash = new THREE.Object3D(); flash.visible = false; muzzle.add(flash);

  // tentacle clusters: pivot on the rim, three jointed strands each
  const legs = [];
  for (let c = 0; c < 4; c++) {
    const a = c * Math.PI / 2 + Math.PI / 4, g = new THREE.Group(); g.position.set(Math.cos(a) * 0.5, -0.18, Math.sin(a) * 0.5); torso.add(g);
    for (let s = 0; s < 3; s++) {
      const sa = (s - 1) * 0.5, sg = new THREE.Group(); sg.position.set(Math.cos(sa) * 0.07, 0, Math.sin(sa) * 0.07); g.add(sg);
      put(new THREE.CylinderGeometry(0.03, 0.015, 0.5, 5), tentM, 0, -0.25, 0, sg, body);
      put(new THREE.CylinderGeometry(0.015, 0.008, 0.45, 5), tentM, 0, -0.7, 0, sg, body);
      put(new THREE.SphereGeometry(0.03, 6, 5), tipM, 0, -0.95, 0, sg, body);
    }
    legs.push(g);
  }
  // two long lash tentacles at the front of the rim
  const mkLash = (x) => {
    const g = new THREE.Group(); g.position.set(x, -0.18, 0.4); torso.add(g);
    put(new THREE.CylinderGeometry(0.045, 0.025, 0.7, 5), tentM, 0, -0.35, 0.05, g, body, [0.18, 0, 0]);
    put(new THREE.CylinderGeometry(0.025, 0.012, 0.6, 5), tentM, 0, -0.9, 0.12, g, body, [0.18, 0, 0]);
    put(new THREE.SphereGeometry(0.06, 8, 6), tipM, 0, -1.2, 0.17, g, body);
    return g;
  };
  const armL = mkLash(-0.25), arm = mkLash(0.25);

  const ex = new Set(extras || []);
  if (ex.has('halo')) put(new THREE.TorusGeometry(0.34, 0.025, 6, 20), glow(0xfff060, 1.1), 0, 0.5, 0, torso, body, [Math.PI / 2, 0, 0]);
  if (ex.has('spines')) for (let i = 0; i < 5; i++) { const a = i * 1.26; put(new THREE.ConeGeometry(0.04, 0.22, 5), ribM, Math.cos(a) * 0.38, 0.38, Math.sin(a) * 0.38, torso, body, [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); }
  if (ex.has('barnacles')) for (let i = 0; i < 5; i++) { const a = i * 1.9 + 0.4; put(new THREE.SphereGeometry(0.06 + (i % 2) * 0.02, 6, 5), dark, Math.cos(a) * 0.48, 0.2 + (i % 3) * 0.08, Math.sin(a) * 0.48, torso, body); }
  if (ex.has('antenna')) { put(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 5), dark, 0.18, 0.62, 0, torso, body); put(new THREE.SphereGeometry(0.035, 6, 6), glow(0xff3020, 1.3), 0.18, 0.83, 0, torso, body); }

  function animate(e, dt, ms) {
    const f = (v) => (Number.isFinite(v) ? v : 0);
    const raise = Math.min(1, Math.max(0, f(e.raise))), swing = Math.min(1, Math.max(0, f(e.swing)));
    const t = ms * 0.003 + f(e.phase);
    torso.position.y = 1.55 + Math.sin(t) * 0.07 + raise * 0.25 + (e.moving ? Math.sin(f(e.walkPhase) * 1.4) * 0.05 : 0);
    const pulse = 1 + Math.sin(t * 1.7) * 0.05 + raise * 0.12;
    torso.scale.set(pulse, 1 + raise * 0.1 - Math.sin(t * 1.7) * 0.03, pulse);
    torso.rotation.x = f((e.moving ? 0.18 : 0) - raise * 0.25 + swing * 0.2 - f(e.kick) * 0.05);
    for (let i = 0; i < 4; i++) { legs[i].rotation.x = f(Math.sin(t * 1.3 + i * 1.6) * 0.18 + (e.moving ? -0.25 : 0)); legs[i].rotation.z = f(Math.cos(t * 1.1 + i * 1.6) * 0.15); }
    arm.rotation.x = f(-0.15 - raise * 0.5 - swing * 0.9 + Math.sin(t * 1.2) * 0.08); armL.rotation.x = f(-0.15 - raise * 0.5 - swing * 0.9 + Math.sin(t * 1.2 + 1) * 0.08);
    arm.rotation.z = f(-0.15 - swing * 0.3); armL.rotation.z = f(0.15 + swing * 0.3);
    headG.rotation.y = f(e.aware ? 0 : Math.sin(ms * 0.0012 + (e.phase || 0)) * 0.3);
    flash.visible = false;
  }
  return { root, body, head, torso, headG, legs, arm, armL, flash, muzzle, animate };
}
