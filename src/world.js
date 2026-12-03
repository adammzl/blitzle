// Builds the three.js scene for a level, styled by level.theme.
// Look A ("moody realistic") for every theme: dark, fogged, warm/cool point lights, textured surfaces.
import * as THREE from 'three';
import * as TX from './textures.js';
import { mulberry32 } from './level.js';
import { VARIANTS, mergeLook } from './universe-data.js';

const hexc = (n) => new THREE.Color(n);

// Per-theme art direction. Everything gameplay-relevant (collision boxes) is in level.js and identical across themes.
export const THEME_DEFS = {
  bunker: {
    label: 'BUNKER', wallH: 6, ceiling: 0x34342d, bg: 0x060a0a, fog: [0x070b0b, 0.036], exposure: 1.4,
    ambient: [0x2c2c40, 1.6], hemi: [0x46464a, 0x151014, 0.5], moon: null,
    lamp: 'torch', lampColor: 0xffb070, lampPower: 30, dust: { color: 0xb8a890, size: 0.05, opacity: 0.45 },
    exitColor: 0x2d2d2b, exitOpen: 0x2cff90,
  },
  ruins: {
    label: 'DUSK RUINS', wallH: 4.6, ceiling: null, bg: 0x2a1c1a, fog: [0x3a2620, 0.030], exposure: 1.35,
    ambient: [0x45404a, 1.1], hemi: [0x9a7a68, 0x1c1614, 0.45], moon: [0xffb080, 1.0, [-8, 10, 6]],
    lamp: 'torch', lampColor: 0xff9a50, lampPower: 26, dust: { color: 0xd8a070, size: 0.06, opacity: 0.5 },
    exitColor: 0x3a3126, exitOpen: 0x2cff90, sky: ['#1c1830', '#7a4a42', '#e8935a'],
  },
  city: {
    label: 'NIGHT CITY', wallH: 7.5, ceiling: null, bg: 0x070a14, fog: [0x0a1020, 0.032], exposure: 1.55,
    ambient: [0x30405a, 1.6], hemi: [0x5a78a8, 0x181820, 0.65], moon: [0x8aa8d8, 1.0, [6, 12, -8]],
    lamp: 'street', lampColor: 0xc4dcff, lampPower: 34, dust: { color: 0x9fb0d0, size: 0.04, opacity: 0.35 },
    exitColor: 0x2a3038, exitOpen: 0x2cff90, sky: ['#05070f', '#101c34', '#2a3a5c'],
  },
  frozen: {
    label: 'WHITE STATION', wallH: 5.2, ceiling: null, bg: 0xcfe0ee, fog: [0xcfe0ee, 0.020], exposure: 0.9,
    ambient: [0xe4eefa, 1.5], hemi: [0xeaf4ff, 0x90a0b4, 0.8], moon: [0xfff4e0, 1.3, [-8, 14, 6]],
    lamp: 'street', lampColor: 0xdcefff, lampPower: 20, dust: { color: 0xffffff, size: 0.08, opacity: 0.85 },
    exitColor: 0x2a3440, exitOpen: 0x2cff90, sky: ['#8fb8d8', '#c8e0f0', '#f2f8fc'], outline: 0x1b2634,
  },
  desert: {
    label: 'KHARAZ DUNES', wallH: 4.8, ceiling: null, bg: 0xe6d2a8, fog: [0xe6d2a8, 0.016], exposure: 0.95,
    ambient: [0xf4e4c4, 1.5], hemi: [0xfff0d0, 0xa88858, 0.8], moon: [0xfff0d0, 1.8, [4, 18, -2]],
    lamp: 'torch', lampColor: 0xffc880, lampPower: 16, dust: { color: 0xf0d8a0, size: 0.07, opacity: 0.7 },
    exitColor: 0x4a3a28, exitOpen: 0x2cff90, sky: ['#6a9ad0', '#b8d4e8', '#f4ecd0'], outline: 0x2a1c10,
  },
  orbital: {
    label: 'HELIOS RING', wallH: 5.0, ceiling: null, bg: 0x04060e, fog: [0x060a18, 0.030], exposure: 1.5,
    ambient: [0x30406a, 1.6], hemi: [0x5a80c8, 0x101424, 0.7], moon: [0x80b8ff, 1.2, [-8, 14, 6]],
    lamp: 'street', lampColor: 0x80f0ff, lampPower: 30, dust: { color: 0x9fd0ff, size: 0.05, opacity: 0.55, glow: true },
    exitColor: 0x20283a, exitOpen: 0x2cff90, sky: ['#02040a', '#0a1430', '#1c3a6a'],
  },
  forest: {
    label: 'MOONLIT FOREST', wallH: 5.6, ceiling: null, bg: 0x04100c, fog: [0x061410, 0.040], exposure: 1.5,
    ambient: [0x284038, 1.6], hemi: [0x5a8a78, 0x101810, 0.7], moon: [0x9ac8e8, 1.2, [-6, 12, -4]],
    lamp: 'lantern', lampColor: 0xffd890, lampPower: 24, dust: { color: 0xd8ff90, size: 0.11, opacity: 0.8, glow: true },
    exitColor: 0x2e2418, exitOpen: 0x2cff90, sky: ['#02080a', '#0a2428', '#1c4a48'],
  },
};

