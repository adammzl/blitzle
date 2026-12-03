// Hostile briefing: a turntable showing each hostile type of the day with what it does and how to beat it.
// Renders its own small scene straight to the game renderer (no bloom), driven by main.js while active.
import * as THREE from 'three';
import { makeEnemy } from './enemies.js';
import { HOSTILES, statBars } from './hostiles.js';

const TYPES = ['grunt', 'rusher', 'sniper'];
const COLORS = { grunt: '#ffb04a', rusher: '#ff6a5a', sniper: '#66c8ff' };
const $ = (id) => document.getElementById(id);

export function createBriefing(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b11);
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 60);
  camera.position.set(0.4, 1.55, 5.4); camera.lookAt(-1.0, 1.05, 0);
  scene.add(new THREE.HemisphereLight(0x8fa8c8, 0x15110e, 0.55));
  const key = new THREE.SpotLight(0xffe6c8, 260, 20, 0.7, 0.6, 2); key.position.set(-2.5, 5, 4); key.target.position.set(0, 1, 0); scene.add(key, key.target);
  const rim = new THREE.PointLight(0x38e0c8, 40, 12, 2); rim.position.set(2.5, 2.4, -2.2); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.18, 40), new THREE.MeshStandardMaterial({ color: 0x1c242d, metalness: 0.6, roughness: 0.45 }));
  floor.position.y = -0.09; scene.add(floor);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.025, 8, 60), new THREE.MeshBasicMaterial({ color: 0x38e0c8 }));
  trim.rotation.x = Math.PI / 2; trim.position.y = 0.01; scene.add(trim);

  let models = {}, modelsSig = '';
  // (re)build the three hostile models for the universe's kits; old ones are removed and disposed
  function setModels(uni) {
    const sig = uni.look + JSON.stringify(uni.hostiles); if (sig === modelsSig) return;
    for (const m of Object.values(models)) { scene.remove(m.mesh); m.mesh.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
    models = {}; modelsSig = sig;
  for (const t of TYPES) {
    const e = makeEnemy(t, { look: uni.look, ...uni.hostiles[t] }); e.ui.visible = false; e.alert.visible = false; e.nameTag.visible = false;
    if (e.animate) { /* creature: posed by its own animate in render() */ } else if (t === 'rusher') { e.arm.rotation.x = -2.2; e.armL.rotation.x = -0.4; } else if (t === 'sniper') { e.arm.rotation.x = -1.15; e.armL.rotation.x = -1.1; e.armL.rotation.z = 0.3; } else { e.arm.rotation.x = -1.2; e.armL.rotation.x = 0.1; }
    e.mesh.visible = false; scene.add(e.mesh); models[t] = e;
  }
  }

  const api = {
    active: false, idx: 0, universe: null, onDone: null, t0: 0,
    open(universe, onDone) {
      setModels(universe); api.active = true; api.universe = universe; api.onDone = onDone; api.idx = 0; api.t0 = performance.now();
      $('hbrief').classList.remove('hidden'); show();
    },
    next() { if (!api.active) return; if (api.idx < TYPES.length - 1) { api.idx++; show(); } else api.finish(); },
    back() { if (api.active && api.idx > 0) { api.idx--; show(); } },
    finish() { const cb = api.onDone; api.close(); cb && cb(); },
    close() { api.active = false; $('hbrief').classList.add('hidden'); },
    render(t) {
      const e = models[TYPES[api.idx]], age = Math.min(1, Math.max(0, (performance.now() - (api.t0Idx || 0)) / 450));
      e.mesh.rotation.y = Math.sin(t * 0.5) * 0.7 + 0.35;
      e.mesh.scale.setScalar(0.85 + 0.15 * (1 - Math.pow(1 - age, 3)));
      if (e.animate) e.animate({ moving: false, aware: true, raise: 0.12 + Math.sin(t * 1.1) * 0.06, swing: 0, kick: 0, bob: t, phase: 0 }, 0, t * 1000);
      else { e.torsoG.rotation.x = Math.sin(t * 1.5) * 0.012; e.headG.rotation.y = Math.sin(t * 0.7) * 0.15; e.flash.visible = false; }
      renderer.render(scene, camera);
    },
    resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); },
  };

  function show() {
    const type = TYPES[api.idx], skin = api.universe.hostiles[type], H = HOSTILES[type], S = statBars(type);
    for (const k of TYPES) models[k].mesh.visible = k === type;
    api.t0Idx = performance.now();
    $('bStep').textContent = `HOSTILE ${api.idx + 1} / ${TYPES.length}  -  ${api.universe.world}`;
    $('bRole').textContent = H.role; $('bName').textContent = skin.name; $('bName').style.color = COLORS[type];
    $('bTag').textContent = skin.tagline; $('bBeh').textContent = H.behaviour; $('bCounter').textContent = H.counter;
    $('sHp').style.width = Math.round(S.hp * 100) + '%'; $('sRange').style.width = Math.round(S.range * 100) + '%'; $('sSpeed').style.width = Math.round(S.speed * 100) + '%';
    $('bBack').style.visibility = api.idx === 0 ? 'hidden' : 'visible';
    $('bNext').textContent = api.idx === TYPES.length - 1 ? 'START' : 'NEXT';
  }
  return api;
}
