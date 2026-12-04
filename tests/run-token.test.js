import { describe, it, expect } from 'vitest';
import { signToken, verifyToken } from '../src/run-token.js';

const SECRET = 'test-secret-not-real', now = 1_800_000_000_000;
describe('run token', () => {
  it('round-trips user, day and start time', async () => {
    const t = await signToken({ user: 'u1', day: 20261204, startedAt: now }, SECRET);
    expect(await verifyToken(t, SECRET, { now: now + 60_000, day: 20261204 })).toEqual({ ok: true, user: 'u1', startedAt: now });
  });
  it('rejects tampering, wrong secret, wrong day and expiry', async () => {
    const t = await signToken({ user: 'u1', day: 20261204, startedAt: now }, SECRET);
    const [p, s] = t.split('.'), forged = Buffer.from(JSON.stringify({ u: 'u2', d: 20261204, s: now })).toString('base64url') + '.' + s;
    expect((await verifyToken(forged, SECRET, { now, day: 20261204 })).ok).toBe(false);
    expect((await verifyToken(p + '.AAAA', SECRET, { now, day: 20261204 })).ok).toBe(false);
    expect((await verifyToken(t, 'other', { now, day: 20261204 })).ok).toBe(false);
    expect((await verifyToken(t, SECRET, { now, day: 20261205 })).reason).toBe('wrong-day');
    expect((await verifyToken(t, SECRET, { now: now + 601_000, day: 20261204 })).reason).toBe('expired');
    expect((await verifyToken(t, SECRET, { now: now - 5000, day: 20261204 })).ok).toBe(false); // from the future
  });
  it('never throws on junk', async () => {
    for (const j of [undefined, null, '', 'abc', 'a.b.c', '.', 42, {}]) expect((await verifyToken(j, SECRET, { now, day: 1 })).ok).toBe(false);
  });
});
