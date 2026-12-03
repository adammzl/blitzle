import { describe, it, expect } from 'vitest';
import { LOOK_KEYS, VARIANTS, LOOK_MOODS, moodFor } from '../src/universe-data.js';
import { legacyUniverse, universeForSeed } from '../src/calendar.js';
import { THEMES, themeForSeed } from '../src/level.js';
import { getModel, HUMAN_KITS, CREATURES } from '../src/hostile-models.js';
import { ZONES } from '../src/lore.js';

describe('frozen look data', () => {
  it('is a look with a mood, zone text and >= 3 variants', () => {
    expect(LOOK_KEYS).toContain('frozen');
    expect(Object.keys(VARIANTS.frozen).length).toBeGreaterThanOrEqual(3);
    expect(moodFor({ look: 'frozen', music: {} })).toEqual(LOOK_MOODS.frozen);
    expect(ZONES.frozen.name).toBeTruthy();
  });
  it('has human kits for grunt and sniper and a bear for the rusher', () => {
    expect(Object.keys(HUMAN_KITS.frozen.grunt).length).toBeGreaterThan(1);
    expect(Object.keys(HUMAN_KITS.frozen.sniper).length).toBeGreaterThan(1);
    expect(CREATURES.bear.role).toBe('rusher');
    expect(getModel('frozen', 'rusher', 'bear').kind).toBe('creature');
  });
  it('the dev look override on a pre-launch date returns a playable frozen universe (no crash)', () => {
    const u = legacyUniverse(20250101, 'frozen');
    expect(u.look).toBe('frozen'); expect(u.legacy).toBe(true); expect(u.world).toBeTruthy();
    expect(u.hostiles.rusher.model).toBe('bear');
    for (const r of ['grunt', 'rusher', 'sniper']) { expect(getModel('frozen', r, u.hostiles[r].model)).toBeTruthy(); expect(u.hostiles[r].tagline.length).toBeLessThanOrEqual(70); }
    expect(universeForSeed(20250101, { look: 'frozen' })).toEqual(u);
  });
  it('legacy theme-by-seed never returns frozen (old seeds unchanged)', () => {
    expect(THEMES).not.toContain('frozen');
    for (let s = 20250101; s < 20250101 + 365; s++) expect(themeForSeed(s)).not.toBe('frozen');
  });
});
