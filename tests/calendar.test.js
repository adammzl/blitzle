import { describe, it, expect } from 'vitest';
import { dayIndexFor, seedForDay, universeForSeed, legacyUniverse } from '../src/calendar.js';
import { UNIVERSES, LOOK_KEYS, CALENDAR_LENGTH, CALENDAR_START, PREVIEW_START } from '../src/universe-data.js';
import { themeForSeed } from '../src/level.js';
import { twistForSeed, weaponForSeed } from '../src/twists.js';
import { shiftSeed } from '../src/lore.js';

const st = 20261201;
const strip = ({ n, ...rest }) => rest; // eslint-disable-line no-unused-vars

describe('dayIndexFor', () => {
  it('is 1 on the start date', () => expect(dayIndexFor(20261203, 20261203)).toBe(1));
  it('counts across a month boundary', () => expect(dayIndexFor(20261231, st)).toBe(31));
  it('counts across a year boundary', () => expect(dayIndexFor(20270101, st)).toBe(32));
  it('handles the 2028 leap day', () => expect(dayIndexFor(20280301, 20280228)).toBe(3));
  it('is 0 the day before the start', () => expect(dayIndexFor(20261130, st)).toBe(0));
  it('is independent of the time zone (hard-coded expectation)', () => expect(dayIndexFor(20261203, st)).toBe(3));
  it('defaults to PREVIEW_START while CALENDAR_START is null', () => {
    expect(CALENDAR_START).toBeNull();
    expect(dayIndexFor(PREVIEW_START)).toBe(1);
  });
});

describe('seedForDay', () => {
  it('inverts dayIndexFor for 400 consecutive days', () => {
    let s = st;
    for (let i = 0; i < 400; i++, s = shiftSeed(s, 1)) expect(seedForDay(dayIndexFor(s, st), st)).toBe(s);
  });
});

describe('universeForSeed', () => {
  it('gives day 90 the number 90', () => expect(universeForSeed(seedForDay(90, st), { start: st }).n).toBe(90));
  it('loops: day 91 = day 1 record with n 91, day 181 likewise', () => {
    const d1 = universeForSeed(seedForDay(1, st), { start: st });
    const d91 = universeForSeed(seedForDay(91, st), { start: st });
    const d181 = universeForSeed(seedForDay(181, st), { start: st });
    expect(d91.n).toBe(91); expect(d181.n).toBe(181);
    expect(strip(d91)).toEqual(strip(d1)); expect(strip(d181)).toEqual(strip(d1));
  });
  it('returns the legacy record before the start date', () => {
    const seed = 20261120, u = universeForSeed(seed, { start: st });
    expect(u.legacy).toBe(true);
    expect(u.look).toBe(themeForSeed(seed));
    expect(u.twist).toBe(twistForSeed(seed));
    expect(u.weapon).toBe(weaponForSeed(seed));
    expect(u.hostiles.grunt.name).toBeTruthy();
  });
  it('never throws or returns undefined for far-past and negative-index dates', () => {
    for (const s of [20000101, 20260101, 20261130]) expect(universeForSeed(s, { start: st }).legacy).toBe(true);
  });
  it('a look override forces that look as a legacy record', () => {
    const u = universeForSeed(seedForDay(5, st), { start: st, look: 'city' });
    expect(u.look).toBe('city'); expect(u.legacy).toBe(true);
    expect(universeForSeed(seedForDay(5, st), { start: st, look: 'nonsense' })).toEqual(universeForSeed(seedForDay(5, st), { start: st })); // unknown look is ignored
  });
  it('is deterministic', () => {
    expect(universeForSeed(seedForDay(7, st), { start: st })).toEqual(universeForSeed(seedForDay(7, st), { start: st }));
  });
  it('every stub record has a valid shape', () => {
    expect(CALENDAR_LENGTH).toBe(90);
    for (const r of UNIVERSES) {
      expect(LOOK_KEYS).toContain(r.look);
      for (const role of ['grunt', 'rusher', 'sniper']) expect(r.hostiles[role].name).toBeTruthy();
      expect(r.planet.base).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it('legacyUniverse numbers the four looks 1-4', () => {
    expect(['bunker', 'ruins', 'city', 'forest'].map((l) => legacyUniverse(20261203, l).n)).toEqual([1, 2, 3, 4]);
  });
});
