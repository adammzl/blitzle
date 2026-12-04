window.__mainStarted = true;
import * as THREE from 'three';
import { generateLevel, THEMES, mulberry32 } from './level.js';
import { buildWorld, applyRenderer, resolveLook, THEME_DEFS } from './world.js';
import { makeEnemy, updateEnemy, updateDying, styleForBrightWorld, ENEMY_TYPES } from './enemies.js';
import { resumeAudio, playShot, playEnemy, playHit, playRicochet, playHurt, playStep, playUi, playKill, playGun, playCine } from './audio.js';
import { startMusic, stopMusic, setIntensity, toggleMute, isMuted } from './music.js';
import { makePost } from './post.js';
import { buildViewmodel } from './viewmodels.js';
import { Recorder, GhostPlayer, loadGhost, saveGhost } from './ghost.js';
import { buildStage, menuShot, buildIntro, addLayoutMarkers } from './cinematic.js';
import { buildSpaceIntro } from './space.js';
import { ZONES, shiftSeed, contractNo, prettyDate, untilNextDrop, fmtCountdown, TIPS } from './lore.js';
import { showEnd, hideEnd, setEndRank } from './endscreen.js';
import { createBriefing } from './briefing.js';
import { universeForSeed, resolveDay, ghostKeyFor } from './calendar.js';
import { moodFor } from './universe-data.js';
import { getNet } from './net.js';
import { scoreParts, finalScore } from './scoring.js';
import { isUnranked, buildRunPayload, nextGhostSource } from './net-core.js';
import { openLeaderboard, openProfile, closeScreens, rankLine } from './screens.js';
import { TWISTS, TWIST_KEYS, WEAPONS, WEAPON_KEYS } from './twists.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

let GUN = WEAPONS.carbine, TWIST = TWISTS.ammo, TIME_LIMIT = 75, BODY_DMG = 1;
const DT = 1 / 60, SPEED = 9, ACCEL = 90;
// TIME STEAL: kills add seconds to the clock. Chains (kills within 4 s) add +1 per link. Total capped.
const STEAL = { kill: 2, head: 4, chain: 1, chainMax: 3, cap: 30 };
const remaining = () => TIME_LIMIT + S.bonus - S.t;

// ---- seed: today's date unless ?seed= ; theme from seed unless ?theme= (or T key)
const params = new URLSearchParams(location.search);
const DEV = params.has('dev'); // T/Y/U/N test shortcuts exist only with ?dev
const today = (() => { const d = new Date(); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); })();
const start = resolveDay(location.search, today);
let seed = start.seed, variantOverride = start.variant || null, UNI = null;
let themeOverride = start.look || null;
let twistOverride = TWIST_KEYS.includes(params.get('twist')) ? params.get('twist') : null;
let weaponOverride = WEAPON_KEYS.includes(params.get('weapon')) ? params.get('weapon') : null;

const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.1, 120);
scene.add(camera);
applyRenderer(renderer, scene, camera, 'bunker');
const post = makePost(renderer, scene, camera);
const briefing = createBriefing(renderer);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post.resize(innerWidth, innerHeight); briefing.resize(); });

let space = null, markers = null, spaceCut = false, menuSpace = null;
let level, world, vm, S, stage = null, intro = null, introT = 0, vmRaise = 1, fogBase = 0, capIdx = -1, audioOn = false, inTitle = true;
const recorder = new Recorder();
let ghost = null, ghostKey = '', ghostData = null, ghostSource = 'mine', ghostOwner = null, lastDelta = null; // ghostSource: 'off' | 'mine' | 'top1' (today's #1, shared backend)
const GHOST_LABEL = { off: 'off', mine: 'my best', top1: "today's #1" };
let enemies = [], dying = [], tracers = [], streak = 0, lastKillAt = -99, shotKills = 0;
const ray = new THREE.Raycaster();

function newState() {
  return {
    state: 'menu', keys: {}, locked: false, fallback: false, t: 0, hp: 100, ammo: GUN.ammo, shots: 0, hits: 0, kills: 0,
    x: level.start.x, z: level.start.z, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, accum: 0, last: performance.now(),
    fireCd: 0, speed: 0, stepIdx: 0, rng: mulberry32(seed ^ 0x9e3779b9), tickSec: 0, bonus: 0, headshots: 0, ads: false, adsT: 0, bloom: 0, clickBuf: 0,
  };
}

// (re)build the ghost for the current source: your own best locally, or today's #1 fetched from the shared backend
function applyGhostSource() {
  if (ghost) ghost.dispose();
  ghostOwner = null; lastDelta = null;
  ghost = ghostData ? new GhostPlayer(ghostData, scene) : null;
  if (ghost) ghost.setEnabled(ghostSource !== 'off');
  if (ghostSource !== 'top1') return;
  const key = ghostKey, day = seed;
  Promise.resolve(getNet().getGhost(day, 'top1')).then((g) => {
    if (key !== ghostKey || ghostSource !== 'top1') return; // the level or the choice changed while fetching
    if (!g || !g.data || !Array.isArray(g.data.s)) { toast("No shared ghost yet - racing your best", 1800); return; }
    if (ghost) ghost.dispose();
    ghost = new GhostPlayer(g.data, scene); ghost.setEnabled(true); ghostOwner = g.handle || null; lastDelta = null;
  }).catch(() => { if (key === ghostKey) toast("Could not load the shared ghost - racing your best", 1800); });
}

