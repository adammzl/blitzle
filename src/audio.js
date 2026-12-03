// Synthesised audio (ported unchanged from spike 4; user approved the sound).
var Ml, Nl, Pl, Fl;
function ctxInit() {
  if (Ml) return Ml;
  ((Ml = new (window.AudioContext || window.webkitAudioContext)()),
    (Nl = Ml.createGain()),
    (Nl.gain.value = 0.9));
  let e = Ml.createDynamicsCompressor();
  ((e.threshold.value = -14),
    (e.ratio.value = 6),
    Nl.connect(e),
    e.connect(Ml.destination));
  let t = Math.floor(Ml.sampleRate * 1.6),
    n = Ml.createBuffer(2, t, Ml.sampleRate);
  for (let e = 0; e < 2; e++) {
    let r = n.getChannelData(e);
    for (let e = 0; e < t; e++)
      r[e] =
        (Math.random() * 2 - 1) * (1 - e / t) ** 3.4 * (e < 900 ? e / 900 : 1);
  }
  let r = Ml.createConvolver();
  r.buffer = n;
  let i = Ml.createGain();
  ((i.gain.value = 0.42), r.connect(i), i.connect(Nl), (Pl = r));
  let a = Ml.sampleRate;
  Fl = Ml.createBuffer(1, a, Ml.sampleRate);
  let o = Fl.getChannelData(0);
  for (let e = 0; e < a; e++) o[e] = Math.random() * 2 - 1;
  return Ml;
}
function resumeAudio() {
  try {
    ctxInit().resume?.();
  } catch {}
}
function voiceBus(e = 0, t = 0, n = 0.3) {
  let r = ctxInit(),
    i = r.createGain(),
    a = r.createBiquadFilter(),
    o = r.createGain();
  if (
    ((i.gain.value = 1 / (1 + e / 7)),
    (a.type = `lowpass`),
    (a.frequency.value = Math.max(1400, 14e3 / (1 + e / 5))),
    (o.gain.value = zl(n + e / 60)),
    i.connect(a),
    a.connect(o),
    o.connect(Pl),
    r.createStereoPanner)
  ) {
    let e = r.createStereoPanner();
    ((e.pan.value = Math.max(-1, Math.min(1, t))), a.connect(e), e.connect(Nl));
  } else a.connect(Nl);
  return i;
}
var zl = (e) => Math.max(0, Math.min(1, e));
function noise(
  e,
  {
    t = 0,
    dur: n = 0.1,
    type: r = `lowpass`,
    f: i = 800,
    f2: a = null,
    q: o = 0.7,
    vol: s = 0.5,
    attack: c = 0.002,
  },
) {
  let l = ctxInit(),
    u = l.createBufferSource(),
    d = l.createBiquadFilter(),
    f = l.createGain(),
    p = l.currentTime + t;
  ((u.buffer = Fl),
    (u.loop = !0),
    (d.type = r),
    d.frequency.setValueAtTime(i, p),
    a && d.frequency.exponentialRampToValueAtTime(a, p + n),
    (d.Q.value = o),
    f.gain.setValueAtTime(1e-4, p),
    f.gain.linearRampToValueAtTime(s, p + c),
    f.gain.exponentialRampToValueAtTime(1e-4, p + n),
    u.connect(d),
    d.connect(f),
    f.connect(e),
    u.start(p, Math.random() * 0.5),
    u.stop(p + n + 0.05));
}
function tone(
  e,
  {
    t = 0,
    dur: n = 0.2,
    type: r = `sine`,
    f0: i = 100,
    f1: a = 50,
    vol: o = 0.5,
    attack: s = 0.003,
  },
) {
  let c = ctxInit(),
    l = c.createOscillator(),
    u = c.createGain(),
    d = c.currentTime + t;
  ((l.type = r),
    l.frequency.setValueAtTime(i, d),
    l.frequency.exponentialRampToValueAtTime(Math.max(1, a), d + n),
    u.gain.setValueAtTime(1e-4, d),
    u.gain.linearRampToValueAtTime(o, d + s),
    u.gain.exponentialRampToValueAtTime(1e-4, d + n),
    l.connect(u),
    u.connect(e),
    l.start(d),
    l.stop(d + n + 0.05));
}
function formant(
  e,
  {
    t = 0,
    dur: n = 0.25,
    f0: r = 110,
    f0b: i = 80,
    F1: a = 650,
    F2: o = 1080,
    vol: s = 0.5,
    breath: c = 0.15,
  },
) {
  let l = ctxInit(),
    u = l.createOscillator(),
    d = l.createGain(),
    f = l.currentTime + t;
  ((u.type = `sawtooth`),
    u.frequency.setValueAtTime(r, f),
    u.frequency.linearRampToValueAtTime(i, f + n),
    d.gain.setValueAtTime(1e-4, f),
    d.gain.linearRampToValueAtTime(s, f + 0.03),
    d.gain.exponentialRampToValueAtTime(1e-4, f + n));
  for (let [e, t] of [
    [a, 1],
    [o, 0.6],
  ]) {
    let n = l.createBiquadFilter();
    ((n.type = `bandpass`), (n.frequency.value = e), (n.Q.value = 7));
    let r = l.createGain();
    ((r.gain.value = t), u.connect(n), n.connect(r), r.connect(d));
  }
  (d.connect(e),
    u.start(f),
    u.stop(f + n + 0.05),
    c && noise(e, { t, dur: n, type: `bandpass`, f: 1400, q: 1, vol: c * s }));
}
function playShot(e = `pump`, t = 0, n = 0) {
  let r = voiceBus(t, n, e === `rifle` ? 0.5 : 0.35);
  e === `pump`
    ? (noise(r, { dur: 0.05, type: `highpass`, f: 1800, vol: 0.9 }),
      noise(r, { dur: 0.28, type: `lowpass`, f: 1500, f2: 180, vol: 1 }),
      tone(r, { dur: 0.22, f0: 150, f1: 36, vol: 1 }),
      noise(r, { t: 0.02, dur: 0.5, type: `bandpass`, f: 500, q: 0.5, vol: 0.18 }),
      noise(r, { t: 0.42, dur: 0.05, type: `highpass`, f: 2500, vol: 0.3 }),
      noise(r, { t: 0.5, dur: 0.07, type: `bandpass`, f: 1800, q: 4, vol: 0.28 }))
    : e === `rifle`
      ? (noise(r, { dur: 0.04, type: `highpass`, f: 2600, vol: 1 }),
        noise(r, { dur: 0.5, type: `lowpass`, f: 2200, f2: 120, vol: 1 }),
        tone(r, { dur: 0.35, f0: 120, f1: 28, vol: 1 }))
      : (noise(r, { dur: 0.035, type: `highpass`, f: 2200, vol: 0.9 }),
        noise(r, { dur: 0.16, type: `lowpass`, f: 1800, f2: 300, vol: 0.8 }),
        tone(r, { dur: 0.12, f0: 190, f1: 60, vol: 0.7 }));
}
function playEnemy(e, t = 0, n = 0) {
  let r = voiceBus(t, n, 0.2);
  if (e === `grunt_notice`)
    formant(r, { dur: 0.22, f0: 125, f0b: 95, F1: 700, F2: 1150, vol: 0.55 });
  else if (e === `rusher_notice`) {
    let e = ctxInit(),
      t = e.currentTime,
      n = e.createOscillator(),
      i = e.createGain(),
      a = e.createOscillator(),
      o = e.createGain(),
      s = e.createBiquadFilter();
    ((n.type = `sawtooth`),
      n.frequency.setValueAtTime(78, t),
      n.frequency.linearRampToValueAtTime(52, t + 0.55),
      (a.frequency.value = 22),
      (o.gain.value = 0.35),
      (i.gain.value = 0.5),
      (s.type = `lowpass`),
      (s.frequency.value = 700),
      a.connect(o),
      o.connect(i.gain),
      n.connect(s),
      s.connect(i),
      i.connect(r),
      i.gain.setValueAtTime(1e-4, t),
      i.gain.linearRampToValueAtTime(0.6, t + 0.05),
      i.gain.exponentialRampToValueAtTime(1e-4, t + 0.6),
      n.start(t),
      a.start(t),
      n.stop(t + 0.65),
      a.stop(t + 0.65),
      noise(r, { dur: 0.5, type: `bandpass`, f: 320, q: 1.2, vol: 0.35 }));
  } else
    e === `sniper_notice`
      ? (noise(r, {
          dur: 0.35,
          type: `bandpass`,
          f: 1500,
          f2: 600,
          q: 1.5,
          vol: 0.28,
        }),
        tone(r, {
          t: 0.2,
          dur: 0.07,
          type: `square`,
          f0: 900,
          f1: 880,
          vol: 0.12,
        }))
      : e === `die`
        ? (formant(r, {
            dur: 0.42,
            f0: 170,
            f0b: 55,
            F1: 560,
            F2: 900,
            vol: 0.6,
            breath: 0.25,
          }),
          noise(r, { t: 0.3, dur: 0.18, type: `lowpass`, f: 400, vol: 0.4 }))
        : e === `swing` &&
          noise(r, {
            dur: 0.16,
            type: `bandpass`,
            f: 500,
            f2: 1600,
            q: 2,
            vol: 0.5,
          });
}
function playHit(e = !1) {
  let t = voiceBus(0, 0, 0.1);
  e
    ? (noise(t, { dur: 0.06, type: `bandpass`, f: 900, q: 2, vol: 0.9 }),
      tone(t, { dur: 0.15, type: `sine`, f0: 1800, f1: 1500, vol: 0.18 }))
    : noise(t, { dur: 0.05, type: `lowpass`, f: 700, vol: 0.8 });
}
function playRicochet(e = 0, t = 0) {
  let n = voiceBus(e, t, 0.4);
  (noise(n, { dur: 0.05, type: `highpass`, f: 3e3, vol: 0.4 }),
    tone(n, { t: 0.01, dur: 0.18, f0: 2600, f1: 1700, vol: 0.08 }));
}
function playHurt() {
  let e = voiceBus(0, 0, 0.15);
  (tone(e, { dur: 0.18, f0: 120, f1: 45, vol: 0.9 }),
    noise(e, { dur: 0.1, type: `lowpass`, f: 500, vol: 0.7 }),
    formant(e, {
      t: 0.02,
      dur: 0.18,
      f0: 150,
      f0b: 100,
      F1: 600,
      F2: 1e3,
      vol: 0.3,
    }));
}
function playStep(e = 1) {
  let t = voiceBus(0, (Math.random() - 0.5) * 0.2, 0.15);
  (noise(t, {
    dur: 0.07,
    type: `lowpass`,
    f: 420 + Math.random() * 120,
    vol: 0.28 * (0.5 + e * 0.6),
  }),
    noise(t, { dur: 0.03, type: `highpass`, f: 2200, vol: 0.05 * e }));
}
function playUi(e) {
  let t = voiceBus(0, 0, 0);
  e === `tick`
    ? tone(t, { dur: 0.05, type: `square`, f0: 880, f1: 860, vol: 0.12 })
    : e === `clear`
      ? (tone(t, { dur: 0.25, type: `triangle`, f0: 523, f1: 523, vol: 0.2 }),
        tone(t, {
          t: 0.12,
          dur: 0.3,
          type: `triangle`,
          f0: 784,
          f1: 784,
          vol: 0.2,
        }))
      : e === `ambush`
        ? tone(t, { dur: 0.3, type: `sawtooth`, f0: 90, f1: 60, vol: 0.25 })
        : e === `empty` &&
          noise(t, { dur: 0.03, type: `highpass`, f: 3e3, vol: 0.3 });
}

