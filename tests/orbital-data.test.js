import { describe, it, expect } from 'vitest';
import { LOOK_KEYS, VARIANTS, LOOK_MOODS, moodFor } from '../src/universe-data.js';
import { legacyUniverse, universeForSeed } from '../src/calendar.js';
import { THEMES, themeForSeed } from '../src/level.js';
import { getModel, HUMAN_KITS, CREATURES } from '../src/hostile-models.js';
import { ZONES } from '../src/lore.js';

describe('orbital look data', () => {
  it('is a look with a mood, zone text and >= 3 variants', () => {
    expect(LOOK_KEYS).toContain('orbital');
    expect(Object.keys(VARIANTS.orbital).length).toBeGreaterThanOrEqual(3);
    expect(moodFor({ look: 'orbital', music: {} })).toEqual(LOOK_MOODS.orbital);
    expect(ZONES.orbital.name).toBeTruthy();
  });
  it('has human kits for grunt and sniper and a jellyfish for the rusher', () => {
    expect(Object.keys(HUMAN_KITS.orbital.grunt).length).toBeGreaterThan(1);
    expect(Object.keys(HUMAN_KITS.orbital.sniper).length).toBeGreaterThan(1);
    expect(CREATURES.jellyfish.role).toBe('rusher');
    expect(getModel('orbital', 'rusher', 'jellyfish').kind).toBe('creature');
  });
  it('the dev look override on a pre-launch date returns a playable orbital universe (no crash)', () => {
    const u = legacyUniverse(20250101, 'orbital');
    expect(u.look).toBe('orbital'); expect(u.legacy).toBe(true); expect(u.world).toBeTruthy();
    expect(u.hostiles.rusher.model).toBe('jellyfish');
    for (const r of ['grunt', 'rusher', 'sniper']) { expect(getModel('orbital', r, u.hostiles[r].model)).toBeTruthy(); expect(u.hostiles[r].tagline.length).toBeLessThanOrEqual(70); }
    expect(universeForSeed(20250101, { look: 'orbital' })).toEqual(u);
  });
  it('legacy theme-by-seed never returns orbital (old seeds unchanged)', () => {
    expect(THEMES).not.toContain('orbital');
    for (let s = 20250101; s < 20250101 + 365; s++) expect(themeForSeed(s)).not.toBe('orbital');
  });
});
