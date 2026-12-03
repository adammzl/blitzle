// Person-like characters built from primitives: proper proportions (neck, shoulders, hips, knees, boots),
// a face, gear (helmet / mask / hood, vest, pouches, belt, knee pads, backpack) and a per-archetype silhouette.
// Used for the three enemy types and for the player's operator on the menu.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
const glow = (color, k = 0.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const basic = (color) => new THREE.MeshBasicMaterial({ color });
export const outlineMat = new THREE.MeshBasicMaterial({ color: 0xf2eee0, side: THREE.BackSide, fog: false });
const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));

// archetype palettes + gear flags
const ARCH = {
  grunt:    { cloth: 0xe8832a, vest: 0x2a2a30, pants: 0x2b2d33, boots: 0x15151a, skin: 0xe0b08a, accent: 0xffb04a, em: 0.28, hair: 0x3a2a1c },
  rusher:   { cloth: 0xd83a3a, vest: 0x4a1212, pants: 0x241a1a, boots: 0x1a1210, skin: 0xd09a78, accent: 0xff6a4a, em: 0.30, hair: 0x14100e },
  sniper:   { cloth: 0x3a9ae0, vest: 0x15324a, pants: 0x1c2630, boots: 0x101418, skin: 0xe0b08a, accent: 0x66e8ff, em: 0.30, hair: 0x2a2018 },
  operator: { cloth: 0x2d3a40, vest: 0x1a2328, pants: 0x1c2226, boots: 0x101214, skin: 0xd8a888, accent: 0x38e0c8, em: 0.10, hair: 0x201812 },
};

