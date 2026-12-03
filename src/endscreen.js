// End screen: pure helpers (perfStrip, buildShareText) + the DOM controller (showEnd / hideEnd).
// DOM is only touched inside functions, so the pure helpers load in node for tests.
const FULL = '🟩', EMPTY = '⬛';
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

export function perfStrip(r) {
  const k = r.total > 0 ? r.kills / r.total : 0;
  return [fin(r.timeP) >= 60, fin(r.hpP) >= 60, fin(r.accP) >= 60, fin(r.ammoP) >= 60, k >= 0.6].map((b) => (b ? FULL : EMPTY)).join('');
}

export function buildShareText(r) {
  return [`DAILY FPS #${r.universe.n} ${r.universe.world}`, `${r.kind} ${Math.round(fin(r.score))} pts  ${fin(r.t).toFixed(1)}s`, perfStrip(r)].join('\n');
}

const $ = (id) => document.getElementById(id);
let raf = 0;

export function setEndRank(text) { const n = $('eRank'); if (n) n.textContent = text || ''; }

export function showEnd(r, { onRetry, onMenu, onBoard }) {
  cancelAnimationFrame(raf);
  const clear = r.kind === 'CLEAR';
  $('eKind').textContent = r.kind; $('eKind').className = 'hl ' + (clear ? 'ok' : 'bad');
  $('eBanner').textContent = r.flawless ? 'FLAWLESS' : r.newBest ? 'NEW BEST' : '';
  $('eWorld').textContent = `UNIVERSE ${r.universe.n}  -  ${r.universe.world}`;
  const total = r.total > 0 ? r.total : 0;
  const rows = [
    ['TIME', fin(r.timeP), `${fin(r.t).toFixed(1)} s`],
    ['HEALTH', fin(r.hpP), `${fin(r.hp)}`],
    ['ACCURACY', fin(r.accP), `${Math.round(fin(r.acc) * 100)}%`],
    ['AMMO', fin(r.ammoP), `${fin(r.ammo)} / ${fin(r.ammoMax)}`],
    ['KILLS', total ? (100 * r.kills) / total : 0, `${fin(r.kills)} / ${total}   x${fin(r.mult, 1).toFixed(2)}`],
  ];
  $('eRows').innerHTML = rows.map(([l, v, txt]) => `<div class="erow"><span>${l}</span><div><b style="width:0" data-w="${Math.max(0, Math.min(100, v))}"></b></div><em>${txt}</em></div>`).join('');
  const meta = [`TIME STOLEN +${fin(r.bonus)} s`, `HEADSHOTS ${fin(r.headshots)}`];
  if (r.ghostDelta != null && Number.isFinite(r.ghostDelta)) meta.push(`VS GHOST ${r.ghostDelta <= 0 ? '' : '+'}${r.ghostDelta.toFixed(2)} s`);
  if (r.note) meta.push(r.note);
  $('eMeta').textContent = meta.join('   -   ');
  setEndRank(''); // filled in when the run has been submitted
  $('eBoard').onclick = () => { if (onBoard) onBoard(); };
  $('eShare').textContent = 'SHARE';
  $('eRetry').onclick = () => onRetry(); $('eMenu').onclick = () => onMenu();
  $('eShare').onclick = async () => {
    const text = buildShareText(r);
    try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove(); }
    $('eShare').textContent = 'COPIED';
  };
  $('end').classList.remove('hidden');
  // count the score up and let the bars grow
  const target = Math.round(fin(r.score)), t0 = performance.now(), DUR = 1200;
  requestAnimationFrame(() => document.querySelectorAll('#eRows b').forEach((b) => { b.style.width = b.dataset.w + '%'; }));
  const tick = (now) => {
    const u = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - u, 3);
    $('eScore').textContent = Math.round(target * e).toLocaleString();
    if (u < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

export function hideEnd() { cancelAnimationFrame(raf); const e = $('end'); if (e) e.classList.add('hidden'); }
