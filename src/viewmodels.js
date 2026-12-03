// First-person weapon models: four clearly different silhouettes so you know your gun at a glance.
// Built along -Z (barrel forward). `muzzle` is where the flash appears; `base` is the hip position.
import * as THREE from 'three';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3, ...o });
const steel = M(0x2a2a30, { metalness: 0.85, roughness: 0.38 });
const silver = M(0xb4b8c0, { metalness: 0.9, roughness: 0.3 });
const wood = M(0x6a4326, { roughness: 0.7, metalness: 0.05 });
const darkWood = M(0x3a2616, { roughness: 0.75, metalness: 0.05 });
const olive = M(0x3a4030, { roughness: 0.55, metalness: 0.4 });
const polymer = M(0x17181b, { roughness: 0.8, metalness: 0.1 });
const sleeve = M(0x2c2c26, { roughness: 0.95, metalness: 0 });
const skin = M(0x8a6a55, { roughness: 0.8, metalness: 0 });
const red = new THREE.MeshBasicMaterial({ color: 0xff2a20 });
const lens = new THREE.MeshStandardMaterial({ color: 0x1a3a5a, emissive: 0x1a4a7a, emissiveIntensity: 0.6, metalness: 0.9, roughness: 0.1 });

export function buildViewmodel(kind) {
  const g = new THREE.Group();
  const parts = {};
  const box = (w, h, d, mat, x, y, z, rx = 0, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; parent.add(m); return m; };
  const cyl = (r, len, mat, x, y, z, parent = g, r2 = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, 12), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m; };
  const hand = (x, y, z, r = 0.05) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), skin); m.position.set(x, y, z); g.add(m); return m; };
  const arm = (x, y, z, rx, len = 0.45) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, len, 4, 8), sleeve); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };

  let def;
  if (kind === 'pistol') {
    box(0.05, 0.055, 0.28, silver, 0, 0.02, -0.12);              // slide
    box(0.044, 0.035, 0.26, steel, 0, -0.018, -0.1);              // frame
    cyl(0.013, 0.05, steel, 0, 0.02, -0.28);                      // barrel tip
    box(0.04, 0.13, 0.06, polymer, 0, -0.1, 0.02, 0.28);          // grip
    box(0.012, 0.045, 0.07, steel, 0, -0.05, -0.04);              // trigger guard
    box(0.012, 0.012, 0.012, red, 0, 0.056, -0.24);               // front sight
    box(0.03, 0.012, 0.012, steel, 0, 0.056, 0.0);                // rear sight
    parts.slide = g.children[0];
    hand(0.0, -0.16, 0.09, 0.055); arm(0.03, -0.22, 0.3, 1.1, 0.5);
    def = { base: [0.2, -0.2, -0.4], muzzle: [0, 0.02, -0.31], flashSize: 0.06, flashColor: 0xffe8b0, kickZ: 0.06, kickRot: 3.2, recover: 3e-3 };
  } else if (kind === 'smg') {
    box(0.065, 0.095, 0.36, olive, 0, 0, -0.1);                    // body
    cyl(0.032, 0.24, steel, 0, 0.005, -0.4);                       // vented shroud
    for (const z of [-0.3, -0.38, -0.46]) cyl(0.036, 0.02, silver, 0, 0.005, z);
    cyl(0.011, 0.1, steel, 0, 0.005, -0.58);                       // barrel tip
    box(0.036, 0.22, 0.055, polymer, 0, -0.16, -0.06, -0.12);      // long magazine
    box(0.04, 0.11, 0.05, polymer, 0, -0.09, 0.1, 0.3);           // grip
    box(0.03, 0.1, 0.035, polymer, 0, -0.09, -0.34);              // vertical foregrip
    box(0.03, 0.05, 0.2, steel, 0, 0.0, 0.22);                     // folded stock
    box(0.045, 0.04, 0.07, polymer, 0, 0.075, -0.05);              // red-dot housing
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), red); dot.position.set(0, 0.078, -0.09); g.add(dot);
    hand(0, -0.17, -0.34, 0.048); hand(0.01, -0.13, 0.11, 0.048); arm(0.03, -0.22, 0.3, 1.0, 0.5);
    def = { base: [0.17, -0.2, -0.42], muzzle: [0, 0.005, -0.64], flashSize: 0.045, flashColor: 0xffd890, kickZ: 0.02, kickRot: 0.8, recover: 1e-6 };
  } else if (kind === 'carbine') {
    box(0.055, 0.09, 0.3, steel, 0, 0, 0);                         // receiver
    cyl(0.018, 0.75, steel, 0, 0.005, -0.5);                       // long barrel
    cyl(0.026, 0.07, steel, 0, 0.005, -0.88);                      // muzzle brake
    box(0.062, 0.066, 0.32, wood, 0, -0.005, -0.33);               // handguard
    box(0.05, 0.1, 0.34, wood, 0, -0.02, 0.3, -0.06);              // stock
    box(0.04, 0.1, 0.05, darkWood, 0, -0.09, 0.12, 0.25);          // grip
    box(0.04, 0.12, 0.07, steel, 0, -0.1, 0.0);                    // magazine
    const scope = new THREE.Group(); g.add(scope); parts.scope = scope;
    cyl(0.028, 0.24, polymer, 0, 0.1, -0.06, scope);               // scope tube
    cyl(0.036, 0.05, polymer, 0, 0.1, -0.18, scope);               // objective bell
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), lens); l.position.set(0, 0.1, -0.2055); scope.add(l);
    box(0.02, 0.03, 0.03, steel, 0, 0.065, -0.0, 0, scope); box(0.02, 0.03, 0.03, steel, 0, 0.065, -0.14, 0, scope);
    hand(0, -0.1, -0.33, 0.05); arm(0.03, -0.22, 0.35, 1.0, 0.5);
    def = { base: [0.22, -0.22, -0.45], ads: [0, -0.1, -0.5], muzzle: [0, 0.005, -0.95], flashSize: 0.075, flashColor: 0xffe0a0, kickZ: 0.07, kickRot: 1.6, recover: 6e-4 };
  } else { // shotgun
    cyl(0.024, 0.85, steel, 0, 0.012, -0.5);                       // barrel
    cyl(0.02, 0.6, steel, 0, -0.04, -0.4);                         // magazine tube
    cyl(0.011, 0.012, silver, 0, 0.04, -0.92);                     // bead sight
    box(0.062, 0.1, 0.28, steel, 0, -0.005, 0);                    // receiver
    box(0.06, 0.12, 0.36, wood, 0, -0.035, 0.32, -0.08);           // stock
    box(0.04, 0.08, 0.05, darkWood, 0, -0.08, 0.14, 0.2);          // grip
    const pump = new THREE.Group(); g.add(pump); parts.pump = pump;
    box(0.07, 0.06, 0.24, darkWood, 0, -0.045, -0.4, 0, pump);     // pump forend
    for (const z of [-0.47, -0.4, -0.33]) box(0.074, 0.012, 0.01, steel, 0, -0.045, z, 0, pump);
    const h = hand(0, -0.1, -0.4, 0.052); pump.add(h); h.position.set(0, -0.1, -0.4);
    arm(0.03, -0.22, 0.4, 1.0, 0.5);
    def = { base: [0.22, -0.24, -0.42], muzzle: [0, 0.012, -0.98], flashSize: 0.11, flashColor: 0xffc070, kickZ: 0.13, kickRot: 3.0, recover: 4e-4 };
  }
  g.position.set(...def.base);
  g.rotation.y = 0.05;
  return { group: g, parts, ...def, kind };
}
