import { describe, it, expect } from 'vitest';
import { validateHandle, defaultHandle, rankOf, streakOf, prevDay, profileStats, sampleRivals, buildRows } from '../src/net-core.js';

describe('handles', () => {
  it('accepts plain names and trims / collapses whitespace', () => {
    expect(validateHandle('  Ada   Byron ')).toEqual({ ok: true, value: 'Ada Byron' });
    expect(validateHandle('run_er-9').ok).toBe(true);
  });
  it('rejects too short, too long, odd characters, markup and whitespace-only', () => {
    for (const s of ['', '  ', 'ab', 'a'.repeat(17), '<img onerror=x>', 'name!', 'émoji😀', null, undefined, 42]) { const r = validateHandle(s); expect(r.ok, String(s)).toBe(false); expect(r.error).toBeTruthy(); }
  });
  it('rejects blocklisted words in any case', () => { expect(validateHandle('xxFUCKxx').ok).toBe(false); expect(validateHandle('Nazi Boy').ok).toBe(false); });
  it('default handle is RUNNER- plus four digits and valid', () => {
    const h = defaultHandle(() => 0.5); expect(h).toMatch(/^RUNNER-\d{4}$/); expect(validateHandle(h).ok).toBe(true);
  });
});

describe('rank', () => {
  it('counts strictly higher scores; ties share the rank; of includes you', () => {
    expect(rankOf([], 500)).toEqual({ rank: 1, of: 1 });
    expect(rankOf([{ score: 900 }, { score: 500 }, { score: 100 }], 500)).toEqual({ rank: 2, of: 4 });
    expect(rankOf([{ score: 500 }, { score: 500 }], 500)).toEqual({ rank: 1, of: 3 });
  });
});

describe('days and streaks', () => {
  it('prevDay crosses month and year boundaries', () => { expect(prevDay(20270101)).toBe(20261231); expect(prevDay(20260301)).toBe(20260228); expect(prevDay(20240301)).toBe(20240229); });
  it('streak counts consecutive days ending today or yesterday', () => {
    expect(streakOf([20261203, 20261202, 20261201], 20261203)).toBe(3);
    expect(streakOf([20261202, 20261201], 20261203)).toBe(2);
    expect(streakOf([20261130], 20261203)).toBe(0);
    expect(streakOf([20261203, 20261201], 20261203)).toBe(1);
    expect(streakOf([20270101, 20261231, 20261230], 20270101)).toBe(3);
    expect(streakOf([], 20261203)).toBe(0);
  });
});

describe('profile stats', () => {
  it('summarises runs, clears and best; a death counts as played, not as a clear', () => {
    const h = [{ day: 20261201, score: 500, kind: 'CLEAR' }, { day: 20261202, score: 90, kind: 'DEAD' }, { day: 20261203, score: 700, kind: 'CLEAR' }];
    expect(profileStats(h, 20261203)).toEqual({ runs: 3, clears: 2, bestScore: 700, bestDay: 20261203, streak: 3 });
    expect(profileStats([], 20261203)).toEqual({ runs: 0, clears: 0, bestScore: 0, bestDay: 0, streak: 0 });
  });
});

describe('sample rivals and rows', () => {
  it('sample rivals are deterministic, flagged and plausible', () => {
    const a = sampleRivals(20261203), b = sampleRivals(20261203);
    expect(a).toEqual(b); expect(a).toHaveLength(8); expect(a.every((r) => r.sample === true && validateHandle(r.handle).ok && r.score > 0)).toBe(true);
    expect(sampleRivals(20261204)).not.toEqual(a);
  });
  const entries = [{ handle: 'AAA', score: 900, t: 40 }, { handle: 'BBB', score: 500, t: 50 }];
  it('builds ranked rows, highlights you, adds samples only in dev', () => {
    const r = buildRows(entries, { handle: 'ME1', score: 700, t: 45 }, { dev: false, day: 20261203 });
    expect(r.rows.map((x) => x.handle)).toEqual(['AAA', 'ME1', 'BBB']); expect(r.rows.map((x) => x.rank)).toEqual([1, 2, 3]);
    expect(r.rows[1].you).toBe(true); expect(r.you.rank).toBe(2); expect(r.rows.some((x) => x.sample)).toBe(false);
    const d = buildRows(entries, null, { dev: true, day: 20261203 }); expect(d.rows.some((x) => x.sample)).toBe(true); expect(d.you).toBeNull();
  });
  it('caps to the limit but still reports your rank when cut off; empty is fine', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ handle: 'P' + i + 'xx', score: 1000 - i, t: 30 }));
    const r = buildRows(many, { handle: 'ME1', score: 10, t: 70 }, { limit: 10, day: 1 });
    expect(r.rows).toHaveLength(10); expect(r.you.rank).toBe(21); expect(buildRows([], null, {}).rows).toEqual([]);
  });
});