function loadLevel() {
  for (const e of enemies.concat(dying)) scene.remove(e.mesh);
  enemies = []; dying = [];
  if (stage) { stage.dispose(); stage = null; }
  if (world) world.dispose();
  if (vm) { camera.remove(vm.group); camera.remove(vm.fillA); camera.remove(vm.fillB); }
  UNI = universeForSeed(seed, { look: themeOverride });
  if (variantOverride && DEV) UNI = { ...UNI, variant: variantOverride };
  TWIST = TWISTS[twistOverride || UNI.twist];
  const wkey = weaponOverride || UNI.weapon, base = WEAPONS[wkey];
  GUN = { ...base, key: wkey, ammo: Math.max(4, Math.round(base.ammo * (TWIST.ammoMul || 1))) };
  TIME_LIMIT = TWIST.timeLimit || 75; BODY_DMG = TWIST.bodyDmg ?? 1;
  level = generateLevel(seed, UNI.look, TWIST.level || {});
  applyRenderer(renderer, scene, camera, resolveLook(UNI.look, UNI.variant));
  world = buildWorld(level, scene, resolveLook(UNI.look, UNI.variant));
  document.body.classList.toggle('bright', !!world.theme.outline); // snow worlds: stronger HUD shadows
  world.setExitOpen(true);
  if (TWIST.fogMul) scene.fog.density *= TWIST.fogMul;
  fogBase = scene.fog.density;
  if (TWIST.exposureMul) renderer.toneMappingExposure *= TWIST.exposureMul;
  if (TWIST.dim) world.group.traverse((o) => { if (o.isAmbientLight || o.isHemisphereLight) o.intensity *= TWIST.dim; });
  vm = makeViewmodel();
  const keys = S ? S.keys : {}, locked = S ? S.locked : false, fallback = S ? S.fallback : false;
  streak = 0; lastKillAt = -99;
  S = newState(); S.keys = keys; S.locked = locked; S.fallback = fallback; S.state = inTitle ? 'title' : 'menu';
  vm.group.visible = !inTitle; vmRaise = 1;
  spawnEnemies();
  // ghost: your best run of exactly this daily setup (seed + twist + weapon + theme)
  ghostKey = ghostKeyFor(seed, twistOverride || UNI.twist, wkey, level.theme);
  ghostData = loadGhost(ghostKey);
  applyGhostSource();
  recorder.reset(); lastDelta = null;
  $('osub').textContent = `${ZONES[level.theme].name}\nTODAY: ${TWIST.label}  -  ${TWIST.blurb}\nWEAPON: ${GUN.label}  -  ${GUN.perk}`;
  $('osub').style.whiteSpace = 'pre-line';
  $('wname').textContent = `${GUN.label}  /  ${TWIST.label}`;
  if (menuSpace) { menuSpace.dispose(); menuSpace = null; }
  if (inTitle) { stage = buildStage(scene, level, UNI); setPre(true); menuSpace = buildSpaceIntro(UNI, seed); menuSpace.menuShift = 0.17; }
  refreshMenu();
}

function spawnEnemies() {
  level.enemies.forEach((d, i) => {
    const e = {
      T: ENEMY_TYPES[d.type], cell: d.cell, hp: ENEMY_TYPES[d.type].hp, alive: true, state: 'idle', aware: false, timer: 0, alertT: 0,
      bob: i, face: d.face, baseFace: d.face, phase: i * 1.7, kick: 0, flinch: 0, flashT: 0, px: d.x, pz: d.z,
      strafeDir: 1, strafeT: 0, raise: 0, swing: 0, moving: false,
    };
    Object.assign(e, makeEnemy(d.type, { look: UNI.look, ...UNI.hostiles[d.type] }));
    if (world.theme.outline) styleForBrightWorld(e, world.theme.outline);
    e.hitAll = e.bodyMeshes.concat(e.headMeshes);
    e.mesh.position.set(d.x, 0, d.z); e.mesh.rotation.y = d.face;
    if (e.T.laser) {
      e.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xff2a20 }));
      e.laser.visible = false; e.laser.frustumCulled = false; scene.add(e.laser);
    }
    scene.add(e.mesh); enemies.push(e);
  });
}

function makeViewmodel() {
  const v = buildViewmodel(GUN.key);
  camera.add(v.group);
  const fillA = new THREE.PointLight(0xffc880, 0, 16, 1.6); fillA.position.set(0.2, -0.05, -1.1); camera.add(fillA);
  const fillB = new THREE.PointLight(0xffe0b8, 0.9, 4.5, 2); fillB.position.set(0, 0.25, 0.1); camera.add(fillB);
  const mf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: v.flashColor, transparent: true, opacity: 0.95 }));
  mf.position.set(...v.muzzle); mf.scale.setScalar(v.flashSize); mf.visible = false; v.group.add(mf);
  return { ...v, mf, fillA, fillB, kick: 0, flash: 0 };
}

// ---------------- helpers ----------------
function toast(text, ms = 1200) {
  const el = $('toast'); el.textContent = text; el.style.opacity = 1;
  clearTimeout(toast.h); toast.h = setTimeout(() => (el.style.opacity = 0), ms);
}
function pulseBody(cls) { document.body.classList.add(cls); setTimeout(() => document.body.classList.remove(cls), 110); }
function pan(e) {
  const dx = e.mesh.position.x - S.x, dz = e.mesh.position.z - S.z, d = Math.hypot(dx, dz) || 1;
  return { dist: d, pan: (dx * Math.cos(S.yaw) - dz * Math.sin(S.yaw)) / d };
}
function los(from, to) {
  const dir = to.clone().sub(from), dist = dir.length();
  ray.set(from, dir.normalize()); ray.far = dist;
  return ray.intersectObjects(world.solids(), false).length === 0;
}
const alive = () => enemies.filter((e) => e.alive).length;
const cellAt = (x, z) => (level.cells.find((c) => x >= c.x0 && x <= c.x1 && z <= c.z0 && z >= c.z1) || level.cells[0]).idx;

function hurtPlayer(dmg, from) {
  S.hp = Math.max(0, S.hp - dmg);
  const d = $('dmg'); d.style.opacity = 1; setTimeout(() => (d.style.opacity = 0), 140);
  playHurt();
  const dx = from.x - S.x, dz = from.z - S.z, sy = Math.sin(S.yaw), cy = Math.cos(S.yaw);
  const h = $('hurt');
  h.style.transform = `rotate(${(Math.atan2(dx * cy + dz * -sy, dx * -sy + dz * -cy) * 180) / Math.PI}deg)`;
  h.style.opacity = 1; clearTimeout(hurtPlayer.h); hurtPlayer.h = setTimeout(() => (h.style.opacity = 0), 450);
}

function alertEnemy(e, delay = 0, chain = true) {
  if (e.aware || !e.alive) return;
  e.aware = true; e.state = 'react'; e.timer = delay + 0.22 + S.rng() * 0.22; e.alertT = 1.2;
  const p = pan(e); playEnemy(e.T.name + '_notice', p.dist, p.pan);
  if (chain) for (const o of enemies)
    if (o !== e && o.alive && !o.aware && Math.hypot(o.mesh.position.x - e.mesh.position.x, o.mesh.position.z - e.mesh.position.z) < 9 && S.rng() < 0.7) alertEnemy(o, 0.3, false);
}

function killEnemy(e, headshot, dist = 0) {
  e.alive = false; S.kills++; if (headshot) S.headshots++;
  const p = pan(e); playEnemy('die', p.dist, p.pan);
  streak = S.t - lastKillAt < (GUN.chainWindow || 4) ? streak + 1 : 1; lastKillAt = S.t; shotKills++; recorder.kill(S.t);
  playKill(headshot, streak, p.dist, p.pan);
  let perk = '';
  let want = (headshot ? STEAL.head : STEAL.kill) + Math.min(STEAL.chainMax, streak - 1) * STEAL.chain;
  if (GUN.key === 'carbine' && dist >= 14) { want += 2; perk = '  LONG SHOT'; }
  if (GUN.headTime && headshot) { want += GUN.headTime; perk = '  PRECISION'; }
  const got = Math.max(0, Math.min(want, STEAL.cap - S.bonus)); S.bonus += got;
  if (got > 0) stealPopup(got);
  toast((headshot ? 'Headshot  ' : 'Kill  ') + e.T.name.toUpperCase() + (streak > 1 ? `  x${streak}` : '') + perk, 850);
  e.nameTag.visible = false;
  e.dyT = 0.45; e.alert.visible = false; e.ui.visible = false; if (e.laser) e.laser.visible = false;
  dying.push(e);
}

