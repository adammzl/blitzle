import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildBear, BEAR_EXTRAS, buildScorpion, SCORPION_EXTRAS, buildJellyfish, JELLYFISH_EXTRAS } from '../src/creatures.js';
import { CREATURES, getModel, checkCreature } from '../src/hostile-models.js';

const box = (o) => new THREE.Box3().setFromObject(o);
const unionOf = (ms) => ms.reduce((b, m) => b.union(box(m)), new THREE.Box3());
const size = (b) => b.getSize(new THREE.Vector3());
const freshState = (o = {}) => ({ moving: false, walkPhase: 0, aware: true, raise: 0, swing: 0, kick: 0, flinch: 0, bob: 0, phase: 0, ...o });

describe('bear model', () => {
  const B = buildBear(); B.root.updateMatrixWorld(true);
  it('is low and within the size limits', () => {
    const s = size(box(B.root));
    expect(s.y).toBeGreaterThanOrEqual(1.0); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4); // width limits the lateral footprint; a quadruped is longer than wide
    expect(s.y).toBeLessThanOrEqual(1.891 * 0.75); // quadruped-low versus a standing grunt
  });
  it('has hit meshes inside the root and a big head zone', () => {
    expect(B.head.length).toBeGreaterThan(0); expect(B.body.length).toBeGreaterThan(0);
    for (const m of [...B.head, ...B.body]) { let p = m, ok = false; while (p) { if (p === B.root) ok = true; p = p.parent; } expect(ok).toBe(true); }
    const hs = size(unionOf(B.head)); expect(Math.max(hs.x, hs.y, hs.z)).toBeGreaterThanOrEqual(0.5);
  });
  it('has four legs and the rig members', () => {
    expect(B.legs).toHaveLength(4);
    for (const k of ['torso', 'headG', 'arm', 'armL', 'flash', 'muzzle']) expect(B[k], k).toBeTruthy();
    expect(typeof B.animate).toBe('function');
  });
  it('animates every state without NaN and stays within 2.6 m, head reachable', () => {
    for (const moving of [false, true]) for (const raise of [0, 0.5, 1]) for (const swing of [0, 1]) for (const kick of [0, 1]) for (const flinch of [0, 1]) {
      const b = buildBear(), e = freshState({ moving, raise, swing, kick, flinch, walkPhase: 1.3 });
      b.animate(e, 0.016, 1000); b.root.updateMatrixWorld(true);
      for (const o of [...b.legs, b.arm, b.armL, b.torso, b.headG]) for (const v of [o.rotation.x, o.rotation.y, o.rotation.z]) expect(Number.isFinite(v)).toBe(true);
      expect(size(box(b.root)).y).toBeLessThanOrEqual(2.6);
      const hb = unionOf(b.head); expect(hb.max.y).toBeLessThanOrEqual(2.6); expect(hb.min.y).toBeGreaterThan(0.2);
    }
  });
  it('rearing raises the head above its resting height', () => {
    const b = buildBear(); b.root.updateMatrixWorld(true); const rest = unionOf(b.head).max.y;
    b.animate(freshState({ raise: 1 }), 0.016, 0); b.root.updateMatrixWorld(true);
    expect(unionOf(b.head).max.y).toBeGreaterThan(rest + 0.2);
  });
});

describe('bear extras', () => {
  const count = (b) => { let n = 0; b.root.traverse((o) => { if (o.isMesh) n++; }); return n; };
  const base = buildBear();
  for (const id of BEAR_EXTRAS) it(`extra ${id} adds meshes and keeps the bear fair`, () => {
    const b = buildBear([id]); b.root.updateMatrixWorld(true);
    expect(count(b)).toBeGreaterThan(count(base));
    const s = size(box(b.root)); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4);
    const hs = size(unionOf(b.head)); expect(Math.max(hs.x, hs.y, hs.z)).toBeGreaterThanOrEqual(0.5);
  });
  it('unknown extras are ignored', () => { expect(count(buildBear(['nope']))).toBe(count(base)); });
});

