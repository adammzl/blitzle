// Leaderboard and Profile overlays + their pure text helpers. DOM is only touched inside functions (helpers load in node for tests).
// All player-supplied text goes through textContent, never innerHTML.
import { getNet } from './net.js';
import { shiftSeed, prettyDate } from './lore.js';

const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const fmtScore = (n) => Math.round(fin(n)).toLocaleString('en-US');
export const fmtTime = (t) => (Number.isFinite(t) ? t.toFixed(1) + ' s' : '--');
export const dayLabel = (seed) => prettyDate(seed);
export function clampDay(day, dir, today) { const s = shiftSeed(day, dir); return s > today || s < shiftSeed(today, -30) ? day : s; }

export function rankLine(res) {
  if (!res) return '';
  if (res.accepted === false) return res.reason === 'unranked' ? 'DEV RUN - NOT RANKED' : res.reason === 'not-clear' ? 'CLEAR THE ZONE TO RANK' : '';
  if (!Number.isFinite(res.rank) || !Number.isFinite(res.of)) return '';
  return res.best ? `NEW DAILY BEST - RANK #${res.rank} of ${res.of}` : `RANK #${res.rank} of ${res.of} TODAY`;
}

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let onCloseCb = null;

export function closeScreens() {
  for (const id of ['lb', 'prof']) { const n = $(id); if (n) n.classList.add('hidden'); }
  const cb = onCloseCb; onCloseCb = null; if (cb) cb();
}

export async function openLeaderboard(day, { dev = false, today = day, onClose } = {}) {
  closeScreens(); onCloseCb = onClose || null;
  const root = $('lb'); root.classList.remove('hidden');
  let cur = day;
  const draw = async () => {
    $('lbDate').textContent = dayLabel(cur) + (cur === today ? '  -  TODAY' : '');
    $('lbPrev').disabled = clampDay(cur, -1, today) === cur; $('lbNext').disabled = clampDay(cur, 1, today) === cur;
    const body = $('lbBody'); body.textContent = '';
    let res; try { res = await getNet().getLeaderboard(cur, 10, { dev }); } catch { res = { rows: [], you: null }; }
    if (!res.rows.length) { body.appendChild(el('div', 'lbEmpty', 'Be the first today')); return; }
    for (const r of res.rows) {
      const row = el('div', 'lbRow' + (r.you ? ' you' : '') + (r.sample ? ' sample' : ''));
      row.append(el('span', 'rk', '#' + r.rank), el('span', 'nm', r.handle + (r.you ? '  (YOU)' : '')), el('span', 'sc', fmtScore(r.score)), el('span', 'tm', fmtTime(r.t)));
      if (r.sample) row.appendChild(el('i', 'badge', 'SAMPLE'));
      body.appendChild(row);
    }
    if (res.you && !res.rows.some((r) => r.you)) { const row = el('div', 'lbRow you'); row.append(el('span', 'rk', '#' + res.you.rank), el('span', 'nm', res.you.handle + '  (YOU)'), el('span', 'sc', fmtScore(res.you.score)), el('span', 'tm', fmtTime(res.you.t))); body.append(el('div', 'lbGap', '...'), row); }
  };
  $('lbPrev').onclick = () => { cur = clampDay(cur, -1, today); draw(); };
  $('lbNext').onclick = () => { cur = clampDay(cur, 1, today); draw(); };
  $('lbX').onclick = closeScreens;
  await draw();
}

export async function openProfile({ onClose } = {}) {
  closeScreens(); onCloseCb = onClose || null;
  $('prof').classList.remove('hidden');
  const net = getNet();
  let p; try { p = await net.getProfile(); } catch { p = { handle: '', stats: { runs: 0, clears: 0, bestScore: 0, bestDay: 0, streak: 0 }, history: [] }; }
  const inp = $('profName'); inp.value = p.handle; $('profErr').textContent = '';
  $('profSave').onclick = async () => {
    const r = await net.setHandle(inp.value);
    $('profErr').textContent = r.ok ? 'Saved' : r.error; if (r.ok) inp.value = r.value;
  };
  const s = p.stats, grid = $('profStats'); grid.textContent = '';
  for (const [l, v] of [['RUNS', s.runs], ['CLEARS', s.clears], ['BEST', fmtScore(s.bestScore)], ['BEST DAY', s.bestDay ? dayLabel(s.bestDay) : '--'], ['STREAK', s.streak + (s.streak === 1 ? ' day' : ' days')]]) {
    const c = el('div', 'ps'); c.append(el('b', '', String(v)), el('span', '', l)); grid.appendChild(c);
  }
  const strip = $('profDays'); strip.textContent = '';
  if (!p.history.length) strip.appendChild(el('div', 'lbEmpty', 'No runs yet'));
  for (const h of p.history.slice(0, 14)) {
    const row = el('div', 'lbRow' + (h.kind === 'CLEAR' ? '' : ' dead'));
    row.append(el('span', 'nm', dayLabel(h.day)), el('span', 'sc', h.kind === 'CLEAR' ? fmtScore(h.score) : 'DEAD'), el('span', 'tm', fmtTime(h.t)));
    strip.appendChild(row);
  }
  $('profX').onclick = closeScreens;
  drawAuth(net);
}

// sign-in box: only when a shared backend is configured (the local-only build never shows it)
function drawAuth(net) {
  const box = $('profAuth'); if (!net.configured) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const signed = net.isSignedIn(), msg = $('profAuthMsg'); msg.textContent = '';
  $('profWho').textContent = signed ? 'SIGNED IN - YOUR RUNS ARE RANKED' : 'GUEST - SIGN IN TO GET RANKED';
  for (const id of ['profEmail', 'profMagic', 'profGoogle']) $(id).classList.toggle('hidden', signed);
  $('profOut').classList.toggle('hidden', !signed);
  $('profMagic').onclick = async () => {
    const email = $('profEmail').value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Enter a valid email'; return; }
    msg.textContent = 'Sending...'; try { const r = await net.signInWithEmail(email); msg.textContent = r.ok ? 'Check your email for the link' : 'Could not send, try again'; } catch { msg.textContent = 'Could not reach the server'; }
  };
  $('profGoogle').onclick = () => { location.href = net.signInWithGoogle(location.origin + location.pathname); };
  $('profOut').onclick = () => { net.signOut(); drawAuth(net); };
}
