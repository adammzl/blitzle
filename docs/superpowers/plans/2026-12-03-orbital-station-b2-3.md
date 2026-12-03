# Orbital station (B2.3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add the `orbital` look: a dark space-station interior, a hovering jellyfish drifter as the rusher, station-crew humans as grunt and sniper, music, variants, and a share of the calendar (seven looks).

**Architecture:** Same pattern as B2.1/B2.2: pure data in `universe-data.js` / `hostile-models.js`, a creature builder in `creatures.js` behind the existing rig (`legs, arm, armL, torsoG, headG, flash, muzzle`, hit lists, `animate(e,dt,ms)`), a world look in `world.js`, calendar generator extended to seven looks.

**Tech Stack:** Vite 5, three.js 0.170 procedural, vitest 2 (node env, no DOM).

**Spec:** `docs/superpowers/specs/2026-12-03-orbital-station-design.md` (approved: "yes"). Builds on the B2.2 plan `2026-12-03-desert-ruins-b2-2.md`.

## Global Constraints
- Procedural primitives only; every built file < 750 KB (`node tests/bundle-size.mjs`); relative base `./`.
- Pure modules (`universe-data.js`, `calendar.js`, `hostile-models.js`) free of DOM/three.js; `creatures.js` stays canvas-free (unit-testable in node).
- Role stats in `enemy-types.js` unchanged. Creature size rule: width <= 1.6, length <= 2.4, height <= 2.6 (hover included), head weak point >= 0.5 m, headshot = instant kill.
- `THEMES` in `level.js` stays the four legacy looks. Days 1-4, ghost key format, legacy fallback unchanged.
- Commit per task `b2.3: <title>`, push branch `b1-universes`, no PRs.

## Review Focus
- `?theme=orbital` on a pre-launch date must not crash (needs `LEGACY.orbital`).
- The jellyfish hovers inside its root: ring, name tag, hit meshes and death/flinch still line up; hit meshes follow the bobbing/pulsing parts; max height <= 2.6 m at every animation state.
- Translucent materials must not break outlines/visibility in a dark world (core and tentacle tips glow; red ring stays); no `bright` styling for this look.
- Tentacle `legs` animate without NaN in every state; briefing and stage rebuild models when the universe changes.
- Existing `LOOK_KEYS` loops in tests (kits, variants, content, creature roles) still pass with seven looks; seam day 90 -> day 1 valid; days 1-4 byte-identical.

---

### Task 1: Jellyfish drifter model and registry
**Files:** Modify `src/creatures.js`, `src/hostile-models.js`, `src/enemies.js` (builder map only); Test `tests/creatures.test.js` (extend).
**Interfaces:** Produces `CREATURES.jellyfish = { role:'rusher', sizeClass:'large', maxHeight:2.6, maxWidth:1.6, maxLength:2.4, headMin:0.5 }`; `JELLYFISH_EXTRAS = ['halo','spines','barnacles','antenna']`; `buildJellyfish(extras?: string[])` returning the same shape as `buildScorpion` (4 `legs` = tentacle clusters, `arm`/`armL` = two long lash tentacles, `torso`, `headG` = glowing core in the dome, `flash`, `muzzle`, `animate`). `CREATURE_BUILDERS.jellyfish = buildJellyfish`.
- [ ] Step 1: extend `tests/creatures.test.js` with jellyfish tests mirroring the scorpion's (size limits, head box >= 0.5, 4 legs, rig members, animate sweep without NaN and <= 2.6 m in idle/walk/raise/swing, hover: lowest dome point above the floor and root-relative ground contact none, each extra adds meshes, unknown extras ignored, `getModel('orbital','rusher','jellyfish')` is a creature, role mismatch is human, `checkCreature('jellyfish')`). Run: expect FAIL.
- [ ] Step 2: implement `buildJellyfish` (translucent dome with ribs, glowing core as head, ~0.9 m hover with bob in `animate`, trailing tentacle clusters, two lash tentacles, pulse-lunge via `raise`, flare via `swing`) and the registry entry; wire into `makeEnemy`. Full suite PASS, build.
- [ ] Step 3: visual check in headless Chromium (`makeEnemy('rusher',{look:'orbital',model:'jellyfish',extras:[]})` states idle/walk/raise/swing next to a human on a dark background); fix unreadable or clipping parts.
- [ ] Step 4: commit `b2.3: Jellyfish drifter model`.