// look + variant id -> merged art-direction params (unknown look -> bunker, unknown variant -> base)
export function resolveLook(look, variant = 'base') {
  const l = THEME_DEFS[look] ? look : 'bunker';
  return mergeLook(THEME_DEFS[l], (VARIANTS[l][variant] || VARIANTS[l].base).overrides);
}

export function buildWorld(level, scene, params) {
  const T = params || resolveLook(level.theme);
  const g = new THREE.Group();
  const solids = [], flames = [], lights = [], flicker = [];
  const rng = mulberry32(level.seed ^ 0x51ed);
  const glow = TX.glowSprite();

  scene.background = hexc(T.bg);
  scene.fog = new THREE.FogExp2(T.fog[0], T.fog[1]);

  // ---------- textures per theme ----------
  const S = {};
  if (level.theme === 'bunker') {
    S.wall = TX.bricks(256, T.wallColor ?? 0x958c8c, 0x1c1618, 11);
    S.floor = TX.tiles(256, T.floorColor ?? 0x7a7a6f, 0x151012, 12);
  } else if (level.theme === 'ruins') {
    S.wall = TX.bricks(256, T.wallColor ?? 0x8a8478, 0x241e18, 21, 7);
    S.floor = TX.tiles(256, T.floorColor ?? 0x6e665a, 0x18130f, 22, 3);
  } else if (level.theme === 'city') {
    S.wall = TX.facade(256, T.wallColor ?? 0x4a5058, 31);
    S.floor = TX.ground(256, T.floorColor ?? 0x2a2c30, 32, { cracks: true, lines: true });
  } else if (level.theme === 'orbital') { // riveted hull panels, deck plating
    S.wall = TX.tiles(256, T.wallColor ?? 0x5a6a82, 0x141a28, 71, 2);
    S.floor = TX.tiles(256, T.floorColor ?? 0x3a4256, 0x0a0c14, 72, 4);
  } else if (level.theme === 'desert') { // sun-bleached sandstone blocks, rippled sand
    S.wall = TX.bricks(256, T.wallColor ?? 0xd8c090, 0x8a6a40, 61, 6);
    S.floor = TX.ground(256, T.floorColor ?? 0xe0c88c, 62, { cracks: true });
  } else if (level.theme === 'frozen') { // ice-block outpost walls, packed snow floor
    S.wall = TX.bricks(256, T.wallColor ?? 0xc4d6e4, 0x7e98ac, 51, 5);
    S.floor = TX.ground(256, T.floorColor ?? 0xe6eef4, 52, { cracks: true });
  } else {
    S.wall = TX.foliage(256, T.wallColor ?? 0x2f6a3a, 41);
    S.floor = TX.ground(256, T.floorColor ?? 0x2c3a22, 42, { blades: 0x4a8a3a });
  }
  S.stone = level.theme === 'desert' ? TX.bricks(256, 0xc8ae78, 0x7a5a38, 13) : level.theme === 'frozen' ? TX.bricks(256, 0xb4c6d6, 0x70889c, 13) : TX.bricks(256, level.theme === 'forest' ? 0x6c7068 : 0x958c8c, 0x1c1618, 13);
  S.planks = TX.planks(128, 0x7a5a36, 14);
  S.metal = TX.metal(128, 0x3c3c46, 15);

  const matCache = {};
  const surf = (set, rx, ry, extra = {}) => {
    const k = [set === S.wall ? 'w' : set === S.stone ? 's' : 'f', rx.toFixed(1), ry.toFixed(1)].join('/');
    if (!matCache[k]) {
      const m = set.map.clone(), b = set.bump.clone();
      for (const t of [m, b]) { t.needsUpdate = true; t.repeat.set(rx, ry); }
      matCache[k] = new THREE.MeshStandardMaterial({ map: m, bumpMap: b, bumpScale: 1.0, roughness: 0.95, metalness: 0, ...extra });
    }
    return matCache[k];
  };
  const wallMat = (w, h) => surf(S.wall, w / 3.4, h / 3.4);
  const stoneMat = (w, h) => surf(S.stone, w / 3.4, h / 3.4);

  const box = (x, y, z, w, h, d, mat, parent = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); parent.add(m); return m;
  };

  // ---------- walls, lintels, trim ----------
  const H = T.wallH;
  const trim = new THREE.MeshStandardMaterial({ color: level.theme === 'city' ? 0x1a1c20 : level.theme === 'frozen' ? 0x3a4654 : level.theme === 'desert' ? 0x5a4630 : level.theme === 'orbital' ? 0x1c2a3c : 0x201a16, roughness: 0.9 });
  for (const w of level.walls) {
    solids.push(box(w.x, H / 2, w.z, w.w, H, w.d, wallMat(Math.max(w.w, w.d), H)));
    if (level.theme !== 'forest') box(w.x, 0.14, w.z, w.w + 0.12, 0.28, w.d + 0.12, trim); // baseboard
  }
  for (const l of level.lintels) {
    const lh = H - 3;
    box(l.x, 3 + lh / 2, l.z, l.w, lh, l.d, wallMat(1.2, 1));
    // door frame posts, so doorways read as doorways
    const post = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.8 });
    if (l.w < l.d) { box(l.x, 1.5, l.z - l.d / 2, l.w + 0.12, 3, 0.2, post); box(l.x, 1.5, l.z + l.d / 2, l.w + 0.12, 3, 0.2, post); }
    else { box(l.x - l.w / 2, 1.5, l.z, 0.2, 3, l.d + 0.12, post); box(l.x + l.w / 2, 1.5, l.z, 0.2, 3, l.d + 0.12, post); }
  }

  // ---------- props ----------
  const planksMat = new THREE.MeshStandardMaterial({ map: S.planks, roughness: 0.9, color: 0xd8c0a0 });
  const barrelMat = level.theme === 'city'
    ? new THREE.MeshStandardMaterial({ color: 0x4a78b0, roughness: 0.5, metalness: 0.45 })
    : level.theme === 'frozen' ? new THREE.MeshStandardMaterial({ color: 0xd0642a, roughness: 0.55, metalness: 0.5 })
    : level.theme === 'desert' ? new THREE.MeshStandardMaterial({ color: 0xb86a3a, roughness: 0.9, metalness: 0.05 })
    : level.theme === 'orbital' ? new THREE.MeshStandardMaterial({ color: 0x2a8ab0, roughness: 0.4, metalness: 0.7, emissive: 0x0a3a50, emissiveIntensity: 0.6 })
    : new THREE.MeshStandardMaterial({ map: S.metal, roughness: 0.55, metalness: 0.7 });
  const dumpMat = new THREE.MeshStandardMaterial({ color: 0x3f8a64, roughness: 0.6, metalness: 0.3 });
  const bushMat = new THREE.MeshStandardMaterial({ map: S.wall.map, bumpMap: S.wall.bump, bumpScale: 2, roughness: 1, color: 0x6ab070, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: level.theme === 'frozen' ? 0xa8c4d8 : 0x6a6a64, roughness: level.theme === 'frozen' ? 0.35 : 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ map: S.planks, color: 0x6a5240, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f4a2a, roughness: 1, flatShading: true });

  for (const p of level.props) {
    if (p.kind === 'block') {
      if (level.theme === 'forest' || level.theme === 'frozen') { // boulder / ice chunk
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), rockMat);
        m.scale.set(p.w * 0.62, 2.9, p.d * 0.62); m.position.set(p.x, 2.0, p.z); m.rotation.y = rng() * 3; g.add(m); solids.push(m);
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), rockMat);
        c.scale.set(p.w * 0.38, 1.6, p.d * 0.38); c.position.set(p.x + p.w * 0.2, 1.0, p.z - p.d * 0.15); g.add(c); solids.push(c);
      } else {
        const h = level.theme === 'city' ? 9 : p.h;
        solids.push(box(p.x, h / 2, p.z, p.w, h, p.d, level.theme === 'city' ? wallMat(Math.max(p.w, p.d), h) : stoneMat(Math.max(p.w, p.d), h)));
      }
    } else if (p.kind === 'divider') {
      solids.push(box(p.x, p.h / 2, p.z, p.w, p.h, p.d, level.theme === 'forest' ? surf(S.wall, p.d / 3.4, p.h / 3.4) : stoneMat(Math.max(p.w, p.d), p.h)));
    } else if (p.kind === 'pillar') {
      if (level.theme === 'forest') { // tree
        const th = 7.5;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, th, 10), trunkMat); tr.position.set(p.x, th / 2, p.z); g.add(tr); solids.push(tr);
        for (let i = 0; i < 4; i++) {
          const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leafMat);
          c.scale.set(2.2 - i * 0.2, 1.4, 2.2 - i * 0.2); c.position.set(p.x + (rng() - 0.5) * 0.8, 5.6 + i * 1.0, p.z + (rng() - 0.5) * 0.8); g.add(c);
        }
      } else {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, p.h, 14), stoneMat(2, p.h / 3));
        col.position.set(p.x, p.h / 2, p.z); g.add(col); solids.push(col);
        box(p.x, p.h - 0.15, p.z, 1.2, 0.3, 1.2, stoneMat(1, 0.3)); box(p.x, 0.15, p.z, 1.3, 0.3, 1.3, stoneMat(1, 0.3));
        if (level.theme === 'city' || level.theme === 'frozen') { // hazard stripes
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.5, 14), new THREE.MeshStandardMaterial({ color: level.theme === 'frozen' ? 0xd0642a : 0xd8b020, roughness: 0.7 }));
          st.position.set(p.x, 1.3, p.z); g.add(st);
        }
      }
    } else if (p.kind === 'crate') {
      let m;
      if (level.theme === 'city') { // dumpster
        m = box(p.x, p.h / 2, p.z, p.w, p.h, p.d, dumpMat);
        box(p.x, p.h + 0.05, p.z, p.w + 0.1, 0.1, p.d + 0.1, new THREE.MeshStandardMaterial({ color: 0x1c2a24, roughness: 0.7 }));
      } else if (level.theme === 'forest') { // bush
        m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), bushMat);
        m.scale.set(p.w * 0.62, p.h * 0.62, p.d * 0.62); m.position.set(p.x, p.h * 0.5, p.z); g.add(m);
      } else {
        m = box(p.x, p.h / 2, p.z, p.w, p.h, p.d, planksMat);
        // metal corner straps
        const strap = new THREE.MeshStandardMaterial({ color: 0x1d1d22, metalness: 0.8, roughness: 0.5 });
        for (const sy of [0.1, p.h - 0.1]) box(p.x, sy, p.z, p.w + 0.04, 0.08, p.d + 0.04, strap).rotation.y = p.rot || 0;
      }
      m.rotation.y = p.rot || 0; solids.push(m);
    } else if (p.kind === 'barrel') {
      let m;
      if (level.theme === 'forest') { // stump
        m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, p.h * 0.8, 12), trunkMat);
        m.position.set(p.x, p.h * 0.4, p.z);
      } else {
        m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, p.h, 14), barrelMat);
        m.position.set(p.x, p.h / 2, p.z);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.415, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.8, roughness: 0.4 }));
        band.position.set(p.x, p.h * 0.3, p.z); g.add(band);
      }
      g.add(m); solids.push(m);
    }
  }

  // ---------- visual-only decoration (more detail) ----------
  const stainTex = TX.softDisc(0, 0, 0);
  const stainMat = new THREE.MeshBasicMaterial({ map: stainTex, transparent: true, opacity: 0.55, depthWrite: false });
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x3f7a34, roughness: 1, side: THREE.DoubleSide, flatShading: true });
  const trashCols = [0x7a2a2a, 0x2a4a7a, 0xb0a070, 0x555a50];
  for (const d of level.decor) {
    if (d.kind === 'beam') { if (T.ceiling) box(d.x, d.y, d.z, d.w, 0.3, d.d, new THREE.MeshStandardMaterial({ map: S.planks, roughness: 0.9, color: 0x6a5a4a })); continue; }
    // scatter (propDensity < 1 thins it deterministically from the decor's own pick value)
    const p = d.pick;
    if (T.propDensity < 1 && ((d.pick * 977) % 1) > T.propDensity) continue;
    if (p < 0.25) { // dark stain on the floor
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + d.s * 4, 1.2 + d.s * 4), stainMat);
      m.rotation.x = -Math.PI / 2; m.rotation.z = d.rot; m.position.set(d.x, 0.012, d.z); g.add(m);
    } else if (level.theme === 'forest' || (level.theme === 'ruins' && p < 0.6)) { // grass tuft
      const tuft = new THREE.Group();
      for (let i = 0; i < 5; i++) { // thin blades leaning outwards
        const h = 0.35 + d.s + (i % 2) * 0.2, b = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 3), tuftMat);
        b.position.set(Math.cos(i * 1.3 + d.rot) * 0.1, h / 2, Math.sin(i * 1.3 + d.rot) * 0.1);
        b.rotation.set(Math.sin(i * 2.1) * 0.35, 0, Math.cos(i * 1.7) * 0.35); tuft.add(b);
      }
      tuft.position.set(d.x, 0, d.z); g.add(tuft);
    } else if (level.theme === 'desert') { // low sand dune with a few stones
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xe8d098, roughness: 1, flatShading: true }));
      m.scale.set(0.7 + d.s * 2.4, 0.14 + d.s * 0.45, 0.6 + d.s * 1.8); m.position.set(d.x, 0.03, d.z); m.rotation.y = d.rot; g.add(m);
    } else if (level.theme === 'frozen') { // snow drift
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 1, flatShading: true }));
      m.scale.set(0.6 + d.s * 2.2, 0.16 + d.s * 0.5, 0.5 + d.s * 1.6); m.position.set(d.x, 0.04, d.z); m.rotation.y = d.rot; g.add(m);
    } else if (level.theme === 'city') { // litter
      const m = box(d.x, d.s * 0.2, d.z, d.s * 1.6, d.s * 0.4, d.s * 1.1, new THREE.MeshStandardMaterial({ color: trashCols[Math.floor(p * 40) % 4], roughness: 0.9 }));
      m.rotation.y = d.rot;
    } else { // rubble / small rocks
      const m = box(d.x, d.s / 2, d.z, d.s * 1.4, d.s, d.s, stoneMat(0.4, 0.4)); m.rotation.y = d.rot;
    }
  }

  // ---------- floor / ceiling / sky ----------
  const fm = S.floor.map.clone(), fb = S.floor.bump.clone();
  const fr = level.theme === 'bunker' || level.theme === 'ruins' ? 5 : 7;
  for (const t of [fm, fb]) { t.needsUpdate = true; t.repeat.set(level.W / fr, level.D / fr); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(level.W, level.D), new THREE.MeshStandardMaterial({ map: fm, bumpMap: fb, bumpScale: 1.2, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(level.W / 2, 0, -level.D / 2); g.add(floor);
  if (T.ceiling) for (const c of level.cells) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.d), new THREE.MeshStandardMaterial({ color: T.ceiling, roughness: 1 }));
    m.rotation.x = Math.PI / 2; m.position.set(c.cx, c.ceilH, c.cz); m.userData.ceiling = true; g.add(m);
  }
  if (T.sky) { // gradient dome + stars (outdoor themes)
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
    const cx = cv.getContext('2d'), gr = cx.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.55, T.sky[1]); gr.addColorStop(1, T.sky[2]);
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 128);
    const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.position.set(level.W / 2, 0, -level.D / 2); g.add(dome);
    const sp = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      const a = rng() * Math.PI * 2, e = 0.25 + rng() * 1.2, r = 300;
      sp[i * 3] = level.W / 2 + Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = -level.D / 2 + Math.sin(a) * Math.cos(e) * r;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false, fog: false, transparent: true, opacity: level.theme === 'ruins' ? 0.25 : level.theme === 'frozen' ? 0.12 : level.theme === 'desert' ? 0 : 0.8 })));
  }

  // ---------- lamps (one real light per room) ----------
  const lampMetal = new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.8, roughness: 0.5 });
  const lit = new Set();
  level.lamps.forEach((l, i) => {
    if (T.lamp === 'torch') box(l.x - l.nx * 0.08, l.y - 0.25, l.z - l.nz * 0.08, 0.1, 0.5, 0.1, lampMetal);
    else if (T.lamp === 'street') { // wall-mounted cool lamp with arm
      box(l.x, l.y + 0.15, l.z, 0.14 + Math.abs(l.nz) * 0.5, 0.14, 0.14 + Math.abs(l.nx) * 0.5, lampMetal);
      box(l.x + l.nx * 0.45, l.y + 0.05, l.z + l.nz * 0.45, 0.4 + Math.abs(l.nz) * 0.1, 0.12, 0.4 + Math.abs(l.nx) * 0.1, new THREE.MeshBasicMaterial({ color: 0xdfeaff }));
    } else { // lantern
      box(l.x, l.y + 0.05, l.z, 0.22, 0.3, 0.22, new THREE.MeshBasicMaterial({ color: 0xffe2a0 }));
      box(l.x, l.y + 0.26, l.z, 0.28, 0.05, 0.28, lampMetal);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
      color: T.lamp === 'street' ? 0x9fc4ff : 0xffffff }));
    const big = T.lamp === 'torch' ? [1.3, 1.6] : T.lamp === 'street' ? [1.6, 1.6] : [1.0, 1.0];
    sp.scale.set(big[0], big[1], 1); sp.position.set(l.x + l.nx * 0.12, l.y + 0.2, l.z + l.nz * 0.12); g.add(sp);
    flames.push({ sp, ph: i * 1.3, base: big, steady: T.lamp === 'street' });
    if (!lit.has(l.cell)) {
      lit.add(l.cell);
      const pl = new THREE.PointLight(T.lampColor, T.lampPower, 22, 1.7);
      pl.position.set(l.x + l.nx * 0.9, l.y + 0.2, l.z + l.nz * 0.9); g.add(pl);
      lights.push({ pl, base: T.lampPower, ph: i * 0.9, steady: T.lamp === 'street' });
    }
  });

  // ---------- exit gate ----------
  const ex = level.exit, gate = new THREE.Group();
  const gateMat = new THREE.MeshStandardMaterial({ color: T.exitColor, metalness: 0.85, roughness: 0.4 });
  for (const sx of [-1.25, 1.25]) box(sx, 1.5, 0, 0.3, 3, 0.35, gateMat, gate);
  box(0, 3, 0, 2.8, 0.35, 0.35, gateMat, gate);
  const exitDoor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.9), new THREE.MeshBasicMaterial({ color: T.exitOpen, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
  exitDoor.position.set(0, 1.5, 0); gate.add(exitDoor);
  const exitLamp = new THREE.PointLight(0x35ff7a, 14, 11, 1.8); exitLamp.position.set(0, 2.2, 0.8); gate.add(exitLamp);
  gate.position.set(ex.x, 0, ex.z); gate.rotation.y = ex.rot; g.add(gate);

  addScenery(g, level, T, rng);

  // ---------- atmosphere: dust / embers / fireflies ----------
  const N = 380, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * level.W; pos[i * 3 + 1] = 0.3 + Math.random() * 4; pos[i * 3 + 2] = -Math.random() * level.D; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(pg, new THREE.PointsMaterial({ map: TX.softDisc(255, 255, 255), alphaTest: 0.02, color: T.dust.color, size: T.dust.size * 2.2, transparent: true, opacity: T.dust.opacity, depthWrite: false,
    blending: T.dust.glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
  g.add(motes);

  g.add(new THREE.AmbientLight(T.ambient[0], T.ambient[1]));
  g.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]));
  if (T.moon) {
    const dl = new THREE.DirectionalLight(T.moon[0], T.moon[1]);
    dl.position.set(level.W / 2 + T.moon[2][0], T.moon[2][1], -level.D / 2 + T.moon[2][2]); dl.target.position.set(level.W / 2, 0, -level.D / 2);
    g.add(dl, dl.target);
  }
  scene.add(g);

  const api = {
    group: g, solids: () => solids, exitDoor, exitLamp, theme: T,
    setExitOpen(open) { exitDoor.material.color.set(open ? T.exitOpen : 0xff3322); exitLamp.color.set(open ? 0x35ff7a : 0xff3322); },
    setCeilings(v) { g.traverse((o) => { if (o.userData.ceiling) o.visible = v; }); },
    update(ms) {
      for (const f of flames) {
        const k = f.steady ? 1 : 0.85 + 0.15 * Math.sin(ms * 0.016 + f.ph) + 0.08 * Math.sin(ms * 0.041 + f.ph * 2);
        f.sp.scale.set(f.base[0] * k * (f.steady ? 1 : 0.92), f.base[1] * k, 1);
      }
      for (const l of lights) l.pl.intensity = l.steady ? l.base * (0.97 + 0.03 * Math.sin(ms * 0.05 + l.ph)) : l.base * (0.82 + 0.12 * Math.sin(ms * 0.013 + l.ph) + 0.07 * Math.sin(ms * 0.037 + l.ph * 3));
      const a = motes.geometry.attributes.position;
      const wob = level.theme === 'forest' ? 2.2 : 1;
      for (let i = 0; i < N; i++) {
        a.array[i * 3 + 1] += Math.sin(ms * 4e-4 + i) * 9e-4 * wob;
        a.array[i * 3] += Math.cos(ms * 3e-4 + i * 1.7) * 0.0012 * wob;
      }
      a.needsUpdate = true;
    },
    dispose() { scene.remove(g); },
  };
  return api;
}

export function applyRenderer(renderer, scene, camera, params) {
  const T = typeof params === 'string' ? resolveLook(params) : params;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = T.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  camera.far = 700; camera.fov = 78; camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------------------------
// Background scenery: unlit, fog-free silhouettes far outside the level, fading into the horizon
// colour so they read as distance. Only visible over the walls / looking up, which is the point.
function gradMat(top, bottom, windows = null, seed = 1) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  if (windows) { // lit windows, fading out toward the hazy base
    const r = mulberry32(seed);
    for (let y = 8; y < 230; y += 14) for (let x = 6; x < 60; x += 10) if (r() < windows.density) {
      g.fillStyle = windows.color; g.globalAlpha = (0.9 - y / 400) * (0.6 + r() * 0.4); g.fillRect(x, y, 5, 7);
    }
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({ map: t, fog: false });
}

function windowTile(base, lit, density, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = mulberry32(seed);
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
    g.fillStyle = r() < density ? lit : 'rgba(0,0,0,0.35)'; g.fillRect(x * 12.8 + 3, y * 16 + 4, 7, 9);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function addScenery(g, level, T, rng) {
  if (level.theme === 'bunker') return;
  const cx = level.W / 2, cz = -level.D / 2, ring = (r, a) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  const horizon = T.sky ? T.sky[2] : '#222';
  const add = (m) => { g.add(m); return m; };

  // moon / low sun: big soft disc + halo
  const halo = (col, size, a, el, dist = 280) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, col); gr.addColorStop(0.22, col); gr.addColorStop(0.3, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    sp.scale.set(size, size, 1);
    sp.position.set(cx + Math.cos(a) * Math.cos(el) * dist, Math.sin(el) * dist, cz + Math.sin(a) * Math.cos(el) * dist);
    add(sp);
  };

  if (level.theme === 'city') {
    halo('rgba(210,225,255,1)', 70, 0.9, 0.55);
    // two layers of skyscrapers: far = lighter/hazier, near = darker with brighter windows
    for (const [layer, r0, r1, hMin, hMax, base, lit, dens] of [
      [0, 150, 200, 90, 220, '#1a2848', '#c8a868', 0.16],
      [1, 62, 105, 45, 150, '#0a1020', '#ffd890', 0.3],
    ]) {
      const tile = windowTile(base, lit, dens, 3 + layer);
      for (let i = 0, n = layer ? 46 : 60; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng() * 0.12, r = r0 + rng() * (r1 - r0);
        const w = 9 + rng() * 16, d = 9 + rng() * 16, h = hMin + rng() * (hMax - hMin);
        const t = tile.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 9)));
        const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: t, fog: false })));
        const [x, z] = ring(r, a); m.position.set(x, h / 2 - 2, z); m.rotation.y = rng() * 3;
        if (layer && rng() < 0.3) { // aircraft warning light
          const l = add(new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3020, fog: false, transparent: true, blending: THREE.AdditiveBlending })));
          l.scale.set(2.5, 2.5, 1); l.position.set(x, h - 1, z);
        }
      }
    }
  } else if (level.theme === 'forest') {
    halo('rgba(215,235,255,1)', 64, 2.4, 0.5);
    // mountains
    const mt = gradMat('#12363c', horizon);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rng() * 0.3, r = 240 + rng() * 40, h = 60 + rng() * 70, w = 70 + rng() * 60;
      const m = add(new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), mt));
      const [x, z] = ring(r, a); m.position.set(x, h / 2 - 4, z); m.rotation.y = rng() * 3;
    }
    // treelines: two layers of tall pines
    for (const [r0, r1, n, top, bottom] of [[120, 170, 130, '#10393a', horizon], [48, 80, 110, '#04120f', '#0b221c']]) {
      const mat = gradMat(top, bottom);
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2, r = r0 + rng() * (r1 - r0), h = 22 + rng() * 26;
        const m = add(new THREE.Mesh(new THREE.ConeGeometry(4 + rng() * 3, h, 7), mat));
        const [x, z] = ring(r, a); m.position.set(x, h / 2 - 1, z);
      }
    }
  } else if (level.theme === 'orbital') {
    halo('rgba(190,225,255,1)', 60, 0.9, 0.5);
    const earth = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 16), gradMat('#3a78d0', '#0a1c48')); // a huge planet below the horizon
    earth.position.set(cx - 60, -120, cz - 330); earth.scale.set(1.3, 1, 1.3); add(earth);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(197, 24, 16), new THREE.MeshBasicMaterial({ color: 0x60b8ff, transparent: true, opacity: 0.16, fog: false, side: THREE.BackSide }));
    atmo.position.copy(earth.position); atmo.scale.copy(earth.scale); add(atmo);
    const hullM = gradMat('#6a7a92', '#1c2438');
    for (let i = 0; i < 14; i++) { // far station spars, solar wings and modules
      const a = rng() * Math.PI * 2, r = 100 + rng() * 140, [x, z] = ring(r, a);
      if (i % 3 === 0) { const w = 36 + rng() * 24; const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, 14), new THREE.MeshBasicMaterial({ color: 0x1a3a7a, fog: false }))); m.position.set(x, 14 + rng() * 30, z); m.rotation.y = rng() * 3; }
      else { const h = 30 + rng() * 40; const m = add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, h, 8), hullM)); m.position.set(x, h / 2, z); m.rotation.z = i % 2 ? 0 : Math.PI / 2; if (m.rotation.z) m.position.y = 10 + rng() * 40; }
    }
  } else if (level.theme === 'desert') {
    halo('rgba(255,252,240,1)', 90, 0.5, 0.95); // high, white-hot noon sun
    const dune = gradMat('#d8b878', horizon);
    for (let i = 0; i < 18; i++) { // long dunes
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3, r = 210 + rng() * 40, h = 24 + rng() * 34;
      const m = add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), dune)); m.scale.set(80 + rng() * 60, h, 50 + rng() * 30); const [x, z] = ring(r, a); m.position.set(x, -4, z);
    }
    const stone = gradMat('#c8a468', '#e8d4a0');
    for (let i = 0; i < 16; i++) { // far obelisks, arches and broken towers
      const a = rng() * Math.PI * 2, r = 80 + rng() * 120, [x, z] = ring(r, a);
      if (i % 4 === 0) { const h = 40 + rng() * 20; const m = add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 4, h, 4), stone)); m.position.set(x, h / 2, z); m.rotation.y = rng() * 3; }
      else if (i % 4 === 1) { const h = 20 + rng() * 10; for (const s of [-1, 1]) { const p = add(new THREE.Mesh(new THREE.BoxGeometry(4, h, 4), stone)); p.position.set(x + s * 7, h / 2, z); } const b = add(new THREE.Mesh(new THREE.BoxGeometry(18, 3.5, 4), stone)); b.position.set(x, h + 1, z); }
      else { const h = 16 + rng() * 26, rad = 4 + rng() * 3; const m = add(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.8, rad, h, 8), stone)); m.position.set(x, h / 2, z); }
    }
  } else if (level.theme === 'frozen') {
    halo('rgba(255,248,230,1)', 110, 0.7, 0.42);
    const ridge = gradMat('#dfeaf4', horizon);
    for (let i = 0; i < 18; i++) { // snow ridges
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3, r = 230 + rng() * 40, h = 40 + rng() * 60, w = 60 + rng() * 60;
      const m = add(new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), ridge)); const [x, z] = ring(r, a); m.position.set(x, h / 2 - 4, z); m.rotation.y = rng() * 3;
    }
    const mast = gradMat('#5a6a7c', '#c0d0de');
    for (let i = 0; i < 9; i++) { // far radio masts and ice spires
      const a = rng() * Math.PI * 2, r = 90 + rng() * 110, h = 24 + rng() * 30, [x, z] = ring(r, a);
      const m = add(new THREE.Mesh(i % 3 ? new THREE.ConeGeometry(3, h, 5) : new THREE.CylinderGeometry(0.6, 0.9, h, 6), mast)); m.position.set(x, h / 2, z);
    }
  } else { // ruins
    halo('rgba(255,170,100,1)', 150, 0.4, 0.09, 290); // low, huge, setting sun
    const hill = gradMat('#2a1c24', horizon);
    for (let i = 0; i < 16; i++) { // dunes / hills
      const a = (i / 16) * Math.PI * 2 + rng() * 0.3, r = 220 + rng() * 40, h = 30 + rng() * 40;
      const m = add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hill));
      m.scale.set(70 + rng() * 50, h, 50 + rng() * 30); const [x, z] = ring(r, a); m.position.set(x, -4, z);
    }
    const stone = gradMat('#1a1216', '#5a3a38');
    for (let i = 0; i < 22; i++) { // broken towers and arches
      const a = rng() * Math.PI * 2, r = 70 + rng() * 120, [x, z] = ring(r, a);
      if (i % 3 === 0) { // arch
        const h = 22 + rng() * 14;
        for (const s of [-1, 1]) { const p = add(new THREE.Mesh(new THREE.BoxGeometry(5, h, 5), stone)); p.position.set(x + Math.cos(a + 1.57) * s * 7, h / 2, z + Math.sin(a + 1.57) * s * 7); }
        const b = add(new THREE.Mesh(new THREE.BoxGeometry(22, 4, 5), stone)); b.position.set(x, h + 1, z); b.rotation.y = -a + 1.57 * 0;
        b.lookAt(cx, h + 1, cz); b.rotateY(Math.PI / 2);
      } else { // jagged tower
        const h = 26 + rng() * 40, rad = 4 + rng() * 4;
        const m = add(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.8, rad, h, 8), stone)); m.position.set(x, h / 2, z);
        for (let k = 0; k < 3; k++) { const c = add(new THREE.Mesh(new THREE.BoxGeometry(rad * 0.7, 4 + rng() * 6, rad * 0.7), stone)); c.position.set(x + (rng() - 0.5) * rad, h + 1, z + (rng() - 0.5) * rad); }
      }
    }
  }
}
