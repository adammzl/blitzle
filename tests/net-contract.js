// Shared contract every net backend must satisfy. Usage: runContract('local', () => createLocalNet(memStorage()))
import { describe, it, expect } from 'vitest';
import { validateHandle } from '../src/net-core.js';

const run = (o = {}) => ({ day: 20261203, score: 1000, t: 40, kills: 10, total: 12, hp: 80, headshots: 3, kind: 'CLEAR', universe: 5, twist: 'sprint', weapon: 'pistol', look: 'frozen', ...o });

export function runContract(name, make) {
  describe(`net contract: ${name}`, () => {
    it('has a name and the four methods', () => {
      const n = make(); expect(n.name).toBeTruthy();
      for (const m of ['submitRun', 'getLeaderboard', 'getProfile', 'setHandle', 'getGhost']) expect(typeof n[m]).toBe('function');
    });
    it('accepts a clear and ranks you #1 of 1', async () => {
      const n = make(), r = await n.submitRun(run());
      expect(r).toMatchObject({ accepted: true, rank: 1, of: 1, best: true });
      const lb = await n.getLeaderboard(20261203); expect(lb.rows).toHaveLength(1); expect(lb.you.rank).toBe(1); expect(lb.rows[0].you).toBe(true);
    });
    it('keeps one best per day: a worse rerun does not replace it, a tie keeps the earlier, a better one does', async () => {
      const n = make(); await n.submitRun(run({ score: 1000, t: 40 }));
      expect((await n.submitRun(run({ score: 900 }))).best).toBe(false);
      expect((await n.submitRun(run({ score: 1000, t: 30 }))).best).toBe(false);
      expect((await n.getLeaderboard(20261203)).rows[0]).toMatchObject({ score: 1000, t: 40 });
      expect((await n.submitRun(run({ score: 1500, t: 35 }))).best).toBe(true);
      expect((await n.getLeaderboard(20261203)).rows).toHaveLength(1); expect((await n.getLeaderboard(20261203)).rows[0].score).toBe(1500);
    });
    it('records a death in history but keeps it off the board', async () => {
      const n = make(), r = await n.submitRun(run({ kind: 'DEAD', score: 90 }));
      expect(r.accepted).toBe(false); expect(r.reason).toBe('not-clear');
      expect((await n.getLeaderboard(20261203)).rows).toHaveLength(0);
      const p = await n.getProfile(); expect(p.history.some((h) => h.kind === 'DEAD')).toBe(true); expect(p.stats.runs).toBe(1); expect(p.stats.clears).toBe(0);
    });
    it('a death never overwrites a clear in history', async () => {
      const n = make(); await n.submitRun(run()); await n.submitRun(run({ kind: 'DEAD', score: 90 }));
      const p = await n.getProfile(); expect(p.history).toHaveLength(1); expect(p.history[0].kind).toBe('CLEAR');
    });
    it('refuses unranked (dev-override) runs and garbage', async () => {
      const n = make();
      expect(await n.submitRun(run({ unranked: true }))).toMatchObject({ accepted: false, reason: 'unranked' });
      for (const bad of [null, {}, run({ score: NaN }), run({ day: 'x' }), run({ score: -5 })]) expect((await n.submitRun(bad)).accepted).toBe(false);
      expect((await n.getProfile()).stats.runs).toBe(0);
    });
    it('empty days and unknown days are fine', async () => {
      const n = make(); expect(await n.getLeaderboard(20300101)).toEqual({ rows: [], you: null });
    });
    it('setHandle validates, persists and shows on your row', async () => {
      const n = make(); expect((await n.setHandle('x')).ok).toBe(false); expect((await n.setHandle('<b>hi</b>')).ok).toBe(false);
      expect(await n.setHandle('  Ada  L ')).toEqual({ ok: true, value: 'Ada L' });
      expect((await n.getProfile()).handle).toBe('Ada L');
      await n.submitRun(run()); expect((await n.getLeaderboard(20261203)).rows[0].handle).toBe('Ada L');
    });
    it('the default handle is valid and stable', async () => {
      const n = make(), a = (await n.getProfile()).handle; expect(validateHandle(a).ok).toBe(true); expect((await n.getProfile()).handle).toBe(a);
    });
    it('getGhost returns null for unknown days, junk and ranks nobody holds', async () => {
      const n = make();
      for (const w of ['mine', 'top1', 'rank:2', 'rank:zz', 'nope']) expect(await n.getGhost(20300101, w), w).toBeNull();
    });
  });
}
