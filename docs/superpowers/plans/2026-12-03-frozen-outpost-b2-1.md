# Frozen outpost (B2.1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `frozen` look: snow world, a mutated white-bear rusher (true quadruped), frozen-crew human grunt and sniper, music, variants, and ~1 day in 5 of the 90-day calendar.

**Architecture:** Pure data (`universe-data.js`, `hostile-models.js`) gains a creature registry and the `frozen` look; a new `creatures.js` builds the bear behind the existing enemy rig (`legs, arm, armL, torsoG, headG, flash, muzzle`, head/body hit lists) with its own animation hook; `world.js` gets a frozen art direction; the calendar generator deals five looks.

**Tech Stack:** Vite 5, three.js 0.170, vitest 2 (node env: no `document`, so anything tested in vitest must not create canvases; `enemies.js`/`world.js` textures are checked in headless Chromium instead).

**Spec:** `docs/superpowers/specs/2026-12-03-frozen-outpost-design.md` (parent: `2026-12-03-universes-calendar-design.md`).

## Global Constraints

- Procedural primitives only; every built file < 750 KB (`node tests/bundle-size.mjs`); relative base `./` kept.
- Pure modules stay pure (no DOM, no three.js): `universe-data.js`, `calendar.js`, `hostile-models.js`.
- `THEMES` in `level.js` stays the four legacy themes; `themeForSeed` and every pre-launch seed behave exactly as before. Ghost / best-run key format unchanged.
- Role stats stay in `enemy-types.js`; no gameplay numbers change. Headshot zone >= today's (0.41 m) and >= 0.5 m for the bear; headshot = instant kill unchanged.
- Bear: shoulder height ~1.25 m, total height (rearing included) <= 2.6 m, width <= 1.6 m; floor ring stays red, name tag and alert icon stay.
- Commit per task `b2.1: <task title>`; do not open PRs; pushing the feature branch is fine.

## Review Focus

- `?theme=frozen` (or any look override) on a pre-launch date: `legacyUniverse` must not crash for a look with no `LEGACY` entry; it must return a playable frozen universe.
- The bear while rearing for the swing: hit meshes must follow the visible parts (what you see is what you hit); `updateDying`'s scale/rotation must not break it.
- Name tag, HP bar and alert icon heights are set for a 2 m human; the bear's must sit above its head without clipping into the ceiling or hiding.
- Briefing and menu stage rebuild models when the universe changes (frozen -> bunker -> frozen): no leftover bear, no missing model, no console errors.
- Dev `T` key cycles `THEMES` (4): it must still work and never produce an undefined look; the 4-look days must still pass all B1 validity tests after the re-deal.

---

### Task 1: Creature registry and the mutated bear model

**Files:**
- Create: `src/creatures.js` (three.js only, no canvas), `tests/creatures.test.js`
- Modify: `src/hostile-models.js`

