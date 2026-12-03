import { describe, it, expect } from 'vitest';
import { UNIVERSES, LOOK_KEYS, VARIANTS } from '../src/universe-data.js';
import { HUMAN_KITS, EXTRA_IDS, CREATURES, getModel } from '../src/hostile-models.js';
import { BEAR_EXTRAS, SCORPION_EXTRAS, JELLYFISH_EXTRAS } from '../src/creatures.js';
import { TWISTS, WEAPONS } from '../src/twists.js';

const N = UNIVERSES.length, at = (i) => UNIVERSES[((i % N) + N) % N], ROLES = ['grunt', 'rusher', 'sniper'];
const count = (f) => { const m = {}; UNIVERSES.forEach((u) => { const k = f(u); m[k] = (m[k] || 0) + 1; }); return m; };

describe('universe calendar content', () => {
  it('has 90 records with valid look, variant and models', () => {
    expect(N).toBe(90);
    for (const u of UNIVERSES) {
      expect(LOOK_KEYS).toContain(u.look); expect(VARIANTS[u.look][u.variant], `${u.world} variant`).toBeTruthy();
      for (const r of ROLES) {
        const h = u.hostiles[r], m = getModel(u.look, r, h.model);
        if (u.look === 'frozen' && r === 'rusher') { expect(m).toEqual({ kind: 'creature', id: 'bear' }); h.extras.forEach((x) => expect(BEAR_EXTRAS).toContain(x)); }
        else if (u.look === 'orbital' && r === 'rusher') { expect(m).toEqual({ kind: 'creature', id: 'jellyfish' }); h.extras.forEach((x) => expect(JELLYFISH_EXTRAS).toContain(x)); }
        else if (u.look === 'desert' && r === 'rusher') { expect(m).toEqual({ kind: 'creature', id: 'scorpion' }); h.extras.forEach((x) => expect(SCORPION_EXTRAS).toContain(x)); }
        else { expect(m.kind, `${u.world} ${r} ${h.model}`).toBe('human'); expect(HUMAN_KITS[u.look][r][h.model], `${u.world} ${r} model ${h.model}`).toBeTruthy(); h.extras.forEach((x) => expect(EXTRA_IDS).toContain(x)); }
        expect(h.name.length).toBeGreaterThan(0); expect(h.tagline.length, h.name).toBeLessThanOrEqual(70);
      }
      for (const c of Object.values(u.planet).filter((v) => typeof v === 'string')) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
      if (u.music.bpm !== undefined) { expect(u.music.bpm).toBeGreaterThanOrEqual(60); expect(u.music.bpm).toBeLessThanOrEqual(140); }
    }
  });
  it('world names are unique and non-empty', () => {
    const names = UNIVERSES.map((u) => u.world); expect(names.every((n) => n.trim())).toBe(true); expect(new Set(names).size).toBe(N);
  });
  it('no identical look+variant within 3 days and no look more than 2 days in a row (cyclic)', () => {
    for (let i = 0; i < N; i++) {
      const a = at(i), b = at(i + 1), c = at(i + 2);
      expect(new Set([a, b, c].map((u) => u.look + u.variant)).size, `day ${i + 1}`).toBe(3);
      expect(a.look === b.look && b.look === c.look, `day ${i + 1}`).toBe(false);
    }
  });
  it('twist differs from the previous day (cyclic); every twist and weapon is used at least 6 times', () => {
    for (let i = 0; i < N; i++) expect(at(i).twist).not.toBe(at(i - 1).twist);
    const tw = count((u) => u.twist), wp = count((u) => u.weapon);
    for (const k of Object.keys(TWISTS)) expect(tw[k] || 0, k).toBeGreaterThanOrEqual(6);
    for (const k of Object.keys(WEAPONS)) expect(wp[k] || 0, k).toBeGreaterThanOrEqual(6);
    for (const u of UNIVERSES) { expect(TWISTS[u.twist]).toBeTruthy(); expect(WEAPONS[u.weapon]).toBeTruthy(); }
  });
  it('every look appears at least 12 times', () => { const c = count((u) => u.look); for (const l of LOOK_KEYS) expect(c[l], l).toBeGreaterThanOrEqual(12); });
  it('frozen, desert and orbital appear 12-18 times each, never twice in a row, with bear, scorpion and jellyfish rushers', () => {
    for (const [look, id] of [['frozen', 'bear'], ['desert', 'scorpion'], ['orbital', 'jellyfish']]) {
      const z = UNIVERSES.filter((u) => u.look === look); expect(z.length, look).toBeGreaterThanOrEqual(12); expect(z.length, look).toBeLessThanOrEqual(18);
      for (let i = 0; i < N; i++) expect(at(i).look === look && at(i + 1).look === look).toBe(false);
      for (const u of z) expect(u.hostiles.rusher.model).toBe(id);
      expect(CREATURES[id].role).toBe('rusher');
    }
    for (const u of UNIVERSES.filter((x) => x.look === 'orbital')) { expect(u.hostiles.grunt.model).toMatch(/^(default|crew)$/); expect(u.hostiles.sniper.model).toMatch(/^(default|airlock)$/); }
    for (const u of UNIVERSES.filter((x) => x.look === 'desert')) { expect(u.hostiles.grunt.model).toMatch(/^(default|nomad)$/); expect(u.hostiles.sniper.model).toMatch(/^(default|dunewatch)$/); }
  });
  it('days 1-4 keep the original four worlds and hostiles', () => {
    expect(UNIVERSES.slice(0, 4).map((u) => u.hostiles.grunt.name)).toEqual(['VAULT GUARD', 'ASH TROOPER', 'SYNDICATE ENFORCER', 'OUTPOST RANGER']);
    expect(UNIVERSES.slice(0, 4).every((u) => u.variant === 'base')).toBe(true);
  });
  it('hostile names are unique within a day and across consecutive days; legacy world names open the calendar', () => {
    for (let i = 0; i < N; i++) {
      const a = ROLES.map((r) => at(i).hostiles[r].name), b = ROLES.map((r) => at(i + 1).hostiles[r].name);
      expect(new Set([...a, ...b]).size, `days ${i + 1}-${i + 2}`).toBe(6);
    }
    expect(UNIVERSES.slice(0, 4).map((u) => u.world)).toEqual(['KESSARA-9', 'EMBER REACH', 'NEON WARD-7', 'PINE HOLLOW']);
  });
  it('same look and role never repeat model+extras within 7 days', () => {
    for (const r of ROLES) for (let i = 0; i < N; i++) for (let j = i + 1; j < i + 7; j++) {
      const a = at(i), b = at(j); if (a.look !== b.look) continue;
      const k = (u) => u.hostiles[r].model + '|' + [...u.hostiles[r].extras].sort().join(',');
      expect(k(a), `${r} days ${i + 1}/${j + 1}`).not.toBe(k(b));
    }
  });
});