function stealPopup(sec) {
  const el = $('steal'); el.textContent = `+${sec.toFixed(0)}s`;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); // restart the CSS animation
}

const spreadNow = () => (GUN.ads && S.adsT > 0.5 ? GUN.adsSpread : GUN.spread) + S.bloom + Math.min(1, S.speed / SPEED) * 0.012;

function fire() {
  if (S.fireCd > 0) return;
  if (S.ammo <= 0) { S.fireCd = 0.3; S.clickBuf = 0; playUi('empty'); return; }
  S.clickBuf = 0;
  S.ammo--; S.shots++; S.fireCd = GUN.rate; playGun(GUN.sfx); recorder.shot(S.t);
  const sp = spreadNow();
  if (GUN.bloom) S.bloom = Math.min(GUN.bloomMax || 0.06, S.bloom + GUN.bloom);
  vm.kick = vm.kickZ; vm.flash = 0.05; vm.fillA.intensity = 90; vm.mf.visible = true; vm.mf.scale.setScalar(vm.flashSize * (0.8 + Math.random() * 0.5));
  for (const e of enemies) if (e.alive && !e.aware && Math.hypot(e.mesh.position.x - S.x, e.mesh.position.z - S.z) < 15) alertEnemy(e, 0.15, false);
  const o = new THREE.Vector3(S.x, 1.6, S.z);
  const targets = world.solids().concat(enemies.filter((e) => e.alive).flatMap((e) => e.hitAll));
  let landed = false, ricochet = null, nothingDamaged = false;
  shotKills = 0;
  const pelletHits = new Map();
  for (let p = 0; p < GUN.pellets; p++) {
    const dir = new THREE.Vector3(0, 0, -1)
      .applyEuler(new THREE.Euler(S.pitch + (Math.random() - 0.5) * 2 * sp, S.yaw + (Math.random() - 0.5) * 2 * sp, 0, 'YXZ'));
    ray.set(o, dir); ray.far = 70;
    const hit = ray.intersectObjects(targets, false)[0];
    let end = o.clone().addScaledVector(dir, 40);
    if (hit) {
      end = hit.point.clone();
      const e = enemies.find((en) => en.alive && en.hitAll.includes(hit.object));
      if (e) {
        // shotgun: damage fades with range, and a far pellet can't one-shot a head
        const fall = GUN.falloff ? Math.min(1, Math.max(0.25, 1.25 - hit.distance / 16)) : 1, far = GUN.falloff && hit.distance > 12;
        const isHead = e.headMeshes.includes(hit.object);
        const head = isHead && !far, dmg = GUN.dmg * BODY_DMG * fall * (far && isHead ? 2 : 1);
        alertEnemy(e, 0, true); e.aware = true;
        pelletHits.set(e, (pelletHits.get(e) || 0) + 1);
        if (head) { landed = true; pulseBody('head'); playHit(true); killEnemy(e, true, hit.distance); }
        else if (dmg > 0) { landed = true; e.hp -= dmg; e.flinch = 0.12; pulseBody('hit'); playHit(false); if (e.hp <= 0) killEnemy(e, false, hit.distance); }
        else { nothingDamaged = true; ricochet = hit.distance; } // headshots-only twist: body shots bounce off
      } else ricochet = hit.distance;
    }
    if (GUN.pellets === 1 || p < 3) {
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([o.clone().addScaledVector(dir, 0.9).add(new THREE.Vector3(0.18, -0.18, 0)), end]),
        new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.55 }));
      scene.add(ln); tracers.push({ ln, life: 0.05 });
    }
  }
  if (GUN.knockback) // shotgun blast shoves and staggers whatever it hit (interrupts attacks)
    for (const [e, n] of pelletHits) if (e.alive) {
      const dx = e.mesh.position.x - S.x, dz = e.mesh.position.z - S.z, d = Math.hypot(dx, dz) || 1, k = GUN.knockback * Math.min(1, n / 3);
      moveEnemy(e, (dx / d) * k, (dz / d) * k); e.stagger = GUN.stagger; e.flinch = 0.18;
    }
  if (GUN.multiTime && shotKills >= 2) { const g2 = Math.min(STEAL.cap - S.bonus, (shotKills - 1) * GUN.multiTime); if (g2 > 0) { S.bonus += g2; stealPopup(g2); toast(`BREACH x${shotKills}`, 900); } }
  if (landed) S.hits++;
  if (ricochet != null) playRicochet(ricochet * 0.3, 0);
  if (nothingDamaged && !landed) toast('Aim for the head', 500);
}

function moveEnemy(e, dx, dz) {
  const p = e.mesh.position; let moved = false;
  if (!level.hitsWall(p.x + dx, p.z, 0.5)) { p.x += dx; moved = true; }
  if (!level.hitsWall(p.x, p.z + dz, 0.5)) { p.z += dz; moved = true; }
  if (moved) e.moving = true;
}
function blocked(x, z) {
  if (level.hitsWall(x, z, 0.4)) return true;
  return enemies.some((n) => n.alive && Math.hypot(x - n.mesh.position.x, z - n.mesh.position.z) < 0.95);
}
const hitChance = (e) => e.T.acc * (S.speed < 2.5 ? 1 : e.T.name === 'sniper' && S.speed > 5 ? 0.35 : 0.62);

