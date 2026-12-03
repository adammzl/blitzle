import { describe, it, expect } from 'vitest';
import { VARIANTS, LOOK_KEYS, VARIANT_KEYS, mergeLook } from '../src/universe-data.js';

const ok = (v) => (Number.isInteger(v) && v >= 0 && v <= 0xffffff) || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v));
const isColour = (v) => ok(v);
const colourKeys = ['bg', 'exitColor', 'wallColor', 'floorColor', 'lampColor'];

describe('variants', () => {
  it('every look has >= 3 variants including base', () => {
    for (const l of LOOK_KEYS) { expect(Object.keys(VARIANTS[l]).length).toBeGreaterThanOrEqual(3); expect(VARIANTS[l].base).toBeTruthy(); }
  });
  it('overrides only use allowed keys and valid values', () => {
    for (const l of LOOK_KEYS) for (const [id, v] of Object.entries(VARIANTS[l])) for (const [k, val] of Object.entries(v.overrides)) {
      expect(VARIANT_KEYS, `${l}.${id}.${k}`).toContain(k);
      if (colourKeys.includes(k)) expect(isColour(val), `${l}.${id}.${k}`).toBe(true);
      if (k === 'propDensity') { expect(val).toBeGreaterThanOrEqual(0.6); expect(val).toBeLessThanOrEqual(1.4); }
      if (k === 'fog') { expect(isColour(val[0])).toBe(true); expect(val[1]).toBeGreaterThan(0); expect(val[1]).toBeLessThan(0.1); }
      if (k === 'exposure') { expect(val).toBeGreaterThan(0.8); expect(val).toBeLessThan(2.2); }
      if (k === 'sky') { expect(val).toHaveLength(3); val.forEach((c) => expect(isColour(c)).toBe(true)); }
    }
  });
  it('no two variants of a look are identical', () => {
    for (const l of LOOK_KEYS) { const s = Object.values(VARIANTS[l]).map((v) => JSON.stringify(v.overrides)); expect(new Set(s).size).toBe(s.length); }
  });
  it('mergeLook overlays shallowly and tolerates missing overrides', () => {
    const base = { bg: 1, fog: [2, 0.03], exposure: 1.4 };
    expect(mergeLook(base)).toEqual(base);
    expect(mergeLook(base, { bg: 9 })).toEqual({ bg: 9, fog: [2, 0.03], exposure: 1.4 });
    expect(mergeLook(base, { bg: 9 })).not.toBe(base);
    expect(base.bg).toBe(1);
  });
});

import { LOOK_MOODS, moodFor } from '../src/universe-data.js';
describe('music moods', () => {
  it('no music tweaks returns the look mood unchanged', () => { expect(moodFor({ look: 'city', music: {} })).toEqual(LOOK_MOODS.city); });
  it('key shifts the root in semitones', () => { expect(moodFor({ look: 'city', music: { key: 2 } }).root).toBe(LOOK_MOODS.city.root + 2); });
  it('bpm replaces and is clamped to 60-140', () => {
    expect(moodFor({ look: 'city', music: { bpm: 500 } }).bpm).toBe(140);
    expect(moodFor({ look: 'city', music: { bpm: 10 } }).bpm).toBe(60);
    expect(moodFor({ look: 'city', music: { bpm: 100 } }).bpm).toBe(100);
  });
  it('unknown look falls back to bunker and missing music is fine', () => {
    expect(moodFor({ look: 'nope', music: {} })).toEqual(LOOK_MOODS.bunker);
    expect(moodFor({ look: 'nope' })).toEqual(LOOK_MOODS.bunker);
  });
  it('does not mutate the look mood', () => { const r = LOOK_MOODS.forest.root; moodFor({ look: 'forest', music: { key: 5 } }); expect(LOOK_MOODS.forest.root).toBe(r); });
});