// ---------- part library: each part adds a few meshes to a character via ctx (see buildHuman) ----------
const TAU = Math.PI * 2, HALF = Math.PI / 2;
export const PARTS = {
  head: {
    gasmask: (c) => { const { put, headG, head, gear } = c;
      put(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 10), gear, 0, -0.1, 0.19, headG, head, 0, [HALF, 0, 0]);
      for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), gear, s * 0.1, -0.1, 0.15, headG, head, 0, [HALF, 0, 0]); },
    cap: (c) => { const { put, headG, head, gear } = c;
      put(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), gear, 0, 0.16, 0, headG, head); put(new THREE.BoxGeometry(0.28, 0.015, 0.12), gear, 0, 0.14, 0.18, headG, head); },
    widehat: (c) => { const { put, headG, head, gear, cloth } = c;
      put(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 20), gear, 0, 0.15, 0, headG, head); put(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 14), cloth, 0, 0.2, 0, headG, head); },
    horns: (c) => { const { put, headG, head, gear } = c;
      for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.035, 0.15, 6), gear, s * 0.12, 0.15, 0, headG, head, 0, [0, 0, -s * 0.5]); },
    monocle: (c) => { const { put, headG, acc, gear } = c;
      put(new THREE.TorusGeometry(0.055, 0.012, 6, 14), acc, 0.07, 0.02, 0.17, headG); put(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 5), gear, 0.12, 0.02, 0.08, headG, null, 0, [HALF, 0, 0]); },
    headset: (c) => { const { put, headG, head, gear, acc } = c;
      put(new THREE.TorusGeometry(0.19, 0.012, 6, 18), gear, 0, 0.08, 0, headG, head, 0, [HALF, 0, 0]); put(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5), acc, 0.1, -0.06, 0.14, headG); },
    bandana: (c) => { const { put, headG, head, cloth } = c;
      put(new THREE.BoxGeometry(0.26, 0.09, 0.2), cloth, 0, -0.09, 0.04, headG, head); put(new THREE.SphereGeometry(0.04, 8, 6), cloth, 0, -0.05, -0.17, headG, head); },
    brow: (c) => { const { put, headG, head, gear } = c; put(new THREE.BoxGeometry(0.3, 0.05, 0.1), gear, 0, 0.08, 0.15, headG, head); },
  },
  shoulders: {
    pauldrons: (c) => { const { put, torso, body, vest } = c; for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.12, 10, 8, 0, TAU, 0, Math.PI * 0.55), vest, s * 0.34, 0.5, 0, torso, body); },
    furcollar: (c) => { const { put, torso, body, hairM } = c; put(new THREE.TorusGeometry(0.13, 0.045, 8, 16), hairM, 0, 0.5, 0, torso, body, 0, [HALF, 0, 0]); },
    epaulets: (c) => { const { put, torso, acc } = c; for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.14, 0.03, 0.12), acc, s * 0.3, 0.52, 0, torso); },
  },
  back: {
    tank: (c) => { const { put, torso, body, gear } = c; for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 10), gear, s * 0.09, 0.3, -0.3, torso, body); },
    bedroll: (c) => { const { put, torso, body, cloth } = c; put(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), cloth, 0, 0.5, -0.24, torso, body, 0, [0, 0, HALF]); },
    cape: (c) => { const { put, torso, cloth } = c; put(new THREE.BoxGeometry(0.5, 0.6, 0.03), cloth, 0, 0.1, -0.22, torso); },
  },
  front: {
    apron: (c) => { const { put, torso, body, vest } = c; put(new THREE.BoxGeometry(0.3, 0.3, 0.03), vest, 0, -0.22, 0.16, torso, body); },
    bandolier: (c) => { const { put, torso, body, gear } = c; put(new THREE.BoxGeometry(0.06, 0.7, 0.02), gear, 0, 0.3, 0.2, torso, body, 0, [0, 0, 0.6]); },
    tabard: (c) => { const { put, torso, body, cloth } = c; put(new THREE.BoxGeometry(0.3, 0.5, 0.03), cloth, 0, 0.05, 0.17, torso, body); },
  },
};
export const EXTRAS = {
  goggles: (c) => { const { put, headG, acc } = c; for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), acc, s * 0.07, 0.1, 0.16, headG, null, 0, [HALF, 0, 0]); },
  scarf: (c) => { const { put, torso, cloth } = c; put(new THREE.TorusGeometry(0.12, 0.035, 8, 14), cloth, 0, 0.47, 0, torso, null, 0, [HALF, 0, 0]); put(new THREE.BoxGeometry(0.07, 0.25, 0.02), cloth, 0.08, 0.34, 0.15, torso); },
  badge: (c) => { const { put, torso, acc } = c; put(new THREE.BoxGeometry(0.07, 0.07, 0.02), acc, 0.15, 0.4, 0.2, torso); },
  antenna: (c) => { const { put, torso, gear, acc } = c; put(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), gear, -0.3, 0.65, -0.1, torso); put(new THREE.SphereGeometry(0.02, 6, 6), acc, -0.3, 0.8, -0.1, torso); },
  patch: (c) => { const { put, torso, acc } = c; put(new THREE.BoxGeometry(0.08, 0.08, 0.02), acc, -0.15, 0.4, 0.2, torso); },
  shades: (c) => { const { put, headG } = c; put(new THREE.BoxGeometry(0.26, 0.04, 0.02), basic(0x080808), 0, 0.02, 0.172, headG); },
  pouches: (c) => { const { put, torso, gear } = c; for (const s of [-1, 1]) put(rbox(0.08, 0.1, 0.1, 0.02), gear, s * 0.24, -0.1, 0.04, torso); },
};

