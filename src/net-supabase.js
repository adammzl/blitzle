// Supabase backend for the net adapter (plain fetch, no SDK). Guests and failures fall back to the local backend, so the game never breaks.
// Sign-in: Google or email magic link through the Supabase Auth REST endpoints. Writes go through the start-run / submit-run edge functions.
import { buildRows, validateHandle } from './net-core.js';

const SESSION_KEY = 'dfps:auth:v1';

// "#access_token=...&refresh_token=...&expires_in=3600" from a magic-link / OAuth redirect -> session or null
export function parseAuthHash(hash, nowMs = Date.now()) {
  try {
    const p = new URLSearchParams(String(hash || '').replace(/^#/, '')), at = p.get('access_token');
    if (!at) return null;
    const exp = Number(p.get('expires_in'));
    return { access_token: at, refresh_token: p.get('refresh_token') || '', expires_at: nowMs + (Number.isFinite(exp) ? exp : 3600) * 1000 };
  } catch { return null; }
}

export function createSupabaseNet({ url, anonKey, fetch: f = (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null), storage, local, now = Date.now }) {
  const base = String(url || '').replace(/\/+$/, '');
  let mem = null, runToken = null;
  const store = storage === undefined ? (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } })() : storage;
  const readSession = () => { try { const raw = store && store.getItem(SESSION_KEY); if (raw) return (mem = JSON.parse(raw)); } catch { /* fall through */ } return mem; };
  const writeSession = (s) => { mem = s; try { if (store) { if (s) store.setItem(SESSION_KEY, JSON.stringify(s)); else store.removeItem(SESSION_KEY); } } catch { /* ignore */ } };
  const live = () => { const s = readSession(); return s && s.access_token && (!s.expires_at || s.expires_at > now()) ? s : null; };
  const headers = (extra = {}) => { const s = live(); return { apikey: anonKey, Authorization: 'Bearer ' + (s ? s.access_token : anonKey), 'Content-Type': 'application/json', ...extra }; };
  const call = async (path, init = {}) => f(base + path, { ...init, headers: headers(init.headers) });
  const userId = async () => { // the signed-in user's id, from the token (cached on the session)
    const s = live(); if (!s) return null; if (s.user_id) return s.user_id;
    const r = await call('/auth/v1/user'); if (!r.ok) return null; const u = await r.json(); writeSession({ ...s, user_id: u.id }); return u.id;
  };
  const myHandle = async () => { try { const id = await userId(); if (!id) return null; const r = await call(`/rest/v1/profiles?id=eq.${id}&select=handle`); const a = r.ok ? await r.json() : []; return a[0]?.handle ?? null; } catch { return null; } };

  const net = {
    name: 'supabase',
    configured: true,
    // ---- auth
    adoptHash(hash) { const s = parseAuthHash(hash, now()); if (s) writeSession(s); return !!s; },
    getSession: () => live(),
    isSignedIn: () => !!live(),
    signOut() { writeSession(null); runToken = null; },
    async signInWithEmail(email) { const r = await call('/auth/v1/otp', { method: 'POST', body: JSON.stringify({ email, create_user: true }) }); return { ok: r.ok }; },
    signInWithGoogle(redirectTo) { return `${base}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo || '')}`; },
    // ---- a run: ask the server for a token when play starts
    async beginRun(day) {
      runToken = null; if (!live()) return false;
      try { const r = await call('/functions/v1/start-run', { method: 'POST', body: JSON.stringify({ day }) }); if (r.ok) { runToken = (await r.json()).token; return true; } if (r.status === 401) writeSession(null); } catch { /* offline */ }
      return false;
    },
    async submitRun(run) {
      const localRes = await local.submitRun(run);                                  // your own history always keeps the run
      if (!run || run.unranked || run.kind !== 'CLEAR' || !live()) return localRes; // guests, dev runs and deaths stay local
      if (!runToken) return { ...localRes, offline: true };
      try {
        const { ghost, ...payload } = run;
        const r = await call('/functions/v1/submit-run', { method: 'POST', body: JSON.stringify({ token: runToken, run: payload, ghost }) });
        runToken = null;
        if (r.status === 401) { writeSession(null); return { ...localRes, needsSignIn: true }; }
        const body = await r.json().catch(() => ({}));
        if (r.ok) return { accepted: !!body.accepted, reason: body.reason, rank: body.rank, of: body.of, best: !!body.best };
        return { accepted: false, reason: body.reason || 'rejected', rejected: true };
      } catch { return { ...localRes, offline: true }; }
    },
    async getLeaderboard(day, limit = 10, { dev = false } = {}) {
      try {
        const r = await call(`/rest/v1/leaderboard_v?day=eq.${day}&order=score.desc,t.asc&limit=${limit}&select=run_id,handle,score,t`);
        if (!r.ok) throw new Error('http ' + r.status);
        const rows = await r.json(), me = await myHandle();
        const res = buildRows(rows, null, { dev, day, limit });
        res.rows = res.rows.map((x) => ({ ...x, you: !!me && x.handle === me })); res.you = res.rows.find((x) => x.you) || null;
        return res;
      } catch { return local.getLeaderboard(day, limit, { dev }); }
    },
    async getProfile() {
      const p = await local.getProfile(), h = live() ? await myHandle() : null;
      return h ? { ...p, handle: h } : p;
    },
    async setHandle(name) {
      const v = validateHandle(name); if (!v.ok) return v;
      if (!live()) return local.setHandle(name);
      try {
        const id = await userId(); if (!id) return local.setHandle(name);
        const r = await call(`/rest/v1/profiles?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ handle: v.value }) });
        if (r.status === 409) return { ok: false, error: 'That name is taken' };
        if (!r.ok) return { ok: false, error: 'Could not save, try again' };
        await local.setHandle(v.value); return { ok: true, value: v.value };
      } catch { return local.setHandle(name); }
    },
    async getGhost(day, which = 'mine') {
      if (which === 'mine') return local.getGhost ? local.getGhost(day, 'mine') : null;
      const rank = which === 'top1' ? 1 : Number(String(which).replace('rank:', ''));
      if (!Number.isInteger(rank) || rank < 1 || rank > 50) return null;
      try {
        const r = await call(`/rest/v1/leaderboard_v?day=eq.${day}&order=score.desc,t.asc&limit=1&offset=${rank - 1}&select=run_id,handle,score`);
        const a = r.ok ? await r.json() : []; if (!a[0]) return null;
        const g = await call(`/rest/v1/ghosts?run_id=eq.${a[0].run_id}&select=data`); const gd = g.ok ? await g.json() : [];
        return gd[0] ? { data: gd[0].data, handle: a[0].handle, score: a[0].score } : null;
      } catch { return null; }
    },
  };
  return net;
}
