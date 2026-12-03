// Procedural canvas textures (no external assets: the sandbox can't reach asset sites).
import * as THREE from 'three';
import { mulberry32 } from './level.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const shade = (n, k) =>
  `rgb(${clamp(Math.round(((n >> 16) & 255) * k), 0, 255)},${clamp(Math.round(((n >> 8) & 255) * k), 0, 255)},${clamp(Math.round((n & 255) * k), 0, 255)})`;

const canvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return [c, c.getContext('2d')]; };
function tex(c, { color = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speckle = (g, s, rng, n, a, big = 1) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? '255,255,255' : '0,0,0'},${rng() * a})`;
    g.fillRect(rng() * s, rng() * s, big, big);
  }
};

// staggered bricks / stone blocks. returns {map, bump}
export function bricks(size, base, mortar, seed, rows = 8) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size), [b, bg] = canvas(size);
  g.fillStyle = hex(mortar); g.fillRect(0, 0, size, size);
  bg.fillStyle = '#202020'; bg.fillRect(0, 0, size, size);
  const rh = size / rows, gap = Math.max(1, Math.round(size / 128));
  for (let r = 0; r < rows; r++) {
    let x = (-rng() * size) / 4;
    while (x < size) {
      const w = (size / 4) * (0.7 + rng() * 0.7), y = Math.round(r * rh);
      g.fillStyle = shade(base, 0.78 + rng() * 0.42);
      g.fillRect(Math.floor(x) + gap, y + gap, Math.ceil(w) - gap * 2, Math.ceil(rh) - gap * 2);
      const v = Math.round(110 + rng() * 80);
      bg.fillStyle = `rgb(${v},${v},${v})`;
      bg.fillRect(Math.floor(x) + gap, y + gap, Math.ceil(w) - gap * 2, Math.ceil(rh) - gap * 2);
      for (let i = 0; i < 18; i++) { // chips and stains
        const sx = x + rng() * w, sy = y + rng() * rh, sz = rng() * 2 + 0.5;
        g.fillStyle = `rgba(0,0,0,${rng() * 0.25})`; g.fillRect(sx, sy, sz, sz);
        bg.fillStyle = `rgba(0,0,0,${rng() * 0.5})`; bg.fillRect(sx, sy, sz, sz);
      }
      x += w;
    }
  }
  speckle(g, size, rng, size * 6, 0.07);
  // dark grime streaks running down from the top
  for (let i = 0; i < 6; i++) {
    const x = rng() * size, grd = g.createLinearGradient(0, 0, 0, size * 0.6);
    grd.addColorStop(0, 'rgba(0,0,0,0.28)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x, 0, 2 + rng() * 5, size * 0.6);
  }
  return { map: tex(c), bump: tex(b, { color: false }) };
}

// square paving / floor tiles
export function tiles(size, base, grout, seed, n = 4) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size), [b, bg] = canvas(size);
  g.fillStyle = hex(grout); g.fillRect(0, 0, size, size);
  bg.fillStyle = '#181818'; bg.fillRect(0, 0, size, size);
  const t = size / n, gap = Math.max(1, Math.round(size / 100));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const ox = (rng() - 0.5) * gap * 2, oy = (rng() - 0.5) * gap * 2;
      g.fillStyle = shade(base, 0.75 + rng() * 0.45);
      g.fillRect(i * t + gap + ox, j * t + gap + oy, t - gap * 2, t - gap * 2);
      const v = Math.round(120 + rng() * 70);
      bg.fillStyle = `rgb(${v},${v},${v})`;
      bg.fillRect(i * t + gap + ox, j * t + gap + oy, t - gap * 2, t - gap * 2);
    }
  for (let i = 0; i < size * 5; i++) { g.fillStyle = `rgba(0,0,0,${rng() * 0.12})`; g.fillRect(rng() * size, rng() * size, 1.5, 1.5); }
  return { map: tex(c), bump: tex(b, { color: false }) };
}

// noisy ground: dirt / grass / asphalt. opts: {blades, lines}
export function ground(size, base, seed, opts = {}) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size), [b, bg] = canvas(size);
  g.fillStyle = hex(base); g.fillRect(0, 0, size, size);
  bg.fillStyle = '#707070'; bg.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 14; i++) {
    const k = 0.6 + rng() * 0.8;
    g.fillStyle = shade(base, k); g.globalAlpha = 0.35;
    g.fillRect(rng() * size, rng() * size, 1 + rng() * 3, 1 + rng() * 3);
    const v = Math.round(60 + rng() * 140);
    bg.fillStyle = `rgb(${v},${v},${v})`;
    bg.globalAlpha = 0.5; bg.fillRect(rng() * size, rng() * size, 1 + rng() * 2, 1 + rng() * 2);
  }
  g.globalAlpha = bg.globalAlpha = 1;
  if (opts.blades) { // grass blades
    for (let i = 0; i < size * 5; i++) {
      g.strokeStyle = shade(opts.blades, 0.6 + rng() * 0.9); g.globalAlpha = 0.6; g.lineWidth = 1;
      const x = rng() * size, y = rng() * size;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 4, y - 3 - rng() * 5); g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (opts.cracks) { // asphalt cracks + patches
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      let x = rng() * size, y = rng() * size; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (rng() - 0.5) * 30; y += (rng() - 0.3) * 30; g.lineTo(x, y); }
      g.stroke();
    }
  }
  if (opts.lines) { // faded road markings along one edge
    g.fillStyle = 'rgba(210,190,90,0.55)';
    for (let y = 0; y < size; y += size / 4) g.fillRect(size * 0.48, y + size * 0.04, size * 0.04, size * 0.14);
  }
  return { map: tex(c), bump: tex(b, { color: false }) };
}

// leafy hedge / foliage wall
export function foliage(size, base, seed) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size), [b, bg] = canvas(size);
  g.fillStyle = shade(base, 0.5); g.fillRect(0, 0, size, size);
  bg.fillStyle = '#303030'; bg.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 4; i++) {
    const x = rng() * size, y = rng() * size, r = 2 + rng() * 5, k = 0.5 + rng() * 0.9;
    g.fillStyle = shade(base, k); g.beginPath(); g.ellipse(x, y, r, r * 0.6, rng() * 3, 0, 7); g.fill();
    const v = Math.round(60 + k * 110); bg.fillStyle = `rgb(${v},${v},${v})`; bg.beginPath(); bg.ellipse(x, y, r, r * 0.6, 0, 0, 7); bg.fill();
  }
  // a few tree trunks showing through
  for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(30,22,16,0.8)'; g.fillRect(rng() * size, 0, 6 + rng() * 8, size); }
  return { map: tex(c), bump: tex(b, { color: false }) };
}

// building facade: concrete with lit / dark windows
export function facade(size, base, seed, rows = 5, cols = 4) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size), [b, bg] = canvas(size);
  g.fillStyle = hex(base); g.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, size, size);
  speckle(g, size, rng, size * 8, 0.09);
  const cw = size / cols, rh = size / rows;
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const x = k * cw + cw * 0.2, y = r * rh + rh * 0.2, w = cw * 0.6, h = rh * 0.55;
      const lit = rng() < 0.28;
      g.fillStyle = lit ? shade(0xffd27a, 0.75 + rng() * 0.3) : shade(0x1a2230, 0.6 + rng() * 0.7);
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, y + h / 2 - 1, w, 2); g.fillRect(x + w / 2 - 1, y, 2, h); // mullions
      bg.fillStyle = '#303030'; bg.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 2, y + h, w + 4, 4); // sill shadow
    }
  return { map: tex(c), bump: tex(b, { color: false }) };
}

export function planks(size, base, seed, n = 5) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size);
  const s = size / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade(base, 0.8 + rng() * 0.35); g.fillRect(i * s, 0, s, size);
    for (let k = 0; k < 14; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.08 + rng() * 0.12})`; g.lineWidth = 1; g.beginPath();
      const x = i * s + rng() * s; g.moveTo(x, 0); g.lineTo(x + (rng() - 0.5) * 6, size); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * s, 0, Math.max(1, size / 100), size);
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, size * 0.08, size, size * 0.06); g.fillRect(0, size * 0.86, size, size * 0.06);
  return tex(c);
}