export function buildHuman(type, weaponKind = 'gun', kit = {}, extras = [], tint = null) {
  kit = kit || {};
  const A = ARCH[type], root = new THREE.Group();
  const cloth = std(A.cloth, { emissive: A.cloth, emissiveIntensity: A.em });
  const vestC = kit.vest ?? A.vest, vest = std(vestC, { roughness: 0.7, emissive: vestC, emissiveIntensity: 0.12 });
  const pants = std(A.pants), boots = std(A.boots, { roughness: 0.6 });
  const skin = std(A.skin, { emissive: A.skin, emissiveIntensity: 0.08 }), hairM = std(A.hair, { roughness: 0.9 });
  const gear = std(kit.gear ?? 0x1c1c22, { metalness: 0.5, roughness: 0.5 }), acc = glow(tint ? new THREE.Color(tint).getHex() : A.accent, 0.7);
  const body = [], head = [];

  // add a mesh; `hull` > 0 also adds the light outline shell that keeps enemies readable in the dark
  const put = (geo, mat, x, y, z, parent, list = null, hull = 0, rot = null) => {
    if (type === 'operator') hull = 0; // the player's operator is lit properly; only hostiles get the readability outline
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); parent.add(m);
    if (hull) { const o = new THREE.Mesh(geo, outlineMat); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.setScalar(hull); parent.add(o); }
    if (list) list.push(m);
    return m;
  };

  // ---------- torso (pivot at the waist so leaning bends the upper body) ----------
  const torso = new THREE.Group(); torso.position.set(0, 0.95, 0); root.add(torso);
  put(rbox(0.5, 0.46, 0.3, 0.07), cloth, 0, 0.27, 0, torso, body, 1.08);              // chest
  put(rbox(0.4, 0.22, 0.26, 0.05), cloth, 0, 0.03, 0, torso, body);                  // abdomen
  put(rbox(0.43, 0.2, 0.28, 0.05), pants, 0, -0.09, 0, torso, body);                 // pelvis
  put(rbox(0.46, 0.06, 0.3, 0.02), gear, 0, -0.01, 0, torso);                         // belt
  put(rbox(0.07, 0.05, 0.02, 0.01), acc, 0, -0.01, 0.152, torso);                     // buckle
  put(rbox(0.54, 0.38, 0.35, 0.06), vest, 0, 0.3, 0, torso, body);                    // plate carrier
  for (const x of [-0.14, 0, 0.14]) put(rbox(0.1, 0.12, 0.06, 0.02), gear, x, 0.17, 0.19, torso); // mag pouches
  put(new THREE.CylinderGeometry(0.07, 0.085, 0.1, 10), skin, 0, 0.53, 0, torso);     // neck
  put(rbox(0.12, 0.03, 0.02, 0.01), acc, 0.12, 0.38, 0.185, torso);                   // chest tag stripe

  // ---------- head (own pivot so it can look around) ----------
  const headG = new THREE.Group(); headG.position.set(0, 0.7, 0); torso.add(headG);
  const skull = put(new THREE.SphereGeometry(0.17, 18, 14), skin, 0, 0, 0, headG, head, 1.1); skull.scale.set(0.95, 1.08, 1);
  put(new THREE.BoxGeometry(0.2, 0.09, 0.14), skin, 0, -0.1, 0.04, headG, head);       // jaw
  put(new THREE.BoxGeometry(0.03, 0.05, 0.04), skin, 0, -0.02, 0.17, headG);           // nose
  for (const s of [-1, 1]) {
    put(new THREE.SphereGeometry(0.035, 8, 6), skin, s * 0.17, -0.01, 0, headG, head);  // ears
    if (type !== 'sniper') {
      put(new THREE.BoxGeometry(0.045, 0.022, 0.02), basic(0x101010), s * 0.065, 0.02, 0.155, headG); // eyes
      put(new THREE.BoxGeometry(0.06, 0.012, 0.02), hairM, s * 0.065, 0.055, 0.158, headG); // brows
    }
  }
  const eyeGlow = type === 'sniper' ? 0x66e8ff : type === 'rusher' ? 0xff3322 : 0xffb040;

  // ---------- archetype-specific head gear / silhouette ----------
  if (type === 'grunt') {
    put(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), gear, 0, 0.03, -0.005, headG, head, 1.08); // helmet
    put(new THREE.BoxGeometry(0.4, 0.035, 0.05), cloth, 0, 0.14, 0.04, headG, null, 0, [0.15, 0, 0]);                     // helmet brim stripe
    put(new THREE.BoxGeometry(0.03, 0.02, 0.3), acc, 0, 0.215, 0, headG);                                                 // center stripe
    put(new THREE.BoxGeometry(0.26, 0.06, 0.06), glow(eyeGlow, 0.9), 0, 0.03, 0.15, headG);                               // visor / goggles
    put(new THREE.BoxGeometry(0.17, 0.055, 0.05), gear, 0, -0.1, 0.15, headG, head);                                        // mouth guard
    // backpack radio with antenna
    put(rbox(0.3, 0.34, 0.14, 0.04), gear, 0, 0.27, -0.25, torso);
    put(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 5), gear, 0.1, 0.62, -0.25, torso);
    put(new THREE.SphereGeometry(0.02, 6, 6), acc, 0.1, 0.85, -0.25, torso);
  } else if (type === 'rusher') {
    put(new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, 0, 0.03, -0.01, headG, head); // scalp
    for (let i = 0; i < 5; i++) put(new THREE.ConeGeometry(0.04, 0.2, 5), hairM, 0, 0.17, 0.1 - i * 0.055, headG, head, 0, [-0.1 + i * 0.05, 0, 0]); // mohawk
    put(new THREE.BoxGeometry(0.36, 0.05, 0.34), cloth, 0, 0.09, 0, headG, head);                                         // headband
    put(new THREE.BoxGeometry(0.28, 0.14, 0.16), std(0x2a0e0e), 0, -0.09, 0.07, headG, head, 1.06);                       // bandit mask
    put(new THREE.BoxGeometry(0.2, 0.025, 0.02), glow(eyeGlow, 0.9), 0, 0.02, 0.165, headG);                               // glaring eyes
    for (const s of [-1, 1]) { // spiked shoulder plates
      put(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), vest, s * 0.36, 0.5, 0, torso, body, 1.08);
      for (let k = 0; k < 3; k++) put(new THREE.ConeGeometry(0.03, 0.12, 5), gear, s * (0.34 + k * 0.03), 0.62 - k * 0.01, -0.04 + k * 0.05, torso);
    }
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.03, 0.62, 0.02), gear, s * 0.1, 0.3, 0.19, torso, null, 0, [0, 0, s * 0.45]); // crossed harness straps
  } else if (type === 'sniper') {
    put(new THREE.SphereGeometry(0.215, 16, 12), cloth, 0, 0.01, -0.025, headG, head, 1.07);                                // hood
    put(new THREE.BoxGeometry(0.3, 0.17, 0.12), std(0x0b1420), 0, -0.01, 0.1, headG, head);                                // face shadow
    for (const s of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 12), glow(eyeGlow, 1.1), s * 0.07, 0.02, 0.17, headG, null, 0, [Math.PI / 2, 0, 0]); // lens
      put(new THREE.TorusGeometry(0.055, 0.012, 6, 14), gear, s * 0.07, 0.02, 0.16, headG);
    }
    put(new THREE.BoxGeometry(0.2, 0.06, 0.1), cloth, 0, -0.12, 0.08, headG, head);                                        // scarf
    put(new THREE.TorusGeometry(0.17, 0.05, 6, 16), cloth, 0, -0.17, 0, headG, null, 0, [Math.PI / 2, 0, 0]);
    // long coat tails (fall from the waist) + cape
    for (const s of [-1, 1]) put(rbox(0.1, 0.5, 0.2, 0.02), cloth, s * 0.27, -0.3, 0.0, torso, null, 0, [0, 0, s * -0.06]);
    put(rbox(0.45, 0.8, 0.05, 0.02), cloth, 0, -0.2, -0.17, torso);
    put(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), gear, 0.16, 0.3, -0.22, torso);                                   // rifle tube on back
  } else { // operator (player)
    put(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), gear, 0, 0.03, -0.005, headG, head, 1.06);
    put(new THREE.BoxGeometry(0.26, 0.075, 0.08), glow(A.accent, 1.0), 0, 0.02, 0.15, headG);                               // visor
    put(new THREE.BoxGeometry(0.17, 0.06, 0.06), gear, 0, -0.1, 0.15, headG, head);                                         // rebreather
    put(new THREE.BoxGeometry(0.03, 0.2, 0.3), acc, 0, 0.1, 0, headG);                                                     // helmet strip
    put(rbox(0.34, 0.3, 0.16, 0.05), gear, 0, 0.27, -0.25, torso);                                                         // pack
    put(new THREE.BoxGeometry(0.06, 0.2, 0.02), acc, 0, 0.27, -0.34, torso);
  }

  // ---------- kit parts + extras (cosmetic; every mesh joins the same hit lists as the code it dresses) ----------
  const ctx = { put, torso, headG, head, body, cloth, vest, gear, acc, skin, hairM, rbox };
  for (const slot of ['head', 'shoulders', 'back', 'front']) if (kit[slot] && PARTS[slot][kit[slot]]) PARTS[slot][kit[slot]](ctx);
  for (const id of extras || []) if (EXTRAS[id]) EXTRAS[id](ctx);

  // ---------- legs (pivot at the hip) ----------
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.12, 0.88, 0); root.add(l);
    put(new THREE.CapsuleGeometry(0.095, 0.3, 4, 10), pants, 0, -0.22, 0, l, body, 1.1);                 // thigh
    put(rbox(0.15, 0.13, 0.15, 0.04), gear, 0, -0.43, 0.06, l);                                           // knee pad
    put(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), pants, 0, -0.58, 0, l, body, 1.12);                  // shin
    put(rbox(0.14, 0.12, 0.3, 0.04), boots, 0, -0.8, 0.05, l, body, 1.1);                                 // boot
    put(rbox(0.145, 0.03, 0.31, 0.01), gear, 0, -0.86, 0.05, l);                                          // sole
    if (type === 'grunt' && s === 1) put(rbox(0.07, 0.2, 0.1, 0.03), gear, 0.1, -0.2, 0.0, l);            // holster
    if (type === 'sniper') put(rbox(0.17, 0.1, 0.17, 0.03), vest, 0, -0.46, 0.06, l);
    return l;
  });

  // ---------- arms (pivot at the shoulder) ----------
  const mkArm = (s) => {
    const a = new THREE.Group(); a.position.set(s * 0.36, 1.42, 0); root.add(a);
    const bare = type === 'rusher';
    put(new THREE.SphereGeometry(0.085, 10, 8), cloth, 0, 0.0, 0, a, body);                              // shoulder
    put(new THREE.CapsuleGeometry(0.062, 0.2, 4, 8), cloth, 0, -0.17, 0, a, body, 1.12);                 // upper arm
    put(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), bare ? skin : cloth, 0, -0.4, 0, a, body, 1.12);   // forearm
    if (bare) put(new THREE.CylinderGeometry(0.063, 0.063, 0.14, 8), std(0x7a1010), 0, -0.4, 0, a);     // wraps
    put(new THREE.SphereGeometry(0.058, 10, 8), type === 'operator' ? gear : std(0x15151a), 0, -0.56, 0, a, body); // glove
    if (type === 'operator' || type === 'sniper') put(rbox(0.1, 0.06, 0.08, 0.02), acc, 0, -0.33, 0, a);   // sleeve patch
    return a;
  };
  const armL = mkArm(-1), arm = mkArm(1);

  // ---------- weapon in the right hand ----------
  const hand = new THREE.Group(); hand.position.set(0, -0.56, 0); hand.rotation.x = Math.PI / 2; arm.add(hand);
  const add = (geo, x, y, z, mat = gear) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); hand.add(m); return m; };
  let muzzleZ = 0.8;
  if (weaponKind === 'gun') {
    add(rbox(0.06, 0.1, 0.26, 0.02), 0, 0, 0.14); add(new THREE.BoxGeometry(0.05, 0.05, 0.22), 0, 0.045, 0.3, std(0x9aa0a8, { metalness: 0.8 }));
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), 0, 0.045, 0.46).rotation.x = Math.PI / 2; muzzleZ = 0.54;
  } else if (weaponKind === 'rifle') {
    add(rbox(0.07, 0.1, 0.7, 0.02), 0, 0, 0.35); add(new THREE.CylinderGeometry(0.014, 0.014, 0.6, 8), 0, 0.02, 0.95).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 10), 0, 0.09, 0.4).rotation.x = Math.PI / 2;          // scope
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), 0, 0.09, 0.54, glow(0x66e8ff, 0.9)).rotation.x = Math.PI / 2;
    add(rbox(0.05, 0.14, 0.06, 0.01), 0, -0.1, 0.2); muzzleZ = 1.28;
  } else if (weaponKind === 'club') {
    add(new THREE.CylinderGeometry(0.04, 0.06, 0.9, 10), 0, 0, 0.4, std(0x8a5a28, { roughness: 0.9 })).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) add(new THREE.ConeGeometry(0.012, 0.05, 5), Math.cos(i * 1.05) * 0.06, Math.sin(i * 1.05) * 0.06, 0.5 + (i % 3) * 0.12, std(0xb8b8b8, { metalness: 0.9 }));
    add(new THREE.SphereGeometry(0.08, 10, 8), 0, 0, 0.85, std(0x8a5a28));
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, muzzleZ); hand.add(muzzle);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), basic(0xffe9a8));
  flash.position.copy(muzzle.position); flash.visible = false; if (weaponKind !== 'club') hand.add(flash);

  return { root, body, head, torso, headG, legs, arm, armL, hand, flash, muzzle, accent: A.accent };
}
