// Enemy definitions, meshes and animation. Spike 5: bolder per-type colours + thick light outline
// + glowing ground ring so enemies read instantly against the dark, moody world (look A, B-style clarity).
import * as THREE from 'three';
import * as TX from './textures.js';
import { buildHuman, outlineMat } from './characters.js';
import { getModel } from './hostile-models.js';
import { buildBear, buildScorpion, buildJellyfish } from './creatures.js';

const CREATURE_BUILDERS = { bear: buildBear, scorpion: buildScorpion, jellyfish: buildJellyfish };
import { ENEMY_TYPES } from './enemy-types.js';

export { ENEMY_TYPES };

// saturated, clearly different silhouettes colours per type
const LOOK = {
  grunt:  { cloth: 0xe8832a, vest: 0x5a3414, ring: [255, 150, 40] },   // orange
  rusher: { cloth: 0xd83a3a, vest: 0x5a1414, ring: [255, 50, 50] },    // red
  sniper: { cloth: 0x3a9ae0, vest: 0x123a5a, ring: [60, 170, 255] },   // blue
};

const alertTex = TX.alertIcon('#ff3322');
const ringTexCache = {};
const ringTex = (c) => (ringTexCache[c] ||= TX.softDisc(...c));

// name tag above the head: type name in the type's colour, readable at range, hidden behind walls
const nameCache = {};
function nameTex(type, rgb) {
  if (nameCache[type]) return nameCache[type];
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 38px Segoe UI, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,0.85)';
  const label = type.toUpperCase();
  g.strokeText(label, 128, 34);
  g.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`; g.fillText(label, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (nameCache[type] = t);
}

function hpBar(y, alertY) {
  const root = new THREE.Group(); root.position.y = y;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.09), new THREE.MeshBasicMaterial({ color: 0, depthTest: false, transparent: true, opacity: 0.7 }));
  bg.renderOrder = 10;
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.05), new THREE.MeshBasicMaterial({ color: 0xcfcfc0, depthTest: false }));
  fill.renderOrder = 11; fill.position.z = 0.001; root.add(bg, fill);
  const alert = new THREE.Sprite(new THREE.SpriteMaterial({ map: alertTex, depthTest: false, transparent: true }));
  alert.scale.set(0.7, 0.7, 1); alert.position.set(0, alertY, 0); alert.renderOrder = 12; alert.visible = false;
  return { ui: root, fill, alert };
}

// model (optional) = { look, model, extras, tint }: the day's body kit; absent = today's default look
export function makeEnemy(type, model) {
  const T = ENEMY_TYPES[type], L = LOOK[type];
  const M = model ? getModel(model.look, type, model.model) : null;
  const H = M?.kind === 'creature' ? CREATURE_BUILDERS[M.id](model.extras) : M ? buildHuman(type, T.weapon, M.kit, model.extras, model.tint) : buildHuman(type, T.weapon);
  const big = M?.kind === 'creature'; // creatures get a larger floor ring and raised UI anchors
  const root = H.root, { body, head, torso: torsoG, headG, legs, armL, arm, flash, muzzle } = H;

  // glowing ring on the floor: visible from across a room, colour-coded by type
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(big ? 2.5 : 1.7, big ? 2.5 : 1.7), new THREE.MeshBasicMaterial({ map: ringTex(L.ring), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; root.add(ring);
  ring.name = 'ring';

  const bar = hpBar(2.3, 2.85); root.add(bar.ui, bar.alert);
  const uiLift = big ? (M.id === 'jellyfish' ? 0.9 : 0.55) : 0; bar.ui.position.y += uiLift; bar.alert.position.y += uiLift;
  const bright = L.ring.map((v) => Math.min(255, v + 40));
  const nameTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(type, bright), transparent: true, depthWrite: false, fog: false }));
  nameTag.position.y = 2.05; nameTag.renderOrder = 9; root.add(nameTag);
  return { T, mesh: root, bodyMeshes: body, headMeshes: head, torsoG, headG, legs, armL, arm, flash, muzzle, ...bar, nameTag, walkPhase: 0, animate: H.animate || null, uiLift };
}

// Bright worlds (snow): a dark outline and a normal-blended ring so the enemy stays readable. hex = outline colour.
const darkOutlines = {};
export function styleForBrightWorld(e, hex) {
  const m = (darkOutlines[hex] ||= new THREE.MeshBasicMaterial({ color: hex, side: THREE.BackSide, fog: false }));
  e.mesh.traverse((o) => { if (o.material === outlineMat) o.material = m; if (o.name === 'ring') o.material.blending = THREE.NormalBlending; });
}

export function updateEnemy(e, dt, ms, camera) {
  const T = e.T;
  e.mesh.rotation.y = e.face;
  // name tag keeps a readable on-screen size at range (bigger further away, capped)
  const dcam = Math.hypot(camera.position.x - e.mesh.position.x, camera.position.z - e.mesh.position.z);
  const ns = Math.min(1.7, Math.max(0.85, dcam * 0.085));
  e.nameTag.scale.set(ns * 1.0, ns * 0.25, 1);
  e.nameTag.position.y = 2.0 + ns * 0.12 + (e.uiLift || 0);
  // hp bar / alert icon face the camera
  e.ui.rotation.set(0, Math.atan2(camera.position.x - e.mesh.position.x, camera.position.z - e.mesh.position.z) - e.face, 0);
  const f = Math.min(1, Math.max(0.001, e.hp / T.hp));
  e.fill.scale.x = f; e.fill.position.x = -(0.86 * (1 - f)) / 2;
  e.fill.material.color.set(f > 0.6 ? 0xcfcfc0 : f > 0.3 ? 0xe0b040 : 0xd03030);
  e.ui.visible = e.hp < T.hp || e.aware;
  e.alert.visible = e.alertT > 0;
  e.alert.scale.setScalar(0.62 + Math.sin(ms / 60) * 0.1);

  if (e.moving) e.walkPhase += dt * (T.melee ? 11 : 6);
  const a = e.moving ? Math.sin(e.walkPhase) * 0.7 : 0;
  if (e.animate) e.animate(e, dt, ms);
  else {
  e.legs[0].rotation.x = a; e.legs[1].rotation.x = -a;
  e.mesh.position.y = e.moving ? Math.abs(Math.sin(e.walkPhase)) * 0.05 : Math.sin(e.bob) * 0.012;
  if (T.weapon === 'club') { e.arm.rotation.x = -0.45 - e.raise * 2.4 + e.swing * 2; e.armL.rotation.x = 0.2 - e.raise * 0.6; }
  else { e.arm.rotation.x = -0.75 - e.raise * 0.75 - e.kick * 0.22; e.armL.rotation.x = e.raise > 0.4 ? -1.2 : e.moving ? -a : 0.15; }
  e.torsoG.rotation.x = (T.melee && e.aware ? 0.28 : 0) + e.kick * -0.05;
  e.headG.rotation.y = e.aware ? 0 : Math.sin(ms * 0.0012 + e.phase) * 0.25;
  e.flash.visible = e.flashT > 0;
  }
  const o = e.flinch > 0 ? 1 - e.flinch : 1;
  e.mesh.scale.set(1 + (1 - o) * 0.4, o, 1 + (1 - o) * 0.4);
}

export function updateDying(e, t) { // t: 1 -> 0
  e.mesh.rotation.x = -(1 - t) * 1.45;
  e.mesh.position.y = -(1 - t) * 0.25;
  e.mesh.scale.setScalar(0.4 + 0.6 * t);
}
