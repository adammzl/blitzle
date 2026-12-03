// Space intro scene: the operator on a platform in a starfield, the day's planet beyond, then a dive into its clouds.
// Camera motion comes from the pure path in space-path.js. Rendered straight to the renderer by main.js.
import * as THREE from 'three';
import { buildHuman } from './characters.js';
import { cameraAt, PLANET, SPACE_DURATION } from './space-path.js';
import { mulberry32 } from './level.js';

function planetTexture(p, seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), r = mulberry32(seed);
  g.fillStyle = p.base; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) { // continents / bands: soft light and dark blobs
    const x = r() * 512, y = r() * 256, rad = 20 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5; gr.addColorStop(0, dark ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cloudTexture(color, seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), r = mulberry32(seed + 7);
  for (let i = 0; i < 140; i++) {
    const x = r() * 512, y = r() * 256, w = 40 + r() * 120, h = 6 + r() * 14;
    const gr = g.createRadialGradient(x, y, 0, x, y, w / 2); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.globalAlpha = 0.25 + r() * 0.35; g.translate(x, y); g.scale(1, h / w); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - w, y - w, w * 2, w * 2); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export function buildSpaceIntro(universe, seed = 1) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 900);
  scene.background = new THREE.Color(0x02040a);
  const pl = universe.planet, [px, py, pz] = PLANET.pos;

  // stars
  const N = 900, sp = new Float32Array(N * 3), r = mulberry32(seed * 31 + 5);
  for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, e = Math.asin(r() * 2 - 1), d = 420; sp[i * 3] = Math.cos(a) * Math.cos(e) * d; sp[i * 3 + 1] = Math.sin(e) * d; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * d; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })));

  // planet, clouds, atmosphere, optional ring
  const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET.radius, 64, 40), new THREE.MeshStandardMaterial({ map: planetTexture(pl, seed), roughness: 0.9 }));
  planet.position.set(px, py, pz); scene.add(planet);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(PLANET.radius * 1.02, 64, 40), new THREE.MeshStandardMaterial({ map: cloudTexture(pl.cloud, seed), transparent: true, opacity: 0.85, depthWrite: false, roughness: 1 }));
  clouds.position.copy(planet.position); scene.add(clouds);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(PLANET.radius * 1.12, 48, 32), new THREE.MeshBasicMaterial({ color: pl.atmo, transparent: true, opacity: 0.22, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  atmo.position.copy(planet.position); scene.add(atmo);
  if (pl.ring) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(PLANET.radius * 1.5, PLANET.radius * 2.1, 96), new THREE.MeshBasicMaterial({ color: pl.cloud, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.copy(planet.position); ring.rotation.x = Math.PI / 2 - 0.35; ring.rotation.y = 0.2; scene.add(ring);
  }

  // operator on a small platform, looking out at the world
  const op = buildHuman('operator', 'rifle'); op.root.rotation.y = Math.PI - 0.28; /* model front is +Z: this faces -Z (the planet), turned a little toward its +X side; the camera sees their back */ op.arm.rotation.x = -0.9; op.armL.rotation.x = -0.8; op.armL.rotation.z = 0.3; scene.add(op.root);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.3, 32), new THREE.MeshStandardMaterial({ color: 0x232c36, metalness: 0.7, roughness: 0.4 }));
  plat.position.y = -0.15; scene.add(plat);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: 0x38e0c8 })); trim.rotation.x = Math.PI / 2; scene.add(trim);

  // light: a hard sun from the planet side, soft ambient, teal rim for the operator
  const sun = new THREE.DirectionalLight(0xfff0dd, 2.6); sun.position.set(-30, 25, 20); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x405070, 0x0a0a10, 0.5));
  const rim = new THREE.PointLight(0x38e0c8, 40, 14, 2); rim.position.set(2.2, 2.4, 1.2); scene.add(rim);
  const key = new THREE.PointLight(0xffe2bc, 30, 14, 2); key.position.set(-2.2, 2.6, 3.4); scene.add(key); // warm key from the camera side so the operator reads against the dark

  // The menu sits on the left, so the whole image is shifted right (view offset) to keep the operator and planet in the open area.
  // The shift eases to 0 when the intro starts, so PLAY continues from the same shot.
  // Menu pose: the camera sits to the left so the operator lands on the right of the screen, facing us. PLAY eases this out and the operator turns to the planet.
  const MENU_OFF = [-2.1, -0.15, -1.9], FACE_US = -0.26, FACE_PLANET = Math.PI - 0.28;
  let menuShift = 0, fromMenu = false;
  const setShift = (k) => { const W = innerWidth, H = innerHeight; if (k > 0.001) camera.setViewOffset(W, H, -k * W, 0, W, H); else camera.clearViewOffset(); };
  return {
    duration: SPACE_DURATION, scene, camera,
    get menuShift() { return menuShift; }, set menuShift(v) { menuShift = v; },
    idle(t) { // title screen: slow drift, operator facing us on the right
      fromMenu = true;
      const c = cameraAt(0);
      camera.position.set(c.pos[0] + MENU_OFF[0] + Math.sin(t * 0.21) * 0.3, c.pos[1] + MENU_OFF[1] + Math.sin(t * 0.13) * 0.05, c.pos[2] + Math.sin(t * 0.17) * 0.12);
      camera.lookAt(c.target[0] + Math.sin(t * 0.11) * 0.8, c.target[1], c.target[2]);
      camera.fov = c.fov; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); setShift(menuShift);
      op.root.rotation.y = FACE_US + Math.sin(t * 0.4) * 0.06;
      clouds.rotation.y = t * 0.03; planet.rotation.y = t * 0.012;
      op.torso.rotation.x = Math.sin(t * 1.6) * 0.012; op.headG.rotation.y = Math.sin(t * 0.5) * 0.1;
    },
    apply(t) {
      const c = cameraAt(t);
      let off = 0, turn = 1;
      if (fromMenu) { const u = Math.min(1, t / 1.4), v = Math.min(1, t / 1.0); off = 1 - u * u * (3 - 2 * u); turn = v * v * (3 - 2 * v); }
      camera.position.set(c.pos[0] + MENU_OFF[0] * off, c.pos[1] + MENU_OFF[1] * off, c.pos[2]); camera.lookAt(...c.target); camera.fov = c.fov; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
      op.root.rotation.y = fromMenu ? FACE_US + (FACE_PLANET - FACE_US) * turn : FACE_PLANET; // the operator turns from us to the planet
      if (menuShift > 0) { const u = Math.min(1, t / 1.4); setShift(menuShift * (1 - u * u * (3 - 2 * u))); }
      clouds.rotation.y = t * 0.03; planet.rotation.y = t * 0.012;
      op.torso.rotation.x = Math.sin(t * 1.6) * 0.012; op.headG.rotation.y = Math.sin(t * 0.5) * 0.1;
    },
    dispose() { scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose(); }); }); },
  };
}