describe('creature registry', () => {
  it('declares the bear as a large rusher', () => { expect(CREATURES.bear.role).toBe('rusher'); expect(CREATURES.bear.headMin).toBeGreaterThanOrEqual(0.5); });
  it('getModel returns a creature only for a matching role', () => {
    expect(getModel('frozen', 'rusher', 'bear')).toEqual({ kind: 'creature', id: 'bear' });
    expect(getModel('frozen', 'grunt', 'bear').kind).toBe('human');
  });
  it('getModel never throws on unknown input', () => { expect(getModel('nope', 'sniper', 'x').kind).toBe('human'); expect(getModel('bunker', 'grunt').kind).toBe('human'); });
  it('checkCreature flags oversize and tiny heads', () => {
    expect(checkCreature({ height: 3, width: 1, headSize: 0.6, hasHead: true, hasBody: true }, 'bear').length).toBeGreaterThan(0);
    expect(checkCreature({ height: 1.5, width: 1, headSize: 0.3, hasHead: true, hasBody: true }, 'bear').length).toBeGreaterThan(0);
    expect(checkCreature({ height: 1.5, width: 1, headSize: 0.6, hasHead: true, hasBody: true }, 'bear')).toEqual([]);
  });
});

describe('sand scorpion model', () => {
  const B = buildScorpion(); B.root.updateMatrixWorld(true);
  const count = (b) => { let n = 0; b.root.traverse((o) => { if (o.isMesh) n++; }); return n; };
  it('is within the size limits', () => {
    const s = size(box(B.root));
    expect(s.y).toBeGreaterThanOrEqual(1.0); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4);
  });
  it('has eight legs, the rig members and hit meshes with a big head zone', () => {
    expect(B.legs).toHaveLength(8);
    for (const k of ['torso', 'headG', 'arm', 'armL', 'flash', 'muzzle']) expect(B[k], k).toBeTruthy();
    expect(typeof B.animate).toBe('function'); expect(B.head.length).toBeGreaterThan(0); expect(B.body.length).toBeGreaterThan(0);
    for (const m of [...B.head, ...B.body]) { let p = m, ok = false; while (p) { if (p === B.root) ok = true; p = p.parent; } expect(ok).toBe(true); }
    const hs = size(unionOf(B.head)); expect(Math.max(hs.x, hs.y, hs.z)).toBeGreaterThanOrEqual(0.5);
  });
  it('animates every state without NaN and stays within 2.6 m with a reachable head', () => {
    for (const moving of [false, true]) for (const raise of [0, 0.5, 1]) for (const swing of [0, 1]) for (const kick of [0, 1]) for (const flinch of [0, 1]) {
      const b = buildScorpion(), e = freshState({ moving, raise, swing, kick, flinch, walkPhase: 1.3 });
      b.animate(e, 0.016, 1000); b.root.updateMatrixWorld(true);
      for (const o of [...b.legs, b.arm, b.armL, b.torso, b.headG]) for (const v of [o.rotation.x, o.rotation.y, o.rotation.z]) expect(Number.isFinite(v)).toBe(true);
      expect(size(box(b.root)).y).toBeLessThanOrEqual(2.6);
      const hb = unionOf(b.head); expect(hb.max.y).toBeLessThanOrEqual(2.6); expect(hb.min.y).toBeGreaterThan(0.1);
    }
  });
  it('raising lifts the highest point (tail and front)', () => {
    const b = buildScorpion(); b.root.updateMatrixWorld(true); const rest = box(b.root).max.y;
    b.animate(freshState({ raise: 1 }), 0.016, 0); b.root.updateMatrixWorld(true);
    expect(box(b.root).max.y).toBeGreaterThan(rest + 0.1);
  });
  for (const id of SCORPION_EXTRAS) it(`extra ${id} adds meshes and keeps it fair`, () => {
    const b = buildScorpion([id]); b.root.updateMatrixWorld(true);
    expect(count(b)).toBeGreaterThan(count(B));
    const s = size(box(b.root)); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4);
  });
  it('unknown extras are ignored', () => { expect(count(buildScorpion(['nope']))).toBe(count(B)); });
  it('is registered as a rusher creature', () => {
    expect(getModel('desert', 'rusher', 'scorpion')).toEqual({ kind: 'creature', id: 'scorpion' });
    expect(getModel('desert', 'grunt', 'scorpion').kind).toBe('human');
    expect(checkCreature({ height: 1.6, width: 1.2, headSize: 0.6, hasHead: true, hasBody: true }, 'scorpion')).toEqual([]);
    expect(checkCreature({ height: 3, width: 1.2, headSize: 0.6, hasHead: true, hasBody: true }, 'scorpion').length).toBeGreaterThan(0);
  });
});

