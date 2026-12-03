# Desert ruins (B2.2) Design and Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add the `desert` look: sun-bleached sandstone ruins under a harsh midday sun, an eight-legged mutated sand scorpion as the rusher, desert-crew humans as grunt and sniper, music, variants, and a share of the calendar.

**Architecture:** Same pattern as B2.1: pure data in `universe-data.js` / `hostile-models.js`, a creature builder in `creatures.js` behind the existing rig (`legs, arm, armL, torsoG, headG, flash, muzzle`, hit lists, `animate(e,dt,ms)`), a world look in `world.js`, calendar generator extended to six looks.

**Spec:** this document's Design section (short design; author opted out of the design Q&A with "dive in"). Parent: `2026-12-03-universes-calendar-design.md`, previous: `2026-12-03-frozen-outpost-design.md`.

## Design (my calls, author said "dive in")
- Look key `desert` (the existing `ruins` look is dusk ruins). Name "SAND STATION"-style worlds, e.g. KHARAZ DUNES. 3 variants: base (noon), `duststorm` (amber haze), `goldenhour` (low warm sun).
- Rusher = **sand scorpion** ("SAND STALKER"): eight legs, flat armoured carapace, big pincers (the forepaws), a curled stinger tail. Gait scuttles in alternating leg groups; `raise` lifts the tail and front body, `swing` snaps both pincers and strikes the tail forward. Mutations: extra eyes, bone-white plates, a swollen pincer, venom-green glow in the stinger. Head (eye cluster + mandibles) is the weak point, >= 0.5 m across; total height with tail raised <= 2.6 m; width <= 1.6 m; length <= 2.4 m. Melee only, stats unchanged.
- Grunt and sniper: desert-crew humans with existing parts (headscarf, wide hat, cape, bandolier), kit ids `nomad` (grunt) and `sniper` -> `dunewatch`.
- Bright-world styling reused: `THEME_DEFS.desert.outline` triggers dark outline, normal-blended ring and the `body.bright` HUD shadows.
- Calendar: six looks; days 1-4 unchanged; days 5-90 re-dealt in 6-day cycles; `frozen` and `desert` each appear 12-18 times; every look >= 12; all B1/B2.1 rules hold. `THEMES` in `level.js` stays the four legacy looks.
- Anti-goals: scorpion trivially easy or unfair, a man-in-a-suit look, unreadable role (red ring, name tag stay), changing legacy dates/ghost keys, files > 750 KB, desert too similar to dusk ruins (needs a bright sandy palette, no dusk sky).

## Global Constraints
- Procedural primitives only; every built file < 750 KB (`node tests/bundle-size.mjs`); relative base `./`.
- Pure modules (`universe-data.js`, `calendar.js`, `hostile-models.js`) stay free of DOM/three.js. `creatures.js` stays canvas-free (unit-testable in node).
- Role stats in `enemy-types.js` unchanged. Headshot zone >= 0.5 m for the creature, headshot = instant kill unchanged.
- Commit per task `b2.2: <title>`, push the branch, no PRs.

## Review Focus
- `?theme=desert` on a pre-launch date must not crash (needs `LEGACY.desert`).
- The scorpion's tail raised or striking: hit meshes follow visible parts; height <= 2.6 m.
- Eight legs animate without NaN in every state; briefing and stage rebuild models when the universe changes.
- Dev `T` key still cycles only the four legacy looks; existing `LOOK_KEYS` loops in tests (kits, variants, content) still pass with six looks.
- Re-deal keeps days 1-4 byte-identical and the seam day 90 -> day 1 valid.

---

### Task 1: Sand scorpion model and registry
**Files:** Modify `src/creatures.js`, `src/hostile-models.js`, `src/enemies.js` (builder map only); Test `tests/creatures.test.js` (extend).
**Interfaces:** Produces `CREATURES.scorpion = { role:'rusher', sizeClass:'large', maxHeight:2.6, maxWidth:1.6, maxLength:2.4, headMin:0.5 }`; `buildScorpion(extras?: string[])` returning the same shape as `buildBear` (8 `legs`; `arm` = right pincer, `armL` = left pincer; `torso`, `headG`, `flash`, `muzzle`, `animate`); `SCORPION_EXTRAS = ['scarf','patch','badge','antenna']` handled like the bear's (collar cloth, flank plates, ear/eye tag, antenna). `CREATURE_BUILDERS.scorpion = buildScorpion` in `enemies.js`.
- [ ] Step 1: extend `tests/creatures.test.js` with scorpion tests mirroring the bear's (size limits incl. z <= 2.4, head box >= 0.5, 8 legs, rig members, animate sweep without NaN and <= 2.6 m, tail-raise raises the highest point, each extra adds meshes and stays fair, unknown extras ignored, `getModel('desert','rusher','scorpion')` is a creature, role mismatch is human, `checkCreature` works for `scorpion`). Run: expect FAIL.
- [ ] Step 2: implement `buildScorpion` (flat carapace of icosahedron plates, 8 jointed legs in four pairs, two pincers with swollen right one, segmented curled tail with glowing stinger, eye cluster head) and the registry entry; wire into `makeEnemy`'s builder map. Run the full suite: PASS. Build.
- [ ] Step 3: visual check in headless Chromium (direct `makeEnemy('rusher',{look:'desert',model:'scorpion',extras:[]})` scene, states idle/walk/raise/swing next to a human, bright and dark background); fix unreadable or clipping parts.
- [ ] Step 4: commit `b2.2: Sand scorpion model`.

