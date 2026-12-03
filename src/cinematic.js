// Menu stage (operator vs the three hostile types in the start room) + camera director for the
// title screen and the intro: high aerial of the zone -> crane down -> over the operator's shoulder -> into their eyes.
import * as THREE from 'three';
import { buildHuman } from './characters.js';
import { makeEnemy } from './enemies.js';
import { zoneKeys, zoneCameraAt, ZONE_DURATION } from './zone-path.js';

const fwdOf0 = 0;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (u) => u * u * (3 - 2 * u);
const ease = (u) => 0.55 * u + 0.45 * smooth(u); // mostly linear so the camera never fully stops between shots

export function buildStage(scene, level, uni = null) {
  const g = new THREE.Group(); scene.add(g);
  const sx = level.start.x, sz = level.start.z;
  const room = level.cells[0];
  const depth = 4;

  const op = buildHuman('operator', 'rifle');
  op.root.position.set(sx + 1.5, 0, sz + 0.2); op.root.rotation.y = -0.42; g.add(op.root);
  op.arm.rotation.x = -0.95; op.armL.rotation.x = -0.85; op.armL.rotation.z = 0.3;

  const roster = [];
  const spots = [['sniper', -1.4, -3.3], ['grunt', 0.9, -4.0], ['rusher', 3.4, -3.0]];
  for (const [type, dx, dz] of spots) {
    const e = makeEnemy(type, uni ? { look: uni.look, ...uni.hostiles[type] } : undefined);
    e.mesh.position.set(sx + dx, 0, sz + dz); e.mesh.rotation.y = 0.15 - dx * 0.06;
    e.ui.visible = false; e.alert.visible = false; e.nameTag.scale.set(1.5, 0.375, 1); e.nameTag.position.y = 2.2;
    if (e.animate) { /* creature: posed by animate in update() */ }
    else if (type === 'rusher') { e.arm.rotation.x = -2.3; e.armL.rotation.x = -0.4; }
    else if (type === 'sniper') { e.arm.rotation.x = -1.2; e.armL.rotation.x = -1.15; e.armL.rotation.z = 0.3; }
    else { e.arm.rotation.x = -1.3; e.armL.rotation.x = 0.15; }
    g.add(e.mesh); roster.push({ e, type, dx, ph: Math.random() * 6 });
  }

  // stage lights: warm key from camera-left, teal rim behind the operator, a hostile-red glow behind the lineup
  const key = new THREE.SpotLight(0xffe2bc, 230, 30, 0.85, 0.8, 2); key.position.set(sx - 3, 5.5, sz + 5.5); key.target.position.set(sx + 1.2, 1.2, sz - 1); g.add(key, key.target);
  const rim = new THREE.PointLight(0x38e0c8, 38, 14, 2); rim.position.set(sx + 3.6, 2.6, sz - 1.2); g.add(rim);
  const red = new THREE.PointLight(0xff5a38, 55, 18, 2); red.position.set(sx + 0.5, 3.2, sz - 5.4); g.add(red);
  const fill = new THREE.PointLight(0x7da8ff, 14, 14, 2); fill.position.set(sx - 2.5, 1.8, sz + 1); g.add(fill);

  return {
    group: g, op, roster, depth,
    update(t) {
      const br = Math.sin(t * 1.6);
      op.torso.rotation.x = br * 0.012; op.headG.rotation.y = Math.sin(t * 0.5) * 0.18; op.headG.rotation.x = Math.sin(t * 0.37) * 0.04;
      op.arm.rotation.x = -1.35 + br * 0.015;
      for (const r of roster) {
        const e = r.e;
        if (e.animate) { e.animate({ moving: false, aware: true, raise: 0.1 + Math.sin(t * 1.2 + r.ph) * 0.05, swing: 0, kick: 0, bob: t, phase: r.ph }, 0, t * 1000); continue; }
        e.torsoG.rotation.x = Math.sin(t * 1.4 + r.ph) * 0.015 + (r.type === 'rusher' ? 0.2 : 0); e.headG.rotation.y = Math.sin(t * 0.6 + r.ph) * 0.2;
        if (r.type === 'rusher') e.arm.rotation.x = -2.3 + Math.sin(t * 2 + r.ph) * 0.12;
        e.flash.visible = false;
      }
    },
    setLineup(v) { for (const r of roster) r.e.mesh.visible = v; },
    setLights(v) { key.visible = rim.visible = red.visible = fill.visible = v; },
    showOperator(v) { op.root.visible = v; },
    dispose() { scene.remove(g); },
  };
}

// forward vector for a yaw (camera looks along -Z at yaw 0)
const fwdOf = (yaw) => V(-Math.sin(yaw), 0, -Math.cos(yaw));

export function menuShot(camera, level, yaw, t) {
  const sx = level.start.x, sz = level.start.z, sway = Math.sin(t * 0.2), drift = Math.sin(t * 0.13);
  camera.position.set(sx - 1.2 + sway * 0.7, 1.45 + drift * 0.1, sz + 5.6 - drift * 0.3);
  camera.lookAt(sx - 1.5 + sway * 0.2, 1.25, sz - 2);
  camera.fov = 46; camera.updateProjectionMatrix();
}

// ---- intro (zone half): returns {duration, apply(camera, t) -> {nearHead}}; the path itself lives in zone-path.js
export function buildIntro(level, yaw) {
  const K = zoneKeys(level, yaw);
  return {
    duration: ZONE_DURATION,
    apply(camera, t) {
      const c = zoneCameraAt(K, t);
      camera.position.set(...c.pos); camera.lookAt(...c.target);
      camera.fov = c.fov; camera.updateProjectionMatrix();
      return { nearHead: c.nearHead }; // the operator disappears as the camera slips behind their eyes
    },
  };
}

// Layout markers shown only during the intro so the aerial pass reads: a green beam over the exit, a teal ring at the start.
export function addLayoutMarkers(scene, level) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x35ff7a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.set(level.exit.x, 20, level.exit.z); g.add(beam);
  const exitRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.07, 8, 40), new THREE.MeshBasicMaterial({ color: 0x35ff7a, fog: false }));
  exitRing.rotation.x = Math.PI / 2; exitRing.position.set(level.exit.x, 0.08, level.exit.z); g.add(exitRing);
  const startRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0x38e0c8, fog: false }));
  startRing.rotation.x = Math.PI / 2; startRing.position.set(level.start.x, 0.08, level.start.z); g.add(startRing);
  scene.add(g);
  return { group: g, dispose() { scene.remove(g); g.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); } };
}
