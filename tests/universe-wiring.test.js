import { describe, it, expect } from 'vitest';
import { resolveDay, ghostKeyFor, seedForDay, universeForSeed } from '../src/calendar.js';
import { twistForSeed, weaponForSeed } from '../src/twists.js';

describe('resolveDay', () => {
  it('no params -> today', () => { expect(resolveDay('', 20261203)).toEqual({ seed: 20261203 }); });
  it('?seed= picks that seed', () => { expect(resolveDay('?seed=20261210', 20261203).seed).toBe(20261210); });
  it('garbage seed falls back to today', () => { expect(resolveDay('?seed=abc', 20261203).seed).toBe(20261203); });
  it('day and variant need dev', () => {
    expect(resolveDay('?day=5&variant=dawn', 20261203)).toEqual({ seed: 20261203 });
    expect(resolveDay('?dev&day=5', 20261203).seed).toBe(seedForDay(5));
    expect(resolveDay('?dev&variant=dawn', 20261203).variant).toBe('dawn');
  });
  it('known theme is passed, unknown ignored', () => {
    expect(resolveDay('?theme=city', 20261203).look).toBe('city');
    expect(resolveDay('?theme=lava', 20261203).look).toBeUndefined();
  });
  it('out-of-range dev day is ignored', () => { expect(resolveDay('?dev&day=0', 20261203).seed).toBe(20261203); expect(resolveDay('?dev&day=x', 20261203).seed).toBe(20261203); });
});

describe('ghost key', () => {
  it('keeps the old format for legacy seeds', () => {
    const seed = 20260101, u = universeForSeed(seed);
    expect(u.legacy).toBe(true);
    expect(ghostKeyFor(seed, twistForSeed(seed), weaponForSeed(seed), u.look)).toBe([seed, twistForSeed(seed), weaponForSeed(seed), u.look].join(':'));
  });
});
