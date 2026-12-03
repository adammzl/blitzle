import { describe, it, expect } from 'vitest';
import { LOOK_KEYS, VARIANTS, LOOK_MOODS, moodFor } from '../src/universe-data.js';
import { legacyUniverse, universeForSeed } from '../src/calendar.js';
import { THEMES, themeForSeed } from '../src/level.js';
import { getModel, HUMAN_KITS, CREATURES } from '../src/hostile-models.js';
import { ZONES } from '../src/lore.js';

describe('desert look data', () => {
  it('is a look with a mood, zone text and >= 3 variants', () => {
    expect(LOOK_KEYS).toContain('desert');
    expect(Object.keys(VARIANTS.desert).length).toBeGreaterThanOrEqual(3);
    expect(moodFor({ look: 'desert', music: {} })).toEqual(LOOK_MOODS.desert);
    expect(ZONES.desert.name).toBeTruthy();
  });
  it('has human kits for grunt and sniper and a scorpion for the rusher', () => {
    expect(Object.keys(HUMAN_KITS.desert.grunt).length).toBeGreaterThan(1);
    expect(Object.keys(HUMAN_KITS.desert.sniper).length).toBeGreaterThan(1);
    expect(CREATURES.scorpion.role).toBe('rusher');
    expect(getModel('desert', 'rusher', 'scorpion').kind).toBe('creature');
  });
  it('the dev look override on a pre-launch date returns a playable desert universe (no crash)', () => {
    const u = legacyUniverse(20250101, 'desert');
    expect(u.look).toBe('desert'); expect(u.legacy).toBe(true); expect(u.world).toBeTruthy();
    expect(u.hostiles.rusher.model).toBe('scorpion');
    for (const r of ['grunt', 'rusher', 'sniper']) { expect(getModel('desert', r, u.hostiles[r].model)).toBeTruthy(); expect(u.hostiles[r].tagline.length).toBeLessThanOrEqual(70); }
    expect(universeForSeed(20250101, { look: 'desert' })).toEqual(u);
  });
  it('legacy theme-by-seed never returns desert (old seeds unchanged)', () => {
    expect(THEMES).not.toContain('desert');
    for (let s = 20250101; s < 20250101 + 365; s++) expect(themeForSeed(s)).not.toBe('desert');
  });
});
