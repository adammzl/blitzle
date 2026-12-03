// Pure camera path for the zone half of the intro (no three.js, so it is unit-testable).
// Beats: high aerial that frames BOTH the green exit beam and the teal start ring (layout pass),
// a slow drift toward the start, a crane down behind the operator, then into their eyes (first person).
export const ZONE_DURATION = 7.5;
export const ZONE_NEAR_HEAD = 6.75; // after this the operator is hidden: the camera is inside their head

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (u) => u * u * (3 - 2 * u);
const ease = (u) => 0.55 * u + 0.45 * smooth(u); // mostly linear so the camera never fully stops between shots
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// forward vector for a yaw (the camera looks along -Z at yaw 0)
const fwdOf = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];

export function zoneKeys(level, yaw) {
  const sx = level.start.x, sz = level.start.z, ex = level.exit.x, ez = level.exit.z;
  const mx = (sx + ex) / 2, mz = (sz + ez) / 2, dist = Math.hypot(ex - sx, ez - sz);
  const h = Math.max(34, dist * 0.95);
  const f = fwdOf(yaw), side = [-f[2], 0, f[0]];
  // Aerial orientation: put the camera on the side perpendicular to the start->exit axis, so that axis runs
  // left-to-right across a wide screen and both markers stay clear of the letterbox bars and captions.
  const ax = dist > 1e-3 ? [(ex - sx) / dist, (ez - sz) / dist] : [1, 0];
  let perp = [-ax[1], ax[0]]; if (perp[1] < 0 || (perp[1] === 0 && perp[0] < 0)) perp = [-perp[0], -perp[1]];
  const off = h * 0.32;
  const K = [
    // layout pass: straight down-ish over the midpoint so exit and start both sit well inside the frame
    { t: 0.0, p: [mx + perp[0] * off, h, mz + perp[1] * off], q: [mx, 0, mz], fov: 50 },
    { t: 2.8, p: [lerp(mx, sx, 0.3) + perp[0] * off, h * 0.9, lerp(mz, sz, 0.3) + perp[1] * off], q: [lerp(mx, sx, 0.25), 0, lerp(mz, sz, 0.25)], fov: 50 },
    // swing in toward the operator
    { t: 4.4, p: [sx + 12, 15, sz + 11], q: [sx, 1.2, sz], fov: 50 },
    // crane down over the operator's shoulder
    { t: 6.0, p: [sx - f[0] * 3.1 + side[0] * 1.15, 2.3, sz - f[2] * 3.1 + side[2] * 1.15], q: [sx + f[0] * 3, 1.5, sz + f[2] * 3], fov: 54 },
    { t: 6.9, p: [sx - f[0] * 0.95, 1.8, sz - f[2] * 0.95], q: [sx + f[0] * 6, 1.55, sz + f[2] * 6], fov: 66 },
    // first person
    { t: ZONE_DURATION, p: [sx, 1.6, sz], q: [sx + f[0] * 10, 1.6, sz + f[2] * 10], fov: 78 },
  ];
  return K;
}

const cr = (p0, p1, p2, p3, u) => { // Catmull-Rom, per component
  const u2 = u * u, u3 = u2 * u;
  return p1.map((_, i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * u3));
};

export function zoneCameraAt(K, t) {
  t = Math.max(0, Math.min(ZONE_DURATION, t));
  let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], u = ease((t - a.t) / (b.t - a.t));
  const k0 = K[Math.max(0, i - 1)], k3 = K[Math.min(K.length - 1, i + 2)];
  return { pos: cr(k0.p, a.p, b.p, k3.p, u), target: cr(k0.q, a.q, b.q, k3.q, u), fov: lerp(a.fov, b.fov, u), nearHead: t > ZONE_NEAR_HEAD };
}
