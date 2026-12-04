// In-process fake of the Supabase endpoints the adapter uses, backed by the REAL handlers (src/handlers.js) and a fake database.
import { handleStartRun, handleSubmitRun } from '../src/handlers.js';
import { levelFacts } from '../src/level-facts.js';

export const ANON = 'anon-key-for-tests', SECRET = 'mock-run-secret';

export function createMock({ now = Date.UTC(2026, 11, 4, 12, 0, 0) } = {}) {
  const m = { now, runs: new Map(), ghosts: new Map(), handles: new Map(), tokens: new Set(), calls: [], down: false, status: {} };
  const db = {
    async getBest(user, day) { return m.runs.get(user + ':' + day) || null; },
    async tokenUsed(user, startedAt) { return m.tokens.has(user + ':' + startedAt); },
    async saveRun(row) { const id = 'run-' + (m.runs.size + 1); m.runs.set(row.user_id + ':' + row.day, { ...row, id }); m.tokens.add(row.user_id + ':' + row.started_at); return id; },
    async saveGhost(id, g) { m.ghosts.set(id, g); },
    async standing(day, score) { const all = [...m.runs.values()].filter((r) => r.day === day); return { rank: 1 + all.filter((r) => r.score > score).length, of: Math.max(1, all.length) }; },
  };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const userOf = (req) => { const a = (req.headers.Authorization || '').replace('Bearer ', ''); return a.startsWith('tok-') ? a.slice(4) : null; };
  m.user = (id, handle = 'RUNNER-0001') => { m.handles.set(id, handle); return 'tok-' + id; };

  m.fetch = async (url, init = {}) => {
    const u = new URL(url), path = u.pathname, q = u.searchParams, method = init.method || 'GET', req = { headers: init.headers || {} };
    m.calls.push(method + ' ' + path);
    if (m.down) throw new TypeError('fetch failed');
    if (m.status[path]) return json(m.status[path], { reason: 'forced' });
    const user = userOf(req), body = init.body ? JSON.parse(init.body) : null;
    if (path === '/auth/v1/user') return user ? json(200, { id: user }) : json(401, {});
    if (path === '/auth/v1/otp') return json(200, {});
    if (path === '/functions/v1/start-run') { const r = await handleStartRun({ user, day: body && body.day, now: m.now }, { secret: SECRET }); return json(r.status, r.body); }
    if (path === '/functions/v1/submit-run') { const r = await handleSubmitRun({ user, body, now: m.now }, { secret: SECRET, db, levelFor: levelFacts }); return json(r.status, r.body); }
    const eq = (k) => (q.get(k) || '').replace('eq.', '');
    if (path === '/rest/v1/leaderboard_v') {
      const rows = [...m.runs.values()].filter((r) => String(r.day) === eq('day')).sort((a, b) => b.score - a.score || a.t - b.t)
        .map((r) => ({ run_id: r.id, handle: m.handles.get(r.user_id) || 'X', score: r.score, t: r.t }));
      const off = Number(q.get('offset') || 0), lim = Number(q.get('limit') || 10); return json(200, rows.slice(off, off + lim));
    }
    if (path === '/rest/v1/ghosts') { const g = m.ghosts.get(eq('run_id')); return json(200, g ? [{ data: g }] : []); }
    if (path === '/rest/v1/profiles') {
      if (!user) return json(401, {}); const id = eq('id');
      if (method === 'GET') return json(200, m.handles.has(id) ? [{ handle: m.handles.get(id) }] : []);
      if (method === 'PATCH') { if ([...m.handles].some(([k, h]) => k !== id && h === body.handle)) return json(409, {}); m.handles.set(id, body.handle); return json(204, null); }
    }
    return json(404, {});
  };
  return m;
}