### Task 2: Desert look data (pure) and human kits
**Files:** Modify `src/universe-data.js`, `src/hostile-models.js`, `src/calendar.js` (only if needed), `src/lore.js`; Test `tests/desert-data.test.js`; adjust `tests/hostile-models.test.js` (the creature-role filter becomes generic: skip look+role pairs whose default model is a creature, i.e. frozen rusher and desert rusher) and `tests/universe-content.test.js` (look-count filter for desert until Task 4).
**Interfaces:** `LOOK_KEYS` gains `'desert'`; `VARIANTS.desert` (`base`, `duststorm`, `goldenhour`); `LOOK_MOODS.desert` (warm, modal, mid tempo, plucky `triangle` lead); `HUMAN_KITS.desert = { grunt:{default:{}, nomad:{...}}, rusher:{default:{}}, sniper:{default:{}, dunewatch:{...}} }`; `ZONES.desert`; `LEGACY.desert = { num: 6, world:'KHARAZ DUNES', planet palette, models:{rusher:'scorpion'}, hostiles: {...} }`.
- [ ] Step 1: tests (look is in `LOOK_KEYS`, >= 3 valid variants, mood, zone text, kits, `legacyUniverse(20250101,'desert')` playable with `rusher.model === 'scorpion'`, `themeForSeed` never returns `desert`). Run: FAIL. Step 2: implement. Step 3: full suite PASS, build, bundle guard. Step 4: commit `b2.2: Desert look data and kits`.

### Task 3: Desert world rendering
**Files:** Modify `src/world.js` (THEME_DEFS.desert incl. `outline`, texture branch, props, scatter, scenery, stars off), `src/main.js` only if needed.
**Interfaces:** `THEME_DEFS.desert`: bright noon (`bg` pale warm, `fog:[0xe8d8b8,0.016]`, `exposure ~0.95`, strong directional `moon:[0xfff0d0, 1.8, [4,18,-2]]`, sandy ambient/hemi, `lamp:'torch'`-style wall brackets, sand dust particles, sky blue-to-cream, `outline: 0x2a1c10`). Textures: sandstone block walls (ochre bricks), rippled sand floor. Props: sandstone boulders for blocks, broken columns for pillars, clay pots/crates, scatter = low dunes and bones/rubble. Scenery: dunes, a far obelisk and ruined arches, a hard white sun (no dusk glow).
- [ ] Step 1: RED check: `?dev&theme=desert` renders wrong or errors today (screenshot evidence). Step 2: implement. Step 3: screenshots of base/duststorm/goldenhour (menu, briefing, play, scorpion in view) at 1280x760, read them, fix readability (HUD, enemy outline, exit visibility), no console errors. Step 4: full suite, build, bundle guard. Step 5: commit `b2.2: Desert world look`.

### Task 4: Six-look calendar and desert days
**Files:** Modify `tools/gen-universes.py`, regenerate `src/universe-data.js` (`UNIVERSES`); Test `tests/universe-content.test.js`.
**Interfaces:** six looks dealt in 6-day cycles after day 4 (days 1-4 identical); `frozen` and `desert` each 12-18 days; every look >= 12; `desert` days have `rusher.model === 'scorpion'` and desert kits for grunt/sniper; 24 authored desert world names, hostile pools (human grunt/sniper, scorpion names), planet palettes, music key/bpm per variant.
- [ ] Step 1: update tests first (validity via `getModel` for `desert`+`rusher`, scorpion extras from `SCORPION_EXTRAS`, desert count 12-18, frozen count updated to 12-18, remove the Task 2 look-count filter, days 1-4 unchanged, all existing rules). Run: FAIL. Step 2: implement the generator (`LOOKS` six, desert pools/worlds/planets/KITS, scorpion combos, deterministic seeded deal with first != previous last). Regenerate. Step 3: suite PASS, build, bundle guard. Step 4: commit `b2.2: Desert days in the calendar`; keep the day table for the final report.

### Task 5: Verify in a real browser and publish
**Files:** Modify `design.md` (status), publish artifact `cd6e13ef-27c4-4a91-b74b-dd856f9af44f`.
- [ ] Step 1: `npx vitest run`, `npm run build`, `node tests/bundle-size.mjs`. Step 2: production build in headless Chromium at 1280x760: 2 desert days (different variants), a frozen day, a bunker day, and `?dev&theme=desert&seed=20250101`: menu, briefing (all 3 hostiles), intro frame, play, scorpion in view (teleport next to it via `window.__game`), no console errors; read the screenshots. Step 3: commit `b2.2: verified and published`, push, publish with `publish_files` (new hashed asset exactly as in `ls dist/assets`, remove the old asset, include changed `source/` files and `docs/`), report URL and exactly what was and was not verified.