// ---------------- simulation ----------------
function step() {
  if (S.state !== 'play') return;
  S.t += DT; S.fireCd = Math.max(0, S.fireCd - DT);
  const fwd = (S.keys.KeyW ? 1 : 0) - (S.keys.KeyS ? 1 : 0), strafe = (S.keys.KeyD ? 1 : 0) - (S.keys.KeyA ? 1 : 0);
  const sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), len = Math.hypot(strafe, fwd) || 1, on = strafe || fwd ? 1 : 0;
  S.adsT += ((S.ads && GUN.ads ? 1 : 0) - S.adsT) * Math.min(1, DT * 14);
  S.bloom = Math.max(0, S.bloom - (GUN.bloomDecay || 0.1) * DT);
  S.clickBuf = Math.max(0, S.clickBuf - DT);
  const spd = SPEED * (GUN.moveMul || 1) * (GUN.ads ? 1 - (1 - GUN.ads.moveMul) * S.adsT : 1);
  const tx = ((strafe * cy - fwd * sy) / len) * spd * on, tz = ((-strafe * sy - fwd * cy) / len) * spd * on;
  const approach = (v, t) => v + clamp(t - v, -ACCEL * DT, ACCEL * DT);
  S.vx = approach(S.vx, tx); S.vz = approach(S.vz, tz);
  const nx = S.x + S.vx * DT, nz = S.z + S.vz * DT;
  if (blocked(nx, S.z)) S.vx = 0; else S.x = nx;
  if (blocked(S.x, nz)) S.vz = 0; else S.z = nz;
  S.speed = Math.hypot(S.vx, S.vz); S.bob += S.speed * DT * 1.5;
  recorder.sample(S.t, S.x, S.z, S.yaw);
  const si = Math.floor(S.bob / Math.PI);
  if (si !== S.stepIdx) { S.stepIdx = si; if (S.speed > 1.5) playStep(S.speed / SPEED); }
  S.yaw += ((S.keys.ArrowLeft ? 1 : 0) - (S.keys.ArrowRight ? 1 : 0)) * 2.4 * DT;
  S.pitch = clamp(S.pitch + ((S.keys.ArrowUp ? 1 : 0) - (S.keys.ArrowDown ? 1 : 0)) * 1.6 * DT, -1.4, 1.4);
  if (S.locked && (GUN.auto ? S.keys.Fire : S.clickBuf > 0)) fire();

  const eye = new THREE.Vector3(S.x, 1.6, S.z);
  for (const e of enemies) {
    if (!e.alive) continue;
    const T = e.T, p = e.mesh.position, dx = S.x - p.x, dz = S.z - p.z, dist = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
    const from = new THREE.Vector3(p.x, 1.7, p.z);
    e.moving = false; e.bob += DT * 3;
    e.alertT = Math.max(0, e.alertT - DT); e.kick = Math.max(0, e.kick - DT * 4); e.flinch = Math.max(0, e.flinch - DT);
    e.flashT = Math.max(0, e.flashT - DT); e.swing = Math.max(0, e.swing - DT * 5);
    if (e.stagger > 0) { // shotgun blast: attacks interrupted
      e.stagger -= DT;
      if (e.state === 'windup' || e.state === 'chase') { e.state = T.melee ? 'chase' : 'windup'; e.timer = T.windup; }
      continue;
    }
    const want = wrapAngle((e.aware ? ang : e.baseFace + Math.sin(S.t * 0.7 + e.phase) * 0.7) - e.face), maxTurn = (e.aware ? T.turn : 1.6) * DT;
    e.face += clamp(want, -maxTurn, maxTurn);
    const facing = Math.abs(wrapAngle(ang - e.face)) < 0.35;
    if (!e.aware) {
      if (S.t > 2 && dist < T.range && los(from, eye) && (dist < 4.5 || Math.abs(wrapAngle(ang - e.face)) < 1.25)) alertEnemy(e, 0, true);
    } else if (e.state === 'react') {
      e.timer -= DT; if (e.timer <= 0) { e.state = T.melee ? 'chase' : 'windup'; e.timer = T.windup; }
    } else if (T.melee) {
      if (e.state === 'chase') {
        if (dist > 1.7) { const m = T.speed * DT; moveEnemy(e, (dx / dist) * m, (dz / dist) * m); } else { e.state = 'windup'; e.timer = T.windup; }
      } else if (e.state === 'windup') {
        e.timer -= DT;
        if (e.timer <= 0) { if (dist < 2.5 && S.rng() < T.acc) hurtPlayer(T.dmg, p); e.swing = 1; const pn = pan(e); playEnemy('swing', pn.dist, pn.pan); e.state = 'cool'; e.timer = T.cd; }
      } else if (e.state === 'cool') { e.timer -= DT; if (e.timer <= 0) e.state = 'chase'; }
      e.raise += ((e.state === 'windup' || e.state === 'chase' ? 1 : 0) - e.raise) * 0.2;
    } else {
      if (e.state === 'windup') {
        if (facing) e.timer -= DT;
        if (e.laser) e.alertT = Math.max(e.alertT, 0.15);
        if (e.timer <= 0) {
          if (los(from, eye) && S.rng() < hitChance(e)) hurtPlayer(T.dmg, p);
          const pn = pan(e); playShot(T.shot, pn.dist, pn.pan);
          const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, eye.clone().add(new THREE.Vector3(0, -0.3, 0))]), new THREE.LineBasicMaterial({ color: 0xff7040, transparent: true, opacity: 0.8 }));
          scene.add(ln); tracers.push({ ln, life: 0.07 });
          e.kick = 1; e.flashT = 0.07; e.state = 'cool'; e.timer = T.cd; e.alertT = 0.3;
        }
      } else if (e.state === 'cool') {
        e.timer -= DT; if (e.timer <= 0) { e.state = 'windup'; e.timer = T.windup; e.alertT = Math.max(e.alertT, 0.5); }
      }
      if (T.strafe && e.state === 'cool' && dist > 3) {
        e.strafeT -= DT; if (e.strafeT <= 0) { e.strafeDir = S.rng() < 0.5 ? -1 : 1; e.strafeT = 0.7 + S.rng() * 0.9; }
        const m = T.strafe * DT * e.strafeDir; moveEnemy(e, Math.cos(ang) * m, -Math.sin(ang) * m);
      }
      e.raise += ((e.state === 'windup' ? 1 : 0) - e.raise) * 0.25;
    }
  }
  if (Math.hypot(S.x - level.exit.x, S.z - level.exit.z) < 1.7) endRun('CLEAR');
  const left = remaining();
  if (left < 10 && Math.floor(S.t) !== S.tickSec) { S.tickSec = Math.floor(S.t); playUi('tick'); }
  if (S.hp <= 0) endRun('DEAD'); else if (left <= 0) endRun('TIME UP');
}

function scoreOf() {
  return scoreParts({ t: S.t, hp: S.hp, shots: S.shots, hits: S.hits, ammo: S.ammo, ammoMax: GUN.ammo, kills: S.kills, total: level.enemies.length, weights: TWIST.weights, timeLimit: TIME_LIMIT });
}