// ---- additions in spike 6 ----
function getAudio() { return { ctx: ctxInit(), master: Nl }; }
// kill confirmation: thump + bright two-note chime, climbing with the streak; headshots add a high "ting"
function playKill(headshot = false, streak = 1, dist = 0, pan = 0) {
  const b = voiceBus(dist * 0.4, pan, 0.12), up = Math.pow(1.0595, Math.min(7, streak - 1) * 1.5);
  tone(b, { dur: 0.16, f0: 170, f1: 55, vol: 0.55 });
  noise(b, { dur: 0.07, type: 'lowpass', f: 900, vol: 0.4 });
  tone(b, { t: 0.04, dur: 0.22, type: 'triangle', f0: 660 * up, f1: 660 * up, vol: 0.22 });
  tone(b, { t: 0.11, dur: 0.3, type: 'triangle', f0: 990 * up, f1: 990 * up, vol: 0.2 });
  if (headshot) {
    tone(b, { t: 0.02, dur: 0.35, type: 'sine', f0: 2640, f1: 2400, vol: 0.14 });
    noise(b, { dur: 0.05, type: 'bandpass', f: 3200, q: 3, vol: 0.35 });
  }
}
// player weapon sounds: each gun has its own character
function playGun(kind, dist = 0, pan = 0) {
  const p = 0.94 + Math.random() * 0.12;
  const b = voiceBus(dist, pan, kind === 'shotgun' ? 0.55 : kind === 'carbine' ? 0.4 : 0.3);
  if (kind === 'pistol') {          // sharp, snappy crack with a metallic ring
    noise(b, { dur: 0.05, type: 'highpass', f: 2200, vol: 1 });
    noise(b, { dur: 0.2, type: 'lowpass', f: 2400 * p, f2: 260, vol: 0.9 });
    tone(b, { dur: 0.13, f0: 240 * p, f1: 70, vol: 0.9 });
    tone(b, { t: 0.01, dur: 0.3, type: 'sine', f0: 3100, f1: 2900, vol: 0.06 });
  } else if (kind === 'smg') {      // tight, light, rattling tick
    noise(b, { dur: 0.03, type: 'highpass', f: 3000, vol: 0.8 });
    noise(b, { dur: 0.07, type: 'bandpass', f: 1900 * p, q: 1.2, vol: 0.8 });
    tone(b, { dur: 0.05, f0: 340 * p, f1: 150, vol: 0.5 });
  } else if (kind === 'carbine') {  // full, rounded rifle thump with a bolt tick
    noise(b, { dur: 0.04, type: 'highpass', f: 2600, vol: 0.9 });
    noise(b, { dur: 0.32, type: 'lowpass', f: 2000 * p, f2: 140, vol: 1 });
    tone(b, { dur: 0.24, f0: 150 * p, f1: 36, vol: 1 });
    noise(b, { t: 0.14, dur: 0.03, type: 'bandpass', f: 1600, q: 5, vol: 0.18 });
  } else {                          // shotgun: huge boom, then the pump racks
    noise(b, { dur: 0.06, type: 'highpass', f: 1600, vol: 1 });
    noise(b, { dur: 0.6, type: 'lowpass', f: 1300 * p, f2: 90, vol: 1.2 });
    tone(b, { dur: 0.45, f0: 100 * p, f1: 24, vol: 1.3 });
    noise(b, { t: 0.04, dur: 0.3, type: 'bandpass', f: 500, q: 0.5, vol: 0.3 });
    noise(b, { t: 0.42, dur: 0.05, type: 'highpass', f: 2500, vol: 0.4 });  // pump back
    noise(b, { t: 0.55, dur: 0.07, type: 'bandpass', f: 1500, q: 4, vol: 0.4 }); // pump forward
  }
}
// menu / cinematic sounds
function playCine(kind) {
  const t = voiceBus(0, 0, 0);
  if (kind === 'hover') tone(t, { dur: 0.04, type: 'square', f0: 1400, f1: 1500, vol: 0.05 });
  else if (kind === 'click') { tone(t, { dur: 0.09, type: 'square', f0: 520, f1: 980, vol: 0.14 }); tone(t, { t: 0.06, dur: 0.12, type: 'triangle', f0: 1320, f1: 1320, vol: 0.12 }); }
  else if (kind === 'type') tone(t, { dur: 0.018, type: 'square', f0: 1900, f1: 1700, vol: 0.04 });
  else if (kind === 'riser') { tone(t, { dur: 3.6, type: 'sawtooth', f0: 55, f1: 330, vol: 0.07, attack: 1.2 }); noise(t, { dur: 3.6, type: 'bandpass', f: 400, f2: 5200, q: 1.2, vol: 0.13, attack: 1.4 }); }
  else if (kind === 'whoosh') noise(t, { dur: 1.1, type: 'bandpass', f: 300, f2: 2600, q: 0.8, vol: 0.22, attack: 0.35 });
  else if (kind === 'go') { tone(t, { dur: 0.7, type: 'sine', f0: 140, f1: 38, vol: 0.5 }); noise(t, { dur: 0.35, type: 'highpass', f: 2500, vol: 0.2 }); tone(t, { t: 0.03, dur: 0.3, type: 'triangle', f0: 880, f1: 1320, vol: 0.12 }); }
}
export { playCine, playGun, getAudio, playKill, resumeAudio, playShot, playEnemy, playHit, playRicochet, playHurt, playStep, playUi };