describe('jellyfish drifter model', () => {
  const B = buildJellyfish(); B.root.updateMatrixWorld(true);
  const count = (b) => { let n = 0; b.root.traverse((o) => { if (o.isMesh) n++; }); return n; };
  it('is within the size limits', () => {
    const s = size(box(B.root));
    expect(s.y).toBeGreaterThanOrEqual(1.0); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4);
  });
  it('hovers: nothing of it touches the floor and the bell is high', () => {
    expect(box(B.root).min.y).toBeGreaterThan(0.1); expect(box(B.root).max.y).toBeGreaterThan(1.8);
  });
  it('has four tentacle clusters, the rig members and hit meshes with a big core zone', () => {
    expect(B.legs).toHaveLength(4);
    for (const k of ['torso', 'headG', 'arm', 'armL', 'flash', 'muzzle']) expect(B[k], k).toBeTruthy();
    expect(typeof B.animate).toBe('function'); expect(B.head.length).toBeGreaterThan(0); expect(B.body.length).toBeGreaterThan(0);
    for (const m of [...B.head, ...B.body]) { let p = m, ok = false; while (p) { if (p === B.root) ok = true; p = p.parent; } expect(ok).toBe(true); }
    const hs = size(unionOf(B.head)); expect(Math.max(hs.x, hs.y, hs.z)).toBeGreaterThanOrEqual(0.5);
  });
  it('the core hangs below the bell so a shot can reach it', () => {
    const dome = unionOf(B.body.filter((m) => m.geometry.type === 'SphereGeometry' && m.geometry.parameters.thetaLength < 3));
    expect(unionOf(B.head).min.y).toBeLessThan(dome.min.y + 0.05);
  });
  it('animates every state without NaN and stays within 2.6 m with a reachable core', () => {
    for (const moving of [false, true]) for (const raise of [0, 0.5, 1]) for (const swing of [0, 1]) for (const kick of [0, 1]) for (const flinch of [0, 1]) {
      const b = buildJellyfish(), e = freshState({ moving, raise, swing, kick, flinch, walkPhase: 1.3 });
      b.animate(e, 0.016, 1000); b.root.updateMatrixWorld(true);
      for (const o of [...b.legs, b.arm, b.armL, b.torso, b.headG]) for (const v of [o.rotation.x, o.rotation.y, o.rotation.z]) expect(Number.isFinite(v)).toBe(true);
      expect(size(box(b.root)).y).toBeLessThanOrEqual(2.6); expect(size(box(b.root)).x).toBeLessThanOrEqual(1.6);
      const hb = unionOf(b.head); expect(hb.max.y).toBeLessThanOrEqual(2.6); expect(hb.min.y).toBeGreaterThan(0.3);
    }
  });
  it('raising lifts the highest point (pulse before the lunge)', () => {
    const b = buildJellyfish(); b.root.updateMatrixWorld(true); const rest = box(b.root).max.y;
    b.animate(freshState({ raise: 1 }), 0.016, 0); b.root.updateMatrixWorld(true);
    expect(box(b.root).max.y).toBeGreaterThan(rest + 0.1);
  });
  for (const id of JELLYFISH_EXTRAS) it(`extra ${id} adds meshes and keeps it fair`, () => {
    const b = buildJellyfish([id]); b.root.updateMatrixWorld(true);
    expect(count(b)).toBeGreaterThan(count(B));
    const s = size(box(b.root)); expect(s.y).toBeLessThanOrEqual(2.6); expect(s.x).toBeLessThanOrEqual(1.6); expect(s.z).toBeLessThanOrEqual(2.4);
  });
  it('unknown extras are ignored', () => { expect(count(buildJellyfish(['nope']))).toBe(count(B)); });
  it('is registered as a rusher creature', () => {
    expect(getModel('orbital', 'rusher', 'jellyfish')).toEqual({ kind: 'creature', id: 'jellyfish' });
    expect(getModel('orbital', 'grunt', 'jellyfish').kind).toBe('human');
    expect(checkCreature({ height: 1.6, width: 1.2, headSize: 0.6, hasHead: true, hasBody: true }, 'jellyfish')).toEqual([]);
    expect(checkCreature({ height: 3, width: 1.2, headSize: 0.6, hasHead: true, hasBody: true }, 'jellyfish').length).toBeGreaterThan(0);
  });
});
