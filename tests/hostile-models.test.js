import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildHuman, PARTS, EXTRAS } from '../src/characters.js';
import { HUMAN_KITS, EXTRA_IDS, getKit, MODEL_LIMITS, checkModel } from '../src/hostile-models.js';
import { LOOK_KEYS } from '../src/universe-data.js';

// Baselines measured from the original buildHuman (before kits) on 2026-12-03.
const BASE = {
  grunt:  { weapon: 'gun',   H: 1.891, W: 0.945, head: [0.410, 0.414, 0.400], cloth: 0xe8832a },
  rusher: { weapon: 'club',  H: 1.990, W: 1.044, head: [0.410, 0.457, 0.351], cloth: 0xd83a3a },
  sniper: { weapon: 'rifle', H: 2.450, W: 0.945, head: [0.430, 0.430, 0.430], cloth: 0x3a9ae0 },
};
const ROLES = Object.keys(BASE);
const V = THREE.Vector3;

function measure(h) {
  h.root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(h.root).getSize(new V());
  const hb = new THREE.Box3(); h.head.forEach((m) => hb.expandByObject(m)); const hs = hb.getSize(new V());
  return { height: s.y, width: s.x, head: hs, headSize: Math.max(hs.x, hs.y, hs.z), hasHead: h.head.length > 0, hasBody: h.body.length > 0 };
}
const meshCount = (h) => { let n = 0; h.root.traverse((o) => { if (o.isMesh) n++; }); return n; };
const hasColour = (h, hex) => { let ok = false; h.root.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.getHex() === hex) ok = true; }); return ok; };
const near = (a, b, tol) => Math.abs(a - b) <= b * tol;

describe('default hostiles are unchanged', () => {
  for (const role of ROLES) it(`${role}: no-kit build matches the original baseline within 1%`, () => {
    const m = measure(buildHuman(role, BASE[role].weapon)), B = BASE[role];
    expect(near(m.height, B.H, 0.01)).toBe(true); expect(near(m.width, B.W, 0.01)).toBe(true);
    B.head.forEach((v, i) => expect(near([m.head.x, m.head.y, m.head.z][i], v, 0.01)).toBe(true));
  });
});

describe('every kit and extra is a fair, playable model', () => {
  for (const look of LOOK_KEYS) for (const role of ROLES) for (const [kitId, kit] of Object.entries(HUMAN_KITS[look][role])) {
    for (const extras of [[], ...EXTRA_IDS.map((e) => [e]), EXTRA_IDS]) {
      it(`${look}/${role}/${kitId} + [${extras.join(',') || '-'}]`, () => {
        const h = buildHuman(role, BASE[role].weapon, kit, extras), m = measure(h), B = BASE[role];
        expect(checkModel(m, role)).toEqual([]);
        expect(near(m.height, B.H, 0.05)).toBe(true);
        expect(m.headSize).toBeGreaterThanOrEqual(0.41);
        B.head.forEach((v, i) => expect([m.head.x, m.head.y, m.head.z][i]).toBeGreaterThanOrEqual(v * 0.99));
        expect(h.headG.position.toArray()).toEqual([0, 0.7, 0]);
        expect(hasColour(h, B.cloth)).toBe(true);
      });
    }
  }
});

describe('models really differ', () => {
  for (const role of ROLES) it(`${role}: each look has its own flavoured kit and adds meshes over the default`, () => {
    const humanLooks = LOOK_KEYS.filter((l) => !(['frozen', 'desert', 'orbital'].includes(l) && role === 'rusher')); // the frozen rusher is the bear (a creature)
    const flav = humanLooks.map((l) => { const k = Object.keys(HUMAN_KITS[l][role]).find((id) => id !== 'default'); return { l, k, spec: HUMAN_KITS[l][role][k] }; });
    for (const f of flav) expect(f.k).toBeTruthy();
    const json = flav.map((f) => JSON.stringify(f.spec)); expect(new Set(json).size).toBe(humanLooks.length);
    const base = meshCount(buildHuman(role, BASE[role].weapon));
    for (const f of flav) expect(meshCount(buildHuman(role, BASE[role].weapon, f.spec))).toBeGreaterThan(base);
  });
  it('every part and extra id used by a kit exists in the registries', () => {
    for (const l of LOOK_KEYS) for (const r of ROLES) for (const k of Object.values(HUMAN_KITS[l][r])) for (const key of ['head', 'shoulders', 'back', 'front']) if (k[key]) expect(PARTS[key][k[key]], `${key}:${k[key]}`).toBeTypeOf('function');
    for (const e of EXTRA_IDS) expect(EXTRAS[e], e).toBeTypeOf('function');
  });
});

describe('getKit', () => {
  it('returns the plain default kit for default and unknown ids, never throws', () => {
    expect(getKit('bunker', 'grunt')).toEqual(HUMAN_KITS.bunker.grunt.default);
    expect(getKit('nope', 'grunt', 'nope')).toEqual(HUMAN_KITS.bunker.grunt.default);
    expect(getKit('city', 'nonrole', 'x')).toEqual({});
  });
  it('finds a flavoured kit by id', () => {
    const id = Object.keys(HUMAN_KITS.city.rusher).find((k) => k !== 'default');
    expect(getKit('city', 'rusher', id)).toEqual(HUMAN_KITS.city.rusher[id]);
  });
});

describe('checkModel', () => {
  const ok = { height: 1.9, width: 1.0, headSize: 0.42, hasHead: true, hasBody: true };
  it('accepts a normal model', () => expect(checkModel(ok, 'grunt')).toEqual([]));
  it('flags too tall, too short, too wide, tiny head, no head, no body', () => {
    expect(checkModel({ ...ok, height: MODEL_LIMITS.height[1] + 0.1 }, 'grunt').length).toBe(1);
    expect(checkModel({ ...ok, height: MODEL_LIMITS.height[0] - 0.1 }, 'grunt').length).toBe(1);
    expect(checkModel({ ...ok, width: MODEL_LIMITS.width + 0.1 }, 'grunt').length).toBe(1);
    expect(checkModel({ ...ok, headSize: 0.2 }, 'grunt').length).toBe(1);
    expect(checkModel({ ...ok, hasHead: false }, 'grunt').length).toBe(1);
    expect(checkModel({ ...ok, hasBody: false }, 'grunt').length).toBe(1);
  });
});
