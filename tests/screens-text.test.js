import { describe, it, expect } from 'vitest';
import { rankLine, fmtScore, fmtTime, dayLabel, clampDay } from '../src/screens.js';

describe('screen text helpers', () => {
  it('rankLine words the daily rank, with and without a new best, and tolerates missing data', () => {
    expect(rankLine({ rank: 1, of: 1, best: false })).toBe('RANK #1 of 1 TODAY');
    expect(rankLine({ rank: 3, of: 12, best: true })).toBe('NEW DAILY BEST - RANK #3 of 12');
    expect(rankLine({ accepted: false, reason: 'unranked' })).toBe('DEV RUN - NOT RANKED');
    expect(rankLine({ accepted: false, reason: 'not-clear' })).toBe('CLEAR THE ZONE TO RANK');
    for (const bad of [null, undefined, {}, { rank: NaN, of: 2 }]) expect(rankLine(bad)).toBe('');
  });
  it('fmtScore groups thousands and survives junk', () => { expect(fmtScore(12345)).toBe('12,345'); expect(fmtScore(0)).toBe('0'); expect(fmtScore(NaN)).toBe('0'); expect(fmtScore(undefined)).toBe('0'); });
  it('fmtTime shows one decimal and a dash for junk', () => { expect(fmtTime(41.234)).toBe('41.2 s'); expect(fmtTime(NaN)).toBe('--'); });
  it('dayLabel is human and clampDay keeps the switcher inside the last 30 days', () => {
    expect(dayLabel(20261203)).toMatch(/DEC/i);
    expect(clampDay(20261203, -1, 20261203)).toBe(20261202); expect(clampDay(20261203, 1, 20261203)).toBe(20261203);
    expect(clampDay(20261103, -1, 20261203)).toBe(20261103);
  });
});