### Task 2: Orbital look data (pure) and crew kits
**Files:** Modify `src/universe-data.js`, `src/hostile-models.js`, `src/lore.js`; Test `tests/orbital-data.test.js`; adjust `tests/hostile-models.test.js` (creature-role filter gains `orbital`) and `tests/universe-content.test.js` (look-count filter for orbital until Task 4).
**Interfaces:** `LOOK_KEYS` gains `'orbital'`; `VARIANTS.orbital` (`base`, `powerfail`, `breach`); `LOOK_MOODS.orbital` (slow, wide, detuned, sine/triangle lead); `HUMAN_KITS.orbital = { grunt:{default:{}, crew:{...}}, rusher:{default:{}}, sniper:{default:{}, airlock:{...}} }`; `ZONES.orbital`; `LEGACY.orbital = { num:7, world, planet palette, models:{rusher:'jellyfish'}, hostiles }`.
- [ ] Step 1: tests (look in `LOOK_KEYS`, >= 3 valid variants, mood, zone text, kits, `legacyUniverse(20250101,'orbital')` playable with `rusher.model === 'jellyfish'`, `themeForSeed` never returns `orbital`). Run: FAIL. Step 2: implement. Step 3: full suite PASS, build, bundle guard. Step 4: commit `b2.3: Orbital look data and kits`.

### Task 3: Orbital world rendering
**Files:** Modify `src/world.js` (`THEME_DEFS.orbital`, texture branch, props, scatter, scenery), `src/main.js` only if needed (no `bright` toggle: no `outline` key).
**Interfaces:** `THEME_DEFS.orbital`: dark (`bg` near-black blue, light fog, low exposure), cyan/magenta emissive wall strips, deck-plate floor, panelled metal walls, viewport windows showing a planet and stars, floating dust particles; variants adjust light colour (`powerfail` red, `breach` cold blue + debris). Props: crates, pylons/consoles, cable bundles; scatter = debris and loose panels.
- [ ] Step 1: RED check: `?dev&theme=orbital` renders wrong or errors today. Step 2: implement. Step 3: screenshots of base/powerfail/breach (menu, briefing, play, jellyfish in view) at 1280x760, read them, fix readability (HUD, enemy visibility, exit visibility), no console errors. Step 4: suite, build, bundle guard. Step 5: commit `b2.3: Orbital world look`.

### Task 4: Seven-look calendar and orbital days
**Files:** Modify `tools/gen-universes.py`, regenerate `src/universe-data.js` (`UNIVERSES`); Test `tests/universe-content.test.js`.
**Interfaces:** seven looks dealt in 7-day cycles after day 4 (days 1-4 identical); `orbital` 12-18 days (frozen and desert too, every look >= 12 checked as feasible: 86/7 ~ 12); `orbital` days have `rusher.model === 'jellyfish'` and crew kits for grunt/sniper; 24 authored orbital world names, hostile pools, planet palettes, music key/bpm per variant. A seed that satisfies all wrap rules is chosen by search (as in B2.2).
- [ ] Step 1: update tests first (jellyfish validity, extras from `JELLYFISH_EXTRAS`, orbital 12-18 days, remove the Task 2 filter, frozen/desert counts stay in 10-18 if seven looks make 12 impossible: ruling allowed, days 1-4 unchanged, all existing rules). Run: FAIL. Step 2: implement the generator, regenerate, find a passing seed. Step 3: suite PASS, build, bundle guard. Step 4: commit `b2.3: Orbital days in the calendar`; keep the day table.

### Task 5: Verify in a real browser and publish
**Files:** Modify `design.md` (status), publish artifact `cd6e13ef-27c4-4a91-b74b-dd856f9af44f`.
- [ ] Step 1: `npx vitest run`, `npm run build`, `node tests/bundle-size.mjs`. Step 2: production build in headless Chromium at 960x540+: 2 orbital days (different variants), a desert day, a bunker day, `?dev&theme=orbital&seed=20250101`: menu, briefing, play, jellyfish in view (teleport next to it via `window.__game.enemies().find(e=>e.animate)`), no console errors; read the screenshots. Step 3: commit `b2.3: verified and published`, push, publish (new hashed asset, remove the old one, changed `source/` files and docs), report URL and exactly what was and was not verified.