function endRun(kind) {
  if (S.state !== 'play') return;
  S.state = 'end'; document.exitPointerLock?.(); S.keys.Fire = false;
  setIntensity(0.1);
  if (kind === 'CLEAR') playUi('clear');
  const r = scoreOf(), final = finalScore(r, kind), flawless = kind === 'CLEAR' && S.kills === r.total;
  let ghostDelta = null, newBest = false, note = '';
  const ghostRec = kind === 'CLEAR' ? recorder.finish({ score: final, t: S.t, kills: S.kills, hp: S.hp, weapon: GUN.key, twist: TWIST.label, theme: level.theme, seed }) : null;
  if (kind === 'CLEAR') {
    const prev = ghostData, better = !prev || final > prev.score;
    if (prev) ghostDelta = S.t - prev.t;
    if (better) {
      const ok = saveGhost(ghostKey, ghostRec);
      newBest = ok; if (!ok) note = 'COULD NOT SAVE GHOST (STORAGE BLOCKED)';
    } else note = `GHOST STILL FASTER: BEST ${prev.score}`;
  }
  const result = { kind, score: final, t: S.t, bonus: S.bonus, hp: S.hp, hpP: r.hpP, timeP: r.timeP, acc: r.acc, accP: Math.round(r.acc * 100), ammo: S.ammo, ammoMax: GUN.ammo, ammoP: r.ammoP, kills: S.kills, total: r.total, mult: r.mult, headshots: S.headshots, flawless, ghostDelta, newBest, note, universe: UNI };
  $('sv').textContent = final;
  showEnd(result, {
    onRetry: () => { hideEnd(); loadLevel(); beginPlay(); lockPointer(); },
    onMenu: () => toTitle(),
    onBoard: () => openLeaderboard(seed, { dev: DEV, today }),
  });
  const unranked = isUnranked({ dev: DEV, seed, today, overrides: [themeOverride, twistOverride, weaponOverride, variantOverride], search: location.search });
  const payload = buildRunPayload(result, { day: seed, universe: UNI.n, twist: twistOverride || UNI.twist, weapon: GUN.key, look: level.theme, unranked, shots: S.shots, hits: S.hits, ghost: ghostRec });
  getNet().submitRun(payload).then((res) => setEndRank(rankLine(res)), () => {});
  window.__result = { kind, t: S.t, hp: S.hp, kills: S.kills, total: r.total, final, flawless };
  document.body.classList.remove('urgent');
}

function showOverlay(title, sub, btn, extra = false) {
  $('otitle').textContent = title; $('obtn').textContent = btn; $('overlay').classList.remove('hidden');
  if (sub != null) $('otext').textContent = sub;
  $('oextra').classList.toggle('hidden', !extra); $('oMusic').textContent = 'Music: ' + (isMuted() ? 'off' : 'on');
}
const MENU_TEXT = 'WASD move   MOUSE aim   CLICK shoot\nHeadshot = instant kill.   Free exit (green gate).\nKILLS STEAL TIME: +2 s, headshot +4 s, chains +1 each.\nR restart   M music   Q main menu';

// begin the run on the already-loaded level
function beginPlay(fromIntro = false) {
  S.state = 'play'; if (!fromIntro) { setPre(false); if (stage) { stage.dispose(); stage = null; } } S.last = performance.now(); S.accum = 0;
  $('overlay').classList.add('hidden'); document.body.classList.remove('urgent'); $('sv').textContent = '--';
  if (!fromIntro) startMusic(moodFor(UNI)); setIntensity(0.3);
  Promise.resolve(getNet().beginRun && getNet().beginRun(seed)).catch(() => {}); // shared backend: ask for a signed run token (no-op locally)
  toast(`${TWIST.label}  -  ${TWIST.blurb}`, 3200);
  setTimeout(() => { if (S.state === 'play') toast(`${GUN.label}: ${GUN.perk}`, 3400); }, 3500);
}
function lockPointer() {
  try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch {}
  clearTimeout(lockPointer.h);
  lockPointer.h = setTimeout(() => { if (document.pointerLockElement !== canvas && (S.state === 'play' || S.state === 'intro' || S.state === 'briefing')) { S.locked = true; S.fallback = true; } }, 450);
}
// load a fresh level. With the mouse still captured, go straight in; otherwise wait for a click
// (browsers only grant pointer lock on a click, so a keyboard restart can't re-capture the mouse).
function restart() {
  hideEnd();
  if (S.state === 'title') return reloadInMenu();
  if (S.state === 'intro') return;
  loadLevel();
  if (document.pointerLockElement === canvas) beginPlay();
  else { S.state = 'menu'; stopMusic(); showOverlay('DAILY FPS', MENU_TEXT, 'CLICK TO START'); }
}