**Interfaces:**
- Produces (`hostile-models.js`, pure): `CREATURES = { bear: { role: 'rusher', sizeClass: 'large', maxHeight: 2.6, maxWidth: 1.6, headMin: 0.5 } }`; `getModel(look: string, role: string, modelId?: string): { kind: 'human', kit: object } | { kind: 'creature', id: string }` (a `modelId` found in `CREATURES` whose `role` matches -> creature; otherwise `{kind:'human', kit: getKit(...)}`); `checkCreature(m: {height,width,headSize,hasHead,hasBody}, id: string): string[]` (violations vs. that creature's limits).
- Produces (`creatures.js`): `buildBear(): { root, body: Mesh[], head: Mesh[], torso: Group, headG: Group, legs: Group[] /* 4: fl, fr, bl, br */, arm: Group /* right forepaw */, armL: Group /* left forepaw */, flash: Object3D, muzzle: Object3D, animate(e, dt, ms): void }` where `e` is the enemy state used by `updateEnemy` (`moving, walkPhase, aware, raise, swing, kick, flinch, bob, phase`). `animate` sets limb rotations only (gait: diagonal pairs; `raise` rears the front up to ~65 degrees; `swing` slams both forepaws; `kick` = recoil; head sways when idle).
- Consumes: nothing from earlier tasks.

- [ ] **Step 1: Write failing tests** (`tests/creatures.test.js`): `buildBear()` measured with `THREE.Box3().setFromObject(root)`: height in `[1.0, 2.6]`, width <= 1.6; `head.length > 0`, `body.length > 0`; union box of `head` meshes largest edge >= 0.5; `legs.length === 4`; every `head`/`body` mesh is a descendant of `root`; calling `animate` over a sweep of states (`moving` true/false, `raise` 0..1, `swing` 0..1, `kick` 0..1, `flinch` 0..1) never yields NaN in any limb rotation and, with `raise = 1`, the total height (recomputed Box3 after `updateMatrixWorld`) stays <= 2.6 and the head box still intersects the original head-height envelope +/- 1.4 m (still reachable); `getModel('frozen','rusher','bear')` is `{kind:'creature', id:'bear'}`; `getModel('frozen','grunt','bear')` is human (role mismatch); `getModel('nope','sniper','x')` does not throw and is human; `checkCreature` flags a 3 m tall model and a 0.3 m head. Also: bear silhouette differs from humans (bear height <= 0.75 x grunt baseline 1.891 when standing, i.e. quadruped-low).
- [ ] **Step 2: Run** `npx vitest run tests/creatures.test.js` - expect FAIL (module missing).
- [ ] **Step 3: Implement** `CREATURES`, `getModel`, `checkCreature` in `hostile-models.js`, and `buildBear` in `creatures.js`: low barrel torso (white `MeshStandardMaterial` with grey-brown fur plates), four jointed legs (pivot at shoulder/hip), oversized head group with jaw and pale-blue emissive glow, spine spurs, one swollen forelimb (visibly larger `arm`), short stub tail. All visible meshes go into `body` or `head` (head, jaw, glow = `head`). Keep a seeded-free deterministic build.
- [ ] **Step 4: Run** the full suite - PASS. Then `npm run build`.
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b2.1: Creature registry and mutated bear"`).

### Task 2: Use creatures in the game (makeEnemy, animation, briefing, stage)

**Files:** Modify `src/enemies.js`, `src/briefing.js`, `src/cinematic.js`, `src/main.js` (spawn call only if needed). No new test file (needs canvas); verified in headless Chromium.

**Interfaces:**
- Consumes: `getModel`, `buildBear` from Task 1.
- Changes: `makeEnemy(type, model?)` calls `getModel(model.look, type, model.model)`; a creature result builds via the creature builder (`CREATURE_BUILDERS = { bear: buildBear }`), stores `animate` on the enemy as `e.animate`, and scales UI anchors by a model `uiScale` (ring 2.4 for the bear, name tag y and hp bar y raised by `+0.5`). `updateEnemy` calls `e.animate(e, dt, ms)` instead of the human limb block when `e.animate` exists (everything else - name tag size, hp bar, alert, flinch scale, `mesh.position.y` bob - stays shared). Human path unchanged.

- [ ] **Step 1:** In `window.__game` dev scene (headless Chromium, port 5199 dev server, script in the scratchpad) build `makeEnemy('rusher', {look:'frozen', model:'bear', extras:[]})` and a human grunt side by side; confirm it throws or renders wrong today (RED = bear not yet built).
- [ ] **Step 2: Implement** the changes above. Make the bear's `flash` unused (melee) and `muzzle` a child at the head so the existing laser/flash code is safe.
- [ ] **Step 3:** In Chromium on a live frozen-day page (use `?dev&theme=frozen` once Task 3 exists; before that drive `makeEnemy` directly): screenshots of the bear idle, walking (`moving`), charging (`raise` ramp), swinging, flinching, dying (`updateDying` over `t` 1..0) at 1280x760; look at them and fix anything unreadable or clipping; confirm no console errors; confirm briefing and menu stage show the bear for a frozen universe and rebuild correctly when switching to a bunker universe and back.
- [ ] **Step 4:** Full suite PASS; `npm run build`; bundle guard.
- [ ] **Step 5: Commit** (`b2.1: Bear in the game rig`).

### Task 3: Frozen look data (pure) and frozen human kits

**Files:** Modify `src/universe-data.js`, `src/hostile-models.js`, `src/calendar.js`, `src/lore.js`; Test `tests/frozen-data.test.js`, extend `tests/variants.test.js` expectations only if they hard-code four looks.

**Interfaces:**
- Produces: `LOOK_KEYS` gains `'frozen'`; `VARIANTS.frozen` with 3 variants (`base`, `whiteout` stormy, `aurora` calm) using only `VARIANT_KEYS`; `LOOK_MOODS.frozen = { bpm: 70, root: 47, scale: [0,2,3,5,7,9,10], chords: [0,5,3,6], lead: 'sine', bright: 1500, drums: 0.35, swing: 0.05 }`; `HUMAN_KITS.frozen = { grunt: { default: {}, crew: {...} }, rusher: { default: {} }, sniper: { default: {}, whitecoat: {...} } }` (parka/fur collar/hood/goggles parts from the existing `PARTS`; rusher has no human kits because the frozen rusher is the bear); `ZONES.frozen = { name: 'WHITE STATION', place: 'Outpost 31, polar day', line: 'Bright snow, pale sky, and something huge moving in it.' }`.
- Changes: `legacyUniverse(seed, look)` for a look without a `LEGACY` entry (only `frozen`) returns a playable record: `n: 0`, `legacy: true`, `world: 'WHITE STATION'`, look `frozen`, variant `base`, planet palette `{base:'#d8e4ee',atmo:'#9ad4ff',cloud:'#ffffff',ring:false}`, hostiles frozen defaults (names `OUTPOST HAND` / `WHITE TERROR` / `RIDGE WATCHER`, taglines <= 70 chars, rusher `model: 'bear'`), twist/weapon from the seed. `themeForSeed` and `THEMES` unchanged.

- [ ] **Step 1: Write failing tests** (`tests/frozen-data.test.js`): `LOOK_KEYS` includes `frozen`; `VARIANTS.frozen` >= 3 variants, unique overrides (reuse the same checks as `variants.test.js` through its helpers or duplicate minimal ones); `moodFor({look:'frozen',music:{}})` equals `LOOK_MOODS.frozen`; `legacyUniverse(20250101,'frozen')` has `hostiles.rusher.model === 'bear'`, valid `getModel` for each role, and does not throw; `universeForSeed(20250101,{look:'frozen'})` equals that legacy record; `themeForSeed` over 365 seeds never returns `frozen`; every frozen human kit passes the hostile-model fairness checks used in `tests/hostile-models.test.js` (extend that file's loops to iterate `HUMAN_KITS` as before - it already covers every look, so this must pass without edits once kits exist).
- [ ] **Step 2: Run** - expect FAIL. **Step 3: Implement** the data above (kits must keep human heights within 5% of baseline, head box not smaller, role cloth colour intact). **Step 4:** full suite PASS (the 90-day calendar tests still hold because no day uses `frozen` yet).
- [ ] **Step 5: Commit** (`b2.1: Frozen look data and kits`); build; bundle guard.

### Task 4: Frozen world rendering

**Files:** Modify `src/world.js`, `src/textures.js` (only if a new procedural texture is needed), `src/main.js` (nothing unless the dev theme cycle needs a note). Test: browser screenshots (canvas needed).

**Interfaces:**
- Consumes: `LOOK_KEYS`, `VARIANTS.frozen`, `resolveLook`.
- Produces: `THEME_DEFS.frozen`: bright and pale (`bg` pale blue, `fog: [0xcfe0ee, 0.020]`, `exposure ~1.15`, `ambient` cool white, `hemi` white/blue-grey, `moon` null, `lamp: 'lantern'` cool, `lampColor` pale blue-white, snow `dust` (many small white particles), `exitColor` dark steel, `exitOpen: 0x2cff90`, `sky` gradient pale-blue to white, `wallH` ~5.2, `ceiling: null`); texture branch (`S.wall` = prefab panel/ice block, `S.floor` = snow with faint tracks); props: snow drifts for scatter (`pick` branch), ice boulders for `block`, pylons/antenna masts for `pillar` where the forest branch would draw trees, crates and fuel drums in the existing barrel/crate branch; background scenery (far ridges, a pale sun disc) instead of city/forest silhouettes; every existing `level.theme === ...` branch gets an explicit `frozen` case or a deliberate fall-through (no accidental forest trees).

- [ ] **Step 1: RED check** in headless Chromium: load `?dev&theme=frozen` and confirm it renders wrong today (fallback to forest textures/props, or errors) - take a screenshot as evidence in the scratchpad.
- [ ] **Step 2: Implement** the art direction. Keep enemy outlines readable against the bright snow (ring and outline already glow; raise outline strength if needed via the existing material, not a new system) and keep the exit lamp / green beam visible.
- [ ] **Step 3:** Screenshots at 1280x760 for `frozen` base, `whiteout`, `aurora` (in-game frames, intro and menu) and one frame with the bear and both humans in view; read them; fix readability issues (low-contrast enemies, blown-out exposure, unreadable HUD text over snow). Confirm no console errors and that FPS is not visibly worse (same prop counts as other looks).
- [ ] **Step 4:** Full suite; build; bundle guard. **Step 5: Commit** (`b2.1: Frozen world look`).

### Task 5: Re-deal the calendar with five looks and author the frozen days

**Files:** Modify `tools/gen-universes.py`, regenerate `src/universe-data.js` (`UNIVERSES`); Test `tests/universe-content.test.js` (update only the hard-coded 4-look expectations).

**Interfaces:** Consumes everything above. Produces 90 records, days 1-4 byte-identical to today, `frozen` used 15-20 times, each frozen record with `hostiles.rusher.model === 'bear'` and human kits for grunt/sniper from `HUMAN_KITS.frozen`.

- [ ] **Step 1: Update tests first** (`tests/universe-content.test.js`): the validity test must accept creature models (use `getModel(u.look, role, h.model)` and require `kind==='creature'` only for `rusher` on `frozen`, human kit otherwise); "every look appears at least 12 times" now covers 5 looks; the "model+extras never repeat within 7 days" test keys creatures by `model` (the bear may repeat only with different `extras`; allow extras from `EXTRA_IDS` and require the rule to hold); keep all other B1 rules (unique worlds, look rules, twist/weapon variety, hostile-name uniqueness within and across days, taglines <= 70, legacy opening four). Add: `frozen` count between 15 and 20; days 1-4 unchanged (compare with the four legacy names); a check that days using `frozen` never have the same variant twice within 3 days.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement** in `gen-universes.py`: five-look `ORDERS` (rotations such that no look repeats across cycle boundaries and `frozen` appears ~once per 5-day cycle), `VAR['frozen']`, 24 authored frozen world names (terse, ominous, polar), frozen planet palettes (6), hostile pools (grunt/sniper human names + taglines; bear names `WHITE TERROR` + 5 more beast names with taglines <= 70), frozen combos with the bear using `extras` (e.g. goggles are human-only; give the bear `extras` from a small bear-safe list `['patch','badge']` rendered as ear tag / collar plate, or leave `extras: []` and vary by `model` ids `bear` only plus `tint`); per-day `music.key`/`bpm` as before. Regenerate. **Step 4:** full suite PASS.
- [ ] **Step 5: Author review checkpoint:** print the compact table of days 1-90 (day, world, look/variant, twist, weapon, three hostile names) into the final report for the author; commit (`b2.1: Frozen days in the calendar`).

### Task 6: Verify in a real browser and publish

**Files:** Modify `design.md` (status), publish the artifact.

- [ ] **Step 1:** `npx vitest run` all pass; `npm run build`; `node tests/bundle-size.mjs`.
- [ ] **Step 2:** Production build in headless Chromium at 1280x760: 3 frozen days (`?dev&day=N` for a base, a whiteout and an aurora day) plus one day from each other look: menu, briefing (all 3 hostiles, bear included), intro (3 frames), 10 s of play, bear charge and swing visible, pause; no console errors; read the screenshots and fix anything unreadable. Confirm `?dev&theme=frozen` on a pre-launch seed works.
- [ ] **Step 3:** Commit (`b2.1: verified and published`), push the branch, publish with `publish_files` to artifact `cd6e13ef-27c4-4a91-b74b-dd856f9af44f` (new hashed asset name exactly as in `ls dist/assets`, remove the old asset, include changed `source/` files and `docs/`), give the URL, state exactly what was and was not verified (not the real artifact viewer: WebGL is off there).
