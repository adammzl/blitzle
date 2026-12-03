// Procedural soundtrack (Web Audio, no assets). One mood per theme; intensity rises when enemies are
// alerted and in the final 10 s. A look-ahead scheduler plays a 16-step pattern over a 4-chord loop.
import { getAudio } from './audio.js';

const MOODS = {
  bunker: { bpm: 92,  root: 45, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 4], lead: 'triangle', bright: 900,  drums: 1.0, swing: 0 },
  ruins:  { bpm: 86,  root: 50, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, 6], lead: 'triangle', bright: 1100, drums: 0.8, swing: 0.1 },
  city:   { bpm: 108, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], lead: 'sawtooth', bright: 1700, drums: 1.2, swing: 0 },
  forest: { bpm: 78,  root: 48, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 5, 4], lead: 'sine',     bright: 1300, drums: 0.45, swing: 0.12 },
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

let state = null, muted = false;

export function startMusic(theme) {
  stopMusic();
  const { ctx, master } = getAudio();
  const mood = MOODS[theme] || MOODS.bunker;
  const bus = ctx.createGain(); bus.gain.value = muted ? 0 : 0.5;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
  bus.connect(lp); lp.connect(master);
  // shared noise buffer for hats / snare
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  state = { ctx, mood, bus, lp, nb, step: 0, next: ctx.currentTime + 0.15, timer: 0, intensity: 0.25, target: 0.25 };
  state.timer = setInterval(schedule, 90);
  schedule();
}

export function stopMusic() {
  if (!state) return;
  clearInterval(state.timer);
  const s = state; state = null;
  try { s.bus.gain.setTargetAtTime(0, s.ctx.currentTime, 0.15); setTimeout(() => s.bus.disconnect(), 800); } catch {}
}

export function setIntensity(v) { if (state) state.target = Math.max(0, Math.min(1, v)); }
export function toggleMute() {
  muted = !muted;
  if (state) state.bus.gain.setTargetAtTime(muted ? 0 : 0.5, state.ctx.currentTime, 0.05);
  return muted;
}
export const isMuted = () => muted;

function schedule() {
  if (!state) return;
  const S = state, { ctx, mood } = S;
  S.intensity += (S.target - S.intensity) * 0.25;
  S.lp.frequency.setTargetAtTime(900 + S.intensity * mood.bright * 2.2, ctx.currentTime, 0.4);
  const spb = 60 / mood.bpm / 4; // seconds per 16th
  while (S.next < ctx.currentTime + 0.35) {
    play(S, S.step, S.next + (S.step % 2 ? spb * mood.swing : 0), spb);
    S.next += spb; S.step++;
  }
}

function play(S, step, t, spb) {
  const { mood } = S, s16 = step % 16, bar = Math.floor(step / 16) % 4;
  const chordDeg = mood.chords[bar];
  const degNote = (d, oct = 0) => mood.root + mood.scale[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
  const I = S.intensity;

  // pad: held chord, soft detuned saws, once per bar
  if (s16 === 0) for (const off of [0, 2, 4]) for (const det of [-6, 6]) osc(S, 'sawtooth', mtof(degNote(chordDeg + off, 1)), t, spb * 16, 0.018, det, 700 + I * 700);
  // bass: root on steps 0/6/10, pushes harder with intensity
  if (s16 === 0 || s16 === 6 || (s16 === 10 && I > 0.35) || (s16 === 14 && I > 0.7)) osc(S, 'sawtooth', mtof(degNote(chordDeg, -1)), t, spb * 3.2, 0.13 + I * 0.05, 0, 420);
  // arpeggio / lead pluck
  const arp = [0, 2, 4, 2, 5, 4, 2, 4];
  if (s16 % 2 === 0 && (I > 0.2 || s16 % 4 === 0)) {
    const d = chordDeg + arp[(s16 / 2) % 8] + (bar === 3 && s16 > 7 ? 1 : 0);
    osc(S, mood.lead, mtof(degNote(d, 2)), t, spb * 2.6, 0.04 + I * 0.035, 0, mood.bright);
  }
  // drums (scaled per theme; kick/snare/hat enter with intensity)
  const dv = mood.drums;
  if (dv > 0.4) {
    if (s16 === 0 || (s16 === 8 && I > 0.3) || (s16 === 10 && I > 0.75)) kick(S, t, 0.5 * dv);
    if ((s16 === 4 || s16 === 12) && I > 0.45) snare(S, t, 0.22 * dv);
    if (s16 % 2 === 0 && I > 0.3) hat(S, t, 0.05 * dv * (s16 % 4 === 2 ? 1.3 : 0.8));
    if (I > 0.8 && s16 % 2 === 1) hat(S, t, 0.03 * dv);
  } else if (s16 === 0 && I > 0.3) kick(S, t, 0.28); // forest: just a soft heartbeat
}

function osc(S, type, f, t, dur, vol, detune = 0, cutoff = 1200) {
  const { ctx } = S, o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  fl.type = 'lowpass'; fl.frequency.value = cutoff;
  const a = Math.min(0.03, dur * 0.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl); fl.connect(g); g.connect(S.bus); o.start(t); o.stop(t + dur + 0.05);
}
function kick(S, t, vol) {
  const { ctx } = S, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g); g.connect(S.bus); o.start(t); o.stop(t + 0.22);
}
function noiseHit(S, t, vol, dur, type, freq) {
  const { ctx } = S, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = S.nb; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f); f.connect(g); g.connect(S.bus); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.03);
}
const snare = (S, t, v) => { noiseHit(S, t, v, 0.14, 'bandpass', 1800); kick(S, t, v * 0.5); };
const hat = (S, t, v) => noiseHit(S, t, v, 0.04, 'highpass', 6500);