// ---------------- menu / loading / intro ----------------
// Waits n animation frames, but never hangs: a hidden tab or embedded viewer can throttle requestAnimationFrame, so each frame also has a 250 ms timeout.
const frames = (n = 1) => new Promise((resolve) => {
  const next = () => { let done = false; const go = () => { if (done) return; done = true; if (--n <= 0) resolve(); else next(); }; requestAnimationFrame(go); setTimeout(go, 250); };
  next();
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ui = (k) => { if (audioOn) playCine(k); };
// presentation mode: hides the HUD, thins the fog so aerial shots read, opens bunker ceilings
function setPre(on) {
  document.body.classList.toggle('pre', on);
  if (!world) return;
  if (scene.fog && fogBase) scene.fog.density = on ? fogBase * 0.4 : fogBase;
  world.setCeilings(!on);
  if (vm) vm.group.visible = !on;
}
function setLoad(p, text) { $('lbar').firstElementChild.style.width = Math.round(p * 100) + '%'; if (text) $('lstat').textContent = text; }
function refreshMenu() {
  const z = ZONES[level.theme], gh = ghostData;
  $('uniN').textContent = UNI.n; $('uniW').textContent = UNI.world;
  $('mNo').textContent = contractNo(seed); $('mDate').textContent = prettyDate(seed);
  const isToday = seed === today; $('mBadge').textContent = isToday ? 'TODAY' : 'PAST MAP'; $('mBadge').classList.toggle('past', !isToday);
  $('dNext').disabled = seed >= today; $('dPrev').disabled = seed <= shiftSeed(today, -30);
  $('bZone').firstChild.textContent = z.name; $('bZoneL').textContent = z.place + '. ' + z.line;
  $('bTwist').firstChild.textContent = TWIST.label; $('bTwistL').textContent = TWIST.blurb;
  $('bWeap').firstChild.textContent = GUN.label; $('bWeapL').textContent = GUN.perk;
  $('bHost').textContent = level.enemies.length + '  /  ' + TIME_LIMIT + ' s on the clock';
  $('bBest').textContent = gh ? `${gh.score.toLocaleString()} pts  -  ${gh.t.toFixed(1)} s` : 'not set - clear it to record your ghost';
  $('bGhost').textContent = 'Ghost: ' + GHOST_LABEL[ghostSource]; $('bMusic').textContent = 'Music: ' + (isMuted() ? 'off' : 'on');
  $('lzone').textContent = `${z.name}  -  ${TWIST.label}  -  ${GUN.label}`; $('lzone').classList.add('on');
}
setInterval(() => { if (S && S.state === 'title') $('mDrop').textContent = fmtCountdown(untilNextDrop()); }, 1000);
$('mDrop').textContent = fmtCountdown(untilNextDrop());

// full-screen loading page (boot + switching days/maps in the menu)
async function withLoading(label, fn, minMs = 0) {
  const L = $('loading'), t0 = performance.now();
  $('ltip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  L.classList.remove('hidden', 'fade'); L.style.display = 'flex'; setLoad(0.08, label);
  await frames(2); setLoad(0.35, 'Generating zone');
  await frames(1); await fn(); setLoad(0.8, 'Compiling shaders');
  await frames(1); setPresentFrame(); post.render(); if (menuSpace) { menuSpace.idle(0); renderer.render(menuSpace.scene, menuSpace.camera); } await frames(2); setLoad(1, 'Ready');
  const wait = minMs - (performance.now() - t0); if (wait > 0) await sleep(wait);
  L.classList.add('fade'); await sleep(620); L.style.display = 'none';
}
function setPresentFrame() { if (stage) menuShot(camera, level, S.yaw, performance.now() / 1000); }
function showBootError(msg) {
  const L = $('loading'); if (!L || L.style.display === 'none') return;
  $('lstat').textContent = 'ERROR: ' + String(msg).slice(0, 160); $('lstat').style.color = '#ff7a5a';
  $('ltip').textContent = 'Something failed while loading. Open the browser console (F12) and send me the red text.';
}
addEventListener('error', (e) => showBootError(e.message));
addEventListener('unhandledrejection', (e) => showBootError(e.reason && e.reason.message || e.reason));
async function boot() {
  try { await boot2(); } catch (e) { console.error(e); showBootError(e && e.message || e); }
}
async function boot2() {
  if (window.__failBoot) throw new Error('forced boot failure');
  $('menu').classList.add('hidden');
  await withLoading('Starting', async () => { setLoad(0.5, 'Building world'); loadLevel(); await frames(1); setLoad(0.7, 'Casting the lineup'); }, 2200);
  $('menu').classList.remove('hidden'); ui('hover'); window.__booted = true;
}
async function reloadInMenu() { // T / Y / U / N / day arrows while on the title screen
  $('menu').classList.add('hidden');
  await withLoading('Loading zone', async () => { loadLevel(); }, 700);
  $('menu').classList.remove('hidden');
}
function changeDay(d) {
  const s2 = shiftSeed(seed, d); if (s2 > today || s2 < shiftSeed(today, -30)) return;
  seed = s2; themeOverride = twistOverride = weaponOverride = null; ui('click'); reloadInMenu();
}

const CAPS = () => {
  const z = ZONES[level.theme], u = UNI;
  return [
    { t0: 0.3, t1: 2.9, l1: `UNIVERSE <span class="z">${u.n}</span>`, l2: u.world },
    { t0: 3.0, t1: 4.4, l1: 'MERIDIAN <span class="z">2091</span>', l2: `CONTRACT #${contractNo(seed)}  -  ${prettyDate(seed)}` },
    { t0: 5.3, t1: 8.3, l1: `<span class="z">${z.name}</span>`, l2: `${level.enemies.length} HOSTILES  -  ${TIME_LIMIT} SECONDS  -  EVERY KILL STEALS TIME BACK` },
    { t0: 8.6, t1: 11.0, l1: 'THE SYNDICATE SELLS TIME', l2: 'One zone a day. The same for every runner on Earth.' },
  ];
};
let caps = [];
function startIntro() {
  inTitle = false; S.state = 'intro'; S.keys = {};
  $('menu').classList.add('hidden'); $('overlay').classList.add('hidden');
  const c = $('cine'); c.classList.remove('hidden'); void c.offsetWidth; c.classList.add('on'); $('cap').innerHTML = ''; capIdx = -1;
  caps = CAPS();
  stage.setLineup(false); introT = 0; spaceCut = false; intro = buildIntro(level, S.yaw);
  space = menuSpace || buildSpaceIntro(UNI, seed); menuSpace = null; markers = addLayoutMarkers(scene, level); setFlash(0, 0);
  startMusic(moodFor(UNI)); setIntensity(0.12); ui('riser');
}
function finishIntro(skipped) {
  if (S.state !== 'intro') return;
  intro = null; stage.dispose(); stage = null; setPre(false);
  if (space) { space.dispose(); space = null; } if (markers) { markers.dispose(); markers = null; } setFlash(0, 0);
  const c = $('cine'); c.classList.remove('on'); setTimeout(() => c.classList.add('hidden'), 1000);
  $('cap').innerHTML = '';
  const g = $('goflash'); g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); ui('go');
  camera.fov = 78; camera.updateProjectionMatrix();
  beginPlay(true); vmRaise = 0;
  if (document.pointerLockElement !== canvas && !S.fallback) { S.state = 'paused'; S.keys = {}; showOverlay('PAUSED', MENU_TEXT, 'RESUME', true); }
}
function openBriefing(universe, onDone) {
  S.state = 'briefing'; $('menu').classList.add('hidden'); briefing.open(universe, onDone);
}
function cancelBriefing() { // Esc / lost pointer lock: abandon the whole PLAY flow and go back to the menu
  if (S.state !== 'briefing') return;
  briefing.close(); S.state = 'title'; $('menu').classList.remove('hidden'); document.exitPointerLock?.();
}
function toTitle() {
  hideEnd(); // back to the main menu from pause / end screen
  stopMusic(); document.exitPointerLock?.(); inTitle = true; $('overlay').classList.add('hidden');
  S.state = 'title'; reloadInMenu();
}
function setFlash(opacity, sec) { const f = $('flash'); f.style.transition = sec ? `opacity ${sec}s ease-in-out` : 'none'; f.style.opacity = opacity; }
const inSpace = () => S.state === 'intro' && space && introT < space.duration;
function introFrame(dt) {
  introT += dt;
  const sd = space.duration;
  if (introT < sd) {
    space.apply(introT);
    if (introT > sd - 0.35) setFlash(1, 0.35); // white-out hides the cut from space to the zone
  } else {
    if (!spaceCut) { spaceCut = true; setFlash(0, 0.6); }
    const r = intro.apply(camera, introT - sd);
    stage.showOperator(!r.nearHead);
    stage.update(performance.now() / 1000);
  }
  const ci = caps.findIndex((c) => introT >= c.t0 && introT < c.t1);
  if (ci !== capIdx) { capIdx = ci; $('cap').innerHTML = ci >= 0 ? `<div class="l1 hl">${caps[ci].l1}</div><div class="l2">${caps[ci].l2}</div>` : ''; if (ci >= 0) ui('whoosh'); }
  if (introT >= sd + intro.duration) finishIntro(false);
}

// ---------------- input ----------------
addEventListener('keydown', (e) => {
  if (!S) return;
  if (!$('lb').classList.contains('hidden') || !$('prof').classList.contains('hidden')) { if (e.code === 'Escape') closeScreens(); return; } // typing a handle must not trigger game keys
  S.keys[e.code] = true;
  if (S.state === 'briefing') {
    if (e.code === 'Escape') cancelBriefing(); else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); briefing.next(); } else if (e.code === 'ArrowLeft') briefing.back();
    return;
  }
  if (S.state === 'intro') {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') finishIntro(true);
    else if (e.code === 'KeyR') { finishIntro(true); restart(); } // R: skip the intro and restart the run
    return;
  }
  if (S.state === 'title') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('play').click(); return; } if (e.code === 'KeyM') { toggleMute(); refreshMenu(); return; } }
  if (e.code === 'KeyQ' && (S.state === 'paused' || S.state === 'end' || S.state === 'menu')) { toTitle(); return; }
  if (S.state === 'end' && e.code === 'Enter') { restart(); return; }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyG') { cycleGhost(); toast('Ghost: ' + GHOST_LABEL[ghostSource], 900); }
  if (e.code === 'KeyM') toast(toggleMute() ? 'Music off' : 'Music on', 800);
  if (e.code === 'KeyR') restart();
  if (DEV && e.code === 'KeyT') { themeOverride = THEMES[(THEMES.indexOf(themeOverride || level.theme) + 1) % THEMES.length]; restart(); }
  if (DEV && e.code === 'KeyY') { twistOverride = TWIST_KEYS[(TWIST_KEYS.indexOf(twistOverride || UNI.twist) + 1) % TWIST_KEYS.length]; restart(); }
  if (DEV && e.code === 'KeyU') { weaponOverride = WEAPON_KEYS[(WEAPON_KEYS.indexOf(weaponOverride || UNI.weapon) + 1) % WEAPON_KEYS.length]; restart(); }
  if (DEV && e.code === 'KeyN') { seed++; themeOverride = twistOverride = weaponOverride = null; restart(); }
});
addEventListener('keyup', (e) => { if (S) S.keys[e.code] = false; });
document.addEventListener('pointerdown', () => { audioOn = true; resumeAudio(); }, { capture: true });
$('play').addEventListener('click', () => {
  if (!S || S.state !== 'title') return; audioOn = true; resumeAudio(); ui('click');
  const u = UNI;
  // A locked pointer swallows clicks on the briefing buttons, so lock on the user action that ends the briefing instead.
  openBriefing(u, () => { lockPointer(); startIntro(); });
});
$('bMeet').addEventListener('click', () => { if (!S || S.state !== 'title') return; audioOn = true; resumeAudio(); ui('click'); openBriefing(UNI, () => { S.state = 'title'; $('menu').classList.remove('hidden'); }); });
$('bNext').addEventListener('click', () => { ui('click'); briefing.next(); });
$('bBack').addEventListener('click', () => { ui('click'); briefing.back(); });
$('bSkip').addEventListener('click', () => { ui('click'); briefing.finish(); });
$('dPrev').addEventListener('click', () => changeDay(-1)); $('dNext').addEventListener('click', () => changeDay(1));
function cycleGhost() { ghostSource = nextGhostSource(ghostSource, { shared: getNet().name === 'supabase' }); applyGhostSource(); refreshMenu(); }
$('bGhost').addEventListener('click', () => { ui('click'); cycleGhost(); });
$('bMusic').addEventListener('click', () => { toggleMute(); ui('click'); refreshMenu(); });
for (const id of ['bHow', 'bHow2']) $(id).addEventListener('click', () => { ui('click'); $('how').classList.remove('hidden'); });
$('bBoard').addEventListener('click', () => { ui('click'); openLeaderboard(seed, { dev: DEV, today }); });
$('bProf').addEventListener('click', () => { ui('click'); openProfile(); });
$('howX').addEventListener('click', () => { ui('click'); $('how').classList.add('hidden'); });
for (const el of document.querySelectorAll('#menu button')) el.addEventListener('mouseenter', () => ui('hover'));
$('oextra').addEventListener('click', (e) => e.stopPropagation());
$('oRestart').addEventListener('click', () => { resumeAudio(); ui('click'); hideEnd(); loadLevel(); beginPlay(); lockPointer(); });
$('oMusic').addEventListener('click', () => { toggleMute(); ui('click'); $('oMusic').textContent = 'Music: ' + (isMuted() ? 'off' : 'on'); refreshMenu(); });
$('oMenu').addEventListener('click', () => { ui('click'); toTitle(); });
$('overlay').addEventListener('click', () => {
  resumeAudio();
  if (S.state === 'paused') { S.state = 'play'; S.last = performance.now(); $('overlay').classList.add('hidden'); lockPointer(); return; }
  if (S.state === 'end') loadLevel();      // retry: fresh run of the same level
  beginPlay(); lockPointer();
});
document.addEventListener('pointerlockchange', () => {
  if (!S) return; // can fire while the loading screen is still up
  const l = document.pointerLockElement === canvas;
  if (l) S.fallback = false;
  S.locked = l || !!S.fallback;
  if (!l && !S.fallback && S.state === 'briefing') { cancelBriefing(); return; }
  if (!l && !S.fallback && S.state === 'intro') { finishIntro(true); return; }
  if (!l && !S.fallback && S.state === 'play') { // Esc pressed mid-run: pause instead of leaving a dead mouse
    S.state = 'paused'; S.keys = {};
    showOverlay('PAUSED', MENU_TEXT, 'RESUME', true);
  }
});
document.addEventListener('pointerlockerror', () => { S.locked = true; S.fallback = true; });
addEventListener('mousemove', (e) => { if (S && S.locked && S.state === 'play') { const sens = 0.0022 * (GUN.ads ? 1 - (1 - GUN.ads.sens) * S.adsT : 1); S.yaw -= e.movementX * sens; S.pitch = clamp(S.pitch - e.movementY * sens, -1.4, 1.4); } });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousedown', (e) => {
  if (!S) return;
  if (S.state === 'intro') { finishIntro(true); return; }
  if (e.button === 2) { S.ads = true; return; }
  S.keys.Fire = true; S.clickBuf = 0.15;
  if (S.state === 'play' && !S.locked) lockPointer(); // safety net: any click re-captures the mouse during a run
});
addEventListener('mouseup', (e) => { if (!S) return; if (e.button === 2) S.ads = false; else S.keys.Fire = false; });

