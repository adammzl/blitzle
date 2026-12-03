// Solo ghost: records your best run of a given daily setup in localStorage and replays it as a
// translucent runner you race. (Shared ghosts later: same data format, just fetched from a server.)
import * as THREE from 'three';

const SAMPLE_DT = 0.05; // 20 Hz
const KEY = (k) => 'dfps:ghost:v1:' + k;

export function loadGhost(key) {
  try {
    const raw = localStorage.getItem(KEY(key));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function saveGhost(key, data) {
  try { localStorage.setItem(KEY(key), JSON.stringify(data)); return true; } catch { return false; }
}

export class Recorder {
  constructor() { this.reset(); }
  reset() { this.s = []; this.shots = []; this.kills = []; this.next = 0; }
  sample(t, x, z, yaw) {
    if (t < this.next) return;
    this.next = t + SAMPLE_DT;
    this.s.push(Math.round(t * 100), Math.round(x * 100), Math.round(z * 100), Math.round(yaw * 100));
  }
  shot(t) { this.shots.push(Math.round(t * 100)); }
  kill(t) { this.kills.push(Math.round(t * 100)); }
  finish(meta) { return { ...meta, s: this.s, shots: this.shots, kills: this.kills }; }
}

const bodyMat = () => new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.38, depthWrite: false, fog: false });

export function makeGhostMesh() {
  const root = new THREE.Group(), mat = bodyMat();
  const add = (geo, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  add(new THREE.CapsuleGeometry(0.25, 0.42, 4, 10), 0, 1.17, 0);
  add(new THREE.SphereGeometry(0.19, 12, 10), 0, 1.65, 0);
  const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.12, 0.85, 0); root.add(l); add(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), 0, -0.4, 0, l); return l; });
  const arm = new THREE.Group(); arm.position.set(0.33, 1.42, 0); root.add(arm); add(new THREE.CapsuleGeometry(0.075, 0.38, 4, 8), 0, -0.26, 0, arm); arm.rotation.x = -1.2;
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbff6ff, fog: false }));
  flash.position.set(0.33, 1.4, 0.7); flash.visible = false; root.add(flash);
  // floating tag
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.font = 'bold 36px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('GHOST', 128, 34); g.fillStyle = '#9ff0ff'; g.fillText('GHOST', 128, 34);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
  tag.scale.set(1.3, 0.32, 1); tag.position.y = 2.15; root.add(tag);
  root.visible = false;
  return { root, legs, flash, tag };
}

// Plays a recorded run back. update(t) places the ghost where the recording was at time t.
export class GhostPlayer {
  constructor(data, scene) {
    this.data = data; this.scene = scene; this.gi = 0; this.shotI = 0;
    this.mesh = makeGhostMesh(); scene.add(this.mesh.root);
    const n = data.s.length / 4;
    this.n = n; this.duration = n ? data.s[(n - 1) * 4] / 100 : 0;
    this.enabled = true;
  }
  dispose() { this.scene.remove(this.mesh.root); }
  setEnabled(v) { this.enabled = v; if (!v) this.mesh.root.visible = false; }
  at(i) { const s = this.data.s, k = i * 4; return [s[k] / 100, s[k + 1] / 100, s[k + 2] / 100, s[k + 3] / 100]; }
  // position/yaw at time t (linear interpolation)
  sampleAt(t) {
    const n = this.n; if (!n) return null;
    let lo = 0, hi = n - 1;
    if (t >= this.duration) return this.at(hi);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.data.s[mid * 4] / 100 <= t) lo = mid; else hi = mid; }
    const a = this.at(lo), b = this.at(hi), f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
    let dy = b[3] - a[3]; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    return [t, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + dy * f];
  }
  update(t, camera, playing) {
    const m = this.mesh, r = this.sampleAt(playing ? t : 0);
    if (!r || !this.enabled) { m.root.visible = false; return; }
    const prevX = m.root.position.x, prevZ = m.root.position.z;
    m.root.position.set(r[1], 0, r[2]);
    m.root.rotation.y = r[3] + Math.PI; // camera looks along -Z, models face +Z
    const moved = Math.hypot(r[1] - prevX, r[2] - prevZ) > 0.002;
    const ph = t * 9;
    m.legs[0].rotation.x = moved ? Math.sin(ph) * 0.7 : 0; m.legs[1].rotation.x = moved ? -Math.sin(ph) * 0.7 : 0;
    const d = Math.hypot(camera.position.x - r[1], camera.position.z - r[2]);
    m.root.visible = playing && d > 1.0;
    m.tag.scale.setScalar(1); m.tag.scale.set(Math.max(1.1, d * 0.07) * 1.0, Math.max(1.1, d * 0.07) * 0.25, 1);
    // muzzle flash when a recorded shot is within the last 60 ms
    const shots = this.data.shots; let flash = false;
    for (let i = this.shotI; i < shots.length; i++) { const st = shots[i] / 100; if (st > t) break; if (t - st < 0.06) flash = true; else this.shotI = i; }
    m.flash.visible = flash;
  }
  // seconds you are ahead (negative) / behind (positive) the ghost at your current position
  delta(t, x, z) {
    const n = this.n; if (!n || !this.enabled) return null;
    const s = this.data.s; let best = -1, bd = 1e9;
    const lo = Math.max(0, this.gi - 40), hi = Math.min(n - 1, this.gi + 160);
    for (let i = lo; i <= hi; i++) { const dx = s[i * 4 + 1] / 100 - x, dz = s[i * 4 + 2] / 100 - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    if (best < 0 || bd > 36) return null; // too far from the ghost's path to compare
    if (best >= this.gi - 5) this.gi = best;
    return t - s[best * 4] / 100;
  }
}