export function metal(size, base, seed) {
  const rng = mulberry32(seed);
  const [c, g] = canvas(size);
  g.fillStyle = shade(base, 1); g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 3; i++) { g.fillStyle = rng() < 0.5 ? `rgba(120,60,20,${rng() * 0.25})` : `rgba(0,0,0,${rng() * 0.2})`; g.fillRect(rng() * size, rng() * size, 2, 3 + rng() * 5); }
  g.fillStyle = 'rgba(0,0,0,.6)'; for (const t of [0.1, 0.5, 0.9]) g.fillRect(0, size * t - 2, size, 4);
  return tex(c);
}

export function glowSprite() {
  const [c, g] = canvas(64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,230,160,1)'); grd.addColorStop(0.3, 'rgba(255,150,50,.6)'); grd.addColorStop(1, 'rgba(255,100,20,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function softDisc(r, gcol, b) { // generic radial blob (ground rings, lamp halos, stains)
  const [c, g] = canvas(64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, `rgba(${r},${gcol},${b},0.9)`); grd.addColorStop(0.6, `rgba(${r},${gcol},${b},0.35)`); grd.addColorStop(1, `rgba(${r},${gcol},${b},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function alertIcon(color = '#ff3322') {
  const [c, g] = canvas(128);
  g.fillStyle = color; g.font = 'bold 116px Courier New'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = '#000'; g.lineWidth = 12; g.strokeText('!', 64, 70); g.fillText('!', 64, 70);
  return new THREE.CanvasTexture(c);
}
