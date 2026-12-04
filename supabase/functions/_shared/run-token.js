// Signed run tokens (HMAC-SHA256 via Web Crypto; runs in browsers, node and Deno). Pure: no DOM, no storage.
const enc = new TextEncoder();
const b64 = (buf) => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (str) => { const s = str.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4)); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
const key = (secret, usage) => crypto.subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);

export async function signToken({ user, day, startedAt }, secret) {
  const body = b64(enc.encode(JSON.stringify({ u: user, d: day, s: startedAt })));
  return body + '.' + b64(await crypto.subtle.sign('HMAC', await key(secret, 'sign'), enc.encode(body)));
}

export async function verifyToken(token, secret, { now, day, maxAgeMs = 600000 }) {
  try {
    if (typeof token !== 'string') return { ok: false, reason: 'malformed' };
    const parts = token.split('.'); if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'malformed' };
    const good = await crypto.subtle.verify('HMAC', await key(secret, 'verify'), unb64(parts[1]), enc.encode(parts[0]));
    if (!good) return { ok: false, reason: 'signature' };
    const p = JSON.parse(new TextDecoder().decode(unb64(parts[0])));
    if (p.d !== day) return { ok: false, reason: 'wrong-day' };
    if (!Number.isFinite(p.s) || now - p.s > maxAgeMs) return { ok: false, reason: 'expired' };
    if (p.s > now + 1000) return { ok: false, reason: 'future' };
    return { ok: true, user: p.u, startedAt: p.s };
  } catch { return { ok: false, reason: 'malformed' }; }
}
