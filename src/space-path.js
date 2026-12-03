// Pure camera path for the space intro (no three.js, so it is unit-testable).
// Operator stands at the origin facing -Z toward the planet; the camera starts behind them,
// rises and pulls back to show the whole world, then dives into its cloud layer.
export const SPACE_DURATION = 4.5;
export const PLANET = { pos: [20, 4, -70], radius: 30 };

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (u) => u * u * (3 - 2 * u);
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// keyframes: position, look-at target, fov
const P0 = { t: 0.0, pos: [0.9, 1.9, 6.2], target: [4.2, 2.3, -30], fov: 46 };            // over the operator's shoulder, whole figure in frame, planet ahead
const P1 = { t: 1.7, pos: [1.3, 1.95, 4.8], target: [6, 3.0, -40], fov: 50 };
const P2 = { t: 3.3, pos: [12, 9, 30], target: PLANET.pos, fov: 54 };                  // risen and pulled back: planet fills the view
const P3 = { t: SPACE_DURATION, pos: [PLANET.pos[0] + 1, PLANET.pos[1] + 2, PLANET.pos[2] + PLANET.radius * 1.02], target: PLANET.pos, fov: 70 }; // into the clouds
const K = [P0, P1, P2, P3];

export function cameraAt(t) {
  t = Math.max(0, Math.min(SPACE_DURATION, t));
  let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], u = clamp01((t - a.t) / (b.t - a.t));
  // the dive accelerates; the other legs ease in and out
  const e = i === K.length - 2 ? u * u : smooth(u);
  return { pos: mix3(a.pos, b.pos, e), target: mix3(a.target, b.target, e), fov: lerp(a.fov, b.fov, e) };
}