// ---------------- frame ----------------
const tmp = new THREE.Vector3();
function hud() {
  const left = Math.max(0, remaining());
  $('tv').textContent = `${Math.floor(left / 60)}:${(left % 60).toFixed(1).padStart(4, '0')}`;
  $('ammonum').textContent = S.ammo; $('ammomax').textContent = '/ ' + GUN.ammo;
  $('av').textContent = S.shots ? Math.round((S.hits / S.shots) * 100) + '%' : '--';
  $('hpfill').style.width = S.hp + '%'; $('hpn').textContent = S.hp; $('ev').textContent = alive();
  document.body.classList.toggle('urgent', S.state === 'play' && remaining() < 10);
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (!S) return;
  const dt = Math.min(0.1, (ms - S.last) / 1000);
  S.last = ms; S.accum += dt;
  while (S.accum >= DT) { step(); S.accum -= DT; }
  const mv = clamp(S.speed / SPEED, 0, 1);
  if (S.state === 'title') { if (menuSpace) menuSpace.idle(ms / 1000); else if (stage) { if (!window.__freeCam) menuShot(camera, level, S.yaw, ms / 1000); } if (stage) stage.update(ms / 1000); }
  else if (S.state === 'briefing') { if (stage) stage.update(ms / 1000); }
  else if (S.state === 'intro') introFrame(dt);
  else {
  camera.position.set(S.x, 1.6 + Math.sin(S.bob) * 0.05 * mv, S.z);
  camera.rotation.set(S.pitch, S.yaw, Math.sin(S.bob * 0.5) * 0.008 * mv, 'YXZ');
  const fov = (78 + 7 * mv) * (1 - S.adsT) + (GUN.ads ? GUN.ads.fov : 78) * S.adsT;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * 0.2; camera.updateProjectionMatrix(); }
  }
  vmRaise = Math.min(1, vmRaise + dt * 2.6);
  vm.kick *= vm.recover ** dt;
  const adsK = GUN.ads ? S.adsT : 0, sway = 1 - adsK * 0.8, b0 = vm.base, a0 = vm.ads || vm.base;
  const kr = vm.kick / vm.kickZ || 0;
  vm.group.position.set(
    b0[0] + (a0[0] - b0[0]) * adsK + Math.sin(S.bob * 0.5) * 0.006 * mv * sway + (GUN.key === 'smg' && S.fireCd > 0 ? (Math.random() - 0.5) * 0.006 : 0),
    b0[1] + (a0[1] - b0[1]) * adsK + Math.sin(S.bob) * 0.01 * mv * sway - (1 - vmRaise) * (1 - vmRaise) * 0.5,
    b0[2] + (a0[2] - b0[2]) * adsK + vm.kick);
  vm.group.rotation.x = vm.kick * vm.kickRot;
  vm.group.rotation.z = GUN.key === 'smg' && S.fireCd > 0 ? (Math.random() - 0.5) * 0.03 : 0;
  if (vm.parts.pump) { const t = 1 - clamp(S.fireCd / GUN.rate, 0, 1); vm.parts.pump.position.z = t > 0.35 && t < 0.75 ? -Math.sin(((t - 0.35) / 0.4) * Math.PI) * 0.13 : 0; }
  if (vm.parts.slide) vm.parts.slide.position.z = -0.12 + kr * 0.05;
  if (vm.parts.scope) vm.parts.scope.visible = adsK < 0.6;
  { const sp = spreadNow(); $('cross').style.transform = `scale(${1 + sp * 40})`; $('cross').style.opacity = adsK > 0.5 ? 0.35 : 1; }
  if (vm.flash > 0) { vm.flash -= dt; if (vm.flash <= 0) { vm.fillA.intensity = 0; vm.mf.visible = false; } }
  world.update(ms);
  if (ghost) {
    ghost.update(S.t, camera, S.state === 'play');
    const d = S.state === 'play' ? ghost.delta(S.t, S.x, S.z) : null;
    if (d != null) lastDelta = d;
    const el = $('ghost');
    el.style.display = ghost.enabled && S.state === 'play' ? 'block' : 'none';
    if (lastDelta != null) { el.textContent = `${ghostOwner ? ghostOwner.toUpperCase() : 'GHOST'} ${lastDelta <= 0 ? '' : '+'}${lastDelta.toFixed(1)}s`; el.className = lastDelta <= 0 ? 'ahead' : 'behind'; }
    else { el.textContent = ghostOwner ? ghostOwner.toUpperCase() : 'GHOST'; el.className = ''; }
  } else $('ghost').style.display = 'none';
  for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].life -= dt; if (tracers[i].life <= 0) { scene.remove(tracers[i].ln); tracers.splice(i, 1); } }
  for (const e of enemies) {
    if (!e.alive) continue;
    updateEnemy(e, dt, ms, camera);
    if (e.laser) {
      const on = e.aware && e.state === 'windup'; e.laser.visible = on;
      if (on) { e.muzzle.getWorldPosition(tmp); const a = e.laser.geometry.attributes.position; a.setXYZ(0, tmp.x, tmp.y, tmp.z); a.setXYZ(1, S.x, 1.4, S.z); a.needsUpdate = true; }
    }
  }
  for (let i = dying.length - 1; i >= 0; i--) {
    const e = dying[i]; e.dyT -= dt; updateDying(e, Math.max(0, e.dyT / 0.45));
    if (e.dyT <= 0) { scene.remove(e.mesh); if (e.laser) scene.remove(e.laser); dying.splice(i, 1); }
  }
  if (S.state === 'play') setIntensity(remaining() < 10 ? 1 : enemies.some((e) => e.alive && e.aware) ? 0.8 : 0.3);
  hud(); if (briefing.active) briefing.render(ms / 1000); else if (inSpace()) renderer.render(space.scene, space.camera); else if (S.state === 'title' && menuSpace) renderer.render(menuSpace.scene, menuSpace.camera); else post.render();
}

requestAnimationFrame(frame);
boot();
setTimeout(() => { const L = $('loading'); if (L && L.style.display !== 'none' && !$('lstat').textContent.startsWith('ERROR')) { $('ltip').textContent = 'Still loading... this can take a few seconds on the first visit. If it never finishes, press F12 and send me the console.'; } }, 15000);
window.__game = { THREE, ghostMesh: () => ghost && ghost.mesh.root, start: () => { inTitle = false; $('menu').classList.add('hidden'); if (S.state === 'intro') finishIntro(); else { loadLevel(); beginPlay(); } },
  startIntro, finishIntro, toTitle, get menuSpace() { return menuSpace; }, get stage() { return stage; }, get intro() { return intro; }, setIntroT: (t) => { introT = t; }, fire, step, get S() { return S; }, get level() { return level; }, enemies: () => enemies, scene, camera, los, alive, cellAt };
