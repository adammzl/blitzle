# Universes B1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the "universe" a first-class data record (90-day calendar, per-universe look variants, music mood, planet, twist, weapon, re-skinned human hostile models) and wire the game's menu, briefing, intro, world and enemies to it.

**Architecture:** Pure data/logic modules (`universe-data.js`, `calendar.js`, `hostile-models.js`) with no DOM or three.js so the future server can import them; the three.js code (`characters.js`, `world.js`, `music.js`, `main.js`, `briefing.js`, `space.js`) reads the resolved record. Human hostiles only in B1; the model registry and size/hit checks are built so B2's creature body plans plug in.

**Tech Stack:** Vite 5, three.js 0.170, vitest 2 (node environment), plain JS modules. Project dir `/home/user/spike5`, a git repository on branch `main` (initialised 2026-12-03; `dist/` and `node_modules/` are ignored). Each task ends with the full test run, a build and a commit.

**Spec:** `docs/superpowers/specs/2026-12-03-universes-calendar-design.md` (B1 = sections 2 G1-G3, G5-G7 for humans, 7.1, 7.2 biped, 7.4, 8, 10).

## Global Constraints
- Each built file < 750 KB (`node tests/bundle-size.mjs` must pass); no image or audio assets (procedural only).
- `vite.config.js` keeps `base: './'`; index.html must contain no root-absolute URLs.
- Pure modules import no `three`, no DOM, no `window`/`document`.
- Hostile base colour per type stays orange (grunt) / red (rusher) / blue (sniper); each role keeps its silhouette; headshot = instant kill; role stats in `enemy-types.js` unchanged.
- Everything is deterministic from the UTC date seed (`seed` = YYYYMMDD integer); never use `Date`, `Math.random` or local time inside calendar/universe resolution.
- Calendar length 90; after day 90 it loops and the displayed number keeps counting. `CALENDAR_START = null` until launch; while null, day 1 = `PREVIEW_START = 20261203`.
- Dates before the start use the legacy seed-derived behaviour (old theme/twist/weapon derivation) so old bests and ghosts keep working; ghost key format `[seed, twist, weapon, theme].join(':')` is unchanged.
- Dev shortcuts (`?dev`, `?day=N`, `?theme=`) must never reach normal players' leaderboard path (Part D will enforce; keep them behind `DEV` / explicit params only).
- Existing 6 tests keep passing.
- Git: one commit per task, after tests and build pass, message `b1: <task title>`; never commit a failing suite; never commit `dist/` or `node_modules/`. To fall back, `git log --oneline` then `git revert <sha>` (or `git checkout <sha> -- <path>` for a single file); do not rewrite history.

## Review Focus
1. **Date arithmetic edges:** day index across month/year boundary and the 2028-02-29 leap day, exact at day 90/91/181 (loop), and independent of the machine time zone (UTC-only integer maths, hard-coded expectations). Owner: Task 1.
2. **Before the start date / negative index:** a seed earlier than the start returns the legacy record (never `undefined`, never a throw). Owner: Task 1.
3. **Dev override consistency:** `?theme=city` (or the T key) on a calendar day forces that look and the hostiles, music, planet and world all follow it with no missing record. Owner: Task 5.
4. **Unknown ids fall back, never throw:** unknown look, variant, kit or extras id resolve to the defaults. Owner: Tasks 2 and 3.
5. **Ghost and best compatibility:** the ghost key and best-score key for a legacy day are byte-identical to today's. Owner: Task 5.

---

## File Structure
- Create `src/universe-data.js` - constants + `VARIANTS` + `UNIVERSES` (pure data).
- Create `src/calendar.js` - day-index math and `universeForSeed` (pure).
- Create `src/hostile-models.js` - kit data, `getKit`, `MODEL_LIMITS`, `checkModel` (pure except `checkModel` takes plain bounds).
- Modify `src/characters.js` - `buildHuman` becomes kit/extras driven; default kit reproduces today's meshes.
- Modify `src/enemies.js` - `makeEnemy(type, model?)`.
- Modify `src/world.js`, `src/music.js`, `src/level.js`, `src/main.js`, `src/briefing.js`, `src/space.js`, `src/cinematic.js`, `src/lore.js`.
- Delete `src/universes.js` after Task 5 (replaced by calendar).
- Tests: `tests/calendar.test.js`, `tests/hostile-models.test.js`, `tests/variants.test.js`, `tests/universe-content.test.js`.

---

### Task 1: Calendar core (pure)

**Files:** Create `src/universe-data.js`, `src/calendar.js`; Modify `src/level.js` (export `themeForSeed`), `src/twists.js` (nothing; reuse `twistForSeed`, `weaponForSeed`); Test `tests/calendar.test.js`.

**Interfaces:**
- Produces (`universe-data.js`): `LOOK_KEYS: string[]` (= `['bunker','ruins','city','forest']`), `CALENDAR_LENGTH = 90`, `CALENDAR_START: number|null = null`, `PREVIEW_START = 20261203`, `UNIVERSES: UniverseRecord[]` (for now a 12-record stub; Task 6 fills 90), `VARIANTS: Record<LookKey, Record<string, {label:string, overrides:object}>>` (stub: each look has `base` with `overrides: {}`).
  `UniverseRecord = { world:string, look:LookKey, variant:string, planet:{base:string,atmo:string,cloud:string,ring:boolean}, hostiles:{grunt|rusher|sniper:{name:string,tagline:string,model:string,extras:string[],tint?:string}}, twist:TwistKey, weapon:WeaponKey, music:{key?:number,bpm?:number} }`.
- Produces (`level.js`): `themeForSeed(seed: number): LookKey` (the exact derivation at `level.js:46`; `generateLevel` uses it).
- Produces (`calendar.js`): `dayIndexFor(seed: number, start?: number|null): number` (1-based; <1 before the start); `seedForDay(n: number, start?: number|null): number`; `legacyUniverse(seed: number, look?: LookKey): Universe`; `universeForSeed(seed: number, opts?: {start?: number|null, look?: LookKey}): Universe` where `Universe = UniverseRecord & {n:number, legacy:boolean}`.
- Consumes: `seedToDate`, `dateToSeed`, `shiftSeed` from `lore.js`; `twistForSeed`, `weaponForSeed` from `twists.js`; legacy names/planets/hostile names copied from today's `universes.js` into `legacyUniverse`.

- [ ] **Step 1: Write failing tests** in `tests/calendar.test.js`: `dayIndexFor(20261203, 20261203) === 1`; `dayIndexFor(20261231, 20261201) === 31`; `dayIndexFor(20270101, 20261201) === 32`; leap day `dayIndexFor(20280301, 20280228) === 3`; `dayIndexFor(20261130, 20261201) === 0`; `seedForDay(dayIndexFor(s, st), st) === s` for 400 consecutive seeds; `universeForSeed(seedForDay(90, st), {start: st}).n === 90`; day 91 returns the same record as day 1 with `n === 91`; day 181 the same as day 1 with `n === 181`; before the start `legacy === true` with `look === themeForSeed(seed)`, `twist === twistForSeed(seed)`, `weapon === weaponForSeed(seed)`; `{look:'city'}` returns `look === 'city'` and `legacy === true`; the same input twice deep-equals; time-zone independence is asserted with hard-coded expectations (e.g. `dayIndexFor(20261203, 20261201) === 3`) and the module must use only integer/UTC maths (`Date.UTC`, `getUTC*`), never `Date.now()` or local-time getters.
- [ ] **Step 2: Run** `npx vitest run tests/calendar.test.js` - expect FAIL (modules missing).
- [ ] **Step 3: Implement** the interface above. Day index = `round((UTC ms of seed - UTC ms of start)/864e5) + 1` using `seedToDate`; record index = `(n-1) mod CALENDAR_LENGTH` (use a positive modulo); `n` is the unmodded day index. `universeForSeed` with `n < 1` or a `look` override that differs from the record's look returns `legacyUniverse`. Stub 12 records so tests can run (any valid shape, all 4 looks).
- [ ] **Step 4: Run** `npx vitest run` - expect all (old 6 + new) PASS.
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b1: <task title>"`): `npm run build` succeeds.

---

### Task 2: Hostile model registry and kit-driven humans

**Files:** Create `src/hostile-models.js`; Modify `src/characters.js`, `src/enemies.js`; Test `tests/hostile-models.test.js`.

**Interfaces:**
- Produces (`hostile-models.js`): `MODEL_LIMITS = { height:[1.0,2.6], width:1.6 }`; `HUMAN_KITS: Record<LookKey, Record<'grunt'|'rusher'|'sniper', KitSpec>>` (4 looks x 3 roles; the `default` per role is today's exact gear); `EXTRA_IDS: string[]`; `getKit(look: string, role: string, modelId?: string): KitSpec` (unknown ids fall back to the role's default kit); `checkModel(m: {height:number,width:number,headSize:number,hasHead:boolean,hasBody:boolean}, role: string): string[]` (list of violations, empty = ok).
  `KitSpec` is a plain object of named cosmetic options (head gear style, coat, back gear, shoulders, material tint ids) consumed by `buildHuman`.
- Produces (`characters.js`): `buildHuman(type: string, weaponKind?: string, kit?: KitSpec, extras?: string[], tint?: string)` returning the same object as today (`root, torso, headG, legs, arm, armL, flash, muzzle, body[], head[]`); `kit` omitted = today's geometry exactly.
- Produces (`enemies.js`): `makeEnemy(type: string, model?: {look:string, model:string, extras:string[], tint?:string})`; the floor ring, name tag colour and base `cloth` colour stay per type.

- [ ] **Step 1: Baseline test first.** In `tests/hostile-models.test.js` measure today's `buildHuman` for grunt, rusher, sniper (use `THREE.Box3().setFromObject(root)` for height/width, and for the head list the union Box3 size) and store the three baselines as constants in the test (round to 2 decimals); this is the ">= today's headshot zone" reference. Add tests: default kit reproduces the baseline within 1% for all three roles; for every look x role x `getKit(...)` kit and each extra in `EXTRA_IDS`: `checkModel` returns `[]`, height within 5% of the baseline for that role, head box not smaller than baseline, `head.length > 0`, `body.length > 0`, head pivot `headG.position` equals the baseline position, role colour unchanged (`root` contains a mesh whose material colour equals the role's `cloth`); every pair of distinct looks has at least one differing kit option per role (so models really differ); `getKit('nope','grunt','nope')` equals the default kit and does not throw.
- [ ] **Step 2: Run** `npx vitest run tests/hostile-models.test.js` - expect FAIL.
- [ ] **Step 3: Implement** the interface. Move today's per-type head gear / silhouette branches in `buildHuman` into kit-selected option builders keyed by the kit's option ids; `default` options reproduce the current code path. Author one kit per look x role that changes gear and silhouette cosmetically (helmet/cap/hood/mask, coat/armour, back gear, shoulder plates) while keeping the role's identifying silhouette (grunt = helmet + radio, rusher = mohawk/spikes + bare arms, sniper = hood + long coat) recognisable; extras are small named accessories (goggles, scarf, patch, antenna, badge...); `tint` recolours accent/trim only. Register every added mesh into the same `head`/`body` lists as the code it replaces.
- [ ] **Step 4: Run** the full suite - expect PASS. Then visually check: temporary page or `window.__game` with a stage showing all 12 kits in a row; save screenshots in the scratchpad and confirm the roles stay distinguishable at a glance.
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b1: <task title>"`): `npm run build`; `node tests/bundle-size.mjs`.

---

### Task 3: Look variants (data) and world/renderer wiring

**Files:** Modify `src/universe-data.js` (`VARIANTS`), `src/world.js`, `src/main.js:74-75`; Test `tests/variants.test.js`.

**Interfaces:**
- Produces: `VARIANTS` filled with 3 variants per look (key `base` + two named, e.g. `dawn`, `storm`) where `overrides` may only use these keys (the keys `THEME_DEFS` entries already read): `bg, fog, exposure, ambient, hemi, moon, lampColor, lampPower, dust, sky, exitColor, wallColor, floorColor, propDensity (0.6-1.4)`.
- Produces (`world.js`): `resolveLook(look: string, variant?: string): object` = `THEME_DEFS[look]` shallow-merged with the variant overrides (unknown look -> bunker, unknown variant -> base); `buildWorld(level, scene, params?)` and `applyRenderer(renderer, scene, camera, params)` take the resolved params (default `resolveLook(level.theme)`); `wallColor`/`floorColor`/`propDensity` replace today's hard-coded texture colours and prop counts for that look.
- Consumes: `UNI.look`, `UNI.variant` from Task 5 (until then main passes `level.theme` and `'base'`).

- [ ] **Step 1: Write failing tests** (`tests/variants.test.js`, pure data only): every variant's `overrides` keys are in the allowed list; colour values are integers in `0..0xffffff` or valid `#rrggbb`; `propDensity` within 0.6-1.4; each look has >= 3 variants; no two variants of one look have identical overrides; `resolveLook` is tested through the pure `mergeLook` so it runs without three.js (unknown ids -> defaults). `mergeLook(base: object, overrides?: object): object` lives in `universe-data.js` (pure); `world.js` `resolveLook` calls it with `THEME_DEFS[look]`.
- [ ] **Step 2: Run** - expect FAIL. **Step 3: Implement** `VARIANTS` (distinct, tasteful: e.g. bunker `redalert` red lamps, ruins `dawn` cool-pink sky, city `rain` blue-green low-light, forest `ember` warm autumn dust), `mergeLook`, and make `world.js` read the merged params. **Step 4:** run the full suite - PASS; render each look x variant (12) in headless Chromium via `?theme=&variant=` (dev param added in Task 5; for now set via `window.__game`) and view 4 screenshots to check they are readable (enemy outlines still visible).
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b1: <task title>"`): `npm run build`; bundle guard.

---

### Task 4: Music moods from the universe

**Files:** Modify `src/music.js`, `src/universe-data.js` (add `LOOK_MOODS`), Test `tests/variants.test.js` (extend).

**Interfaces:**
- Produces: `LOOK_MOODS: Record<LookKey, {bpm,root,scale,chords,lead,bright,drums,swing}>` (today's `MOODS` moved here unchanged); `moodFor(uni: {look:string, music:{key?:number,bpm?:number}}): Mood` (record's `music.key` shifts `root` by that many semitones, `music.bpm` replaces bpm, clamped 60-140); `startMusic(mood: Mood | string)` (a string still works as a look key).
- [ ] **Step 1: Failing tests:** `moodFor({look:'city',music:{}})` equals `LOOK_MOODS.city`; `key: 2` raises `root` by 2; `bpm: 500` clamps to 140; unknown look -> bunker mood.
- [ ] **Step 2-4:** run, implement in pure `universe-data.js` (keep `music.js` importing from it), run full suite.
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b1: <task title>"`): build.

---

### Task 5: Wire the game to the universe record

**Files:** Modify `src/main.js`, `src/briefing.js`, `src/space.js`, `src/cinematic.js`, `src/lore.js`, `index.html` (nothing visual changes except the tag); Delete `src/universes.js`; Test `tests/universe-wiring.test.js` (pure parts).

**Interfaces:**
- Produces (`main.js`): module variable `UNI: Universe`; `loadLevel` computes `UNI = universeForSeed(seed, {look: themeOverride})`, uses `UNI.look` for `generateLevel`, `applyRenderer(...resolveLook(UNI.look, UNI.variant))`, `TWIST = TWISTS[twistOverride || UNI.twist]`, `weaponOverride || UNI.weapon`, `startMusic(moodFor(UNI))`, `makeEnemy(d.type, {look: UNI.look, ...UNI.hostiles[d.type]})`, and the menu tag shows `UNI.n` and `UNI.world`. `?day=N` (only when `DEV`) sets `seed = seedForDay(N)`; `?variant=` (only when `DEV`) overrides `UNI.variant`.
- Changes: `buildSpaceIntro(uni, seed)` and `briefing.open(uni, onDone)` take the `Universe` (fields `world`, `planet`, `hostiles[role].name/tagline`); briefing and menu stage build their hostile models from `uni.hostiles[role]` (rebuild when the universe changes; dispose the old); `ZONES[...]` text still comes from `lore.js` by look.
- Ghost key and saved-best key formats unchanged.

- [ ] **Step 1: Failing tests** (pure): a small pure helper `resolveDay(search: string, today: number): {seed:number, look?:string, variant?:string}` in `calendar.js` that parses `seed`, `theme`, `day`, `variant`, `dev` (day/variant ignored without `dev`); tests: no params -> `{seed: today}`; `?seed=20261210` -> that seed; `?day=5` without `dev` ignored; `?dev&day=5` -> `seedForDay(5)`; unknown theme ignored. Add a test that the ghost key for a legacy seed equals the old formula `[seed, twist, weapon, look].join(':')`.
- [ ] **Step 2: Run** - FAIL. **Step 3: Implement** `resolveDay` and the wiring above, then delete `universes.js` and fix imports. **Step 4:** run suite - PASS; build; in headless Chromium: menu shows `UNIVERSE n` and name for today, `?theme=city` on a calendar day shows city world + city music mood + city hostiles + planet with no console errors (covers Review Focus 3); briefing shows the day's hostile models; intro and play work; pause menu unchanged.
- [ ] **Step 5: Checkpoint and commit** (`git add -A && git commit -m "b1: <task title>"`): build; bundle guard; screenshot menu, briefing, intro frame, in-game enemy for 3 different days.

---

### Task 6: Author the 90 universes + validity gate

**Files:** Modify `src/universe-data.js` (`UNIVERSES`, extend `VARIANTS` if needed); Test `tests/universe-content.test.js`.

**Interfaces:** Consumes everything above; Produces the final 90-record `UNIVERSES`.

- [ ] **Step 1: Write the failing validity test** (`tests/universe-content.test.js`): `UNIVERSES.length === 90`; every record's `look` is in `LOOK_KEYS` and `variant` exists for that look; every `model` resolves through `getKit` to a non-default id when the look differs from `bunker` default rule (each look's records use that look's kits); all `world` names unique and non-empty; no identical `look+variant` pair within any 3 consecutive days (cyclically, so the loop seam is fine); no look more than 2 days in a row; `twist` differs from the previous day (cyclic); every twist key and every weapon key appears at least 6 times; every look appears at least 12 times; hostile names unique within a day and across consecutive days; each tagline <= 70 chars; planet colours are valid `#rrggbb`; for each look and role, within any 7 consecutive days no `model + extras` combination repeats.
- [ ] **Step 2: Run** - FAIL (stub has 12). **Step 3: Author** all 90 records in `src/universe-data.js`: world names, taglines (voice: terse, ominous, the Syndicate selling time), planet palettes, look/variant rotation, curated twist/weapon rotation, and per-role `model` + `extras` choices; draft in three passes of 30 days. Keep today's four named worlds (KESSARA-9, EMBER REACH, NEON WARD-7, PINE HOLLOW) as the first four days with today's hostile names. Days that will later use creature looks stay as variants of existing looks for now.
- [ ] **Step 4: Run** the full suite - PASS.
- [ ] **Step 5: Author review checkpoint, then commit** (`b1: universe calendar content`): print a compact table (day, world, look/variant, twist, weapon, three hostile names) into the chat for the author to read; apply their edits and rerun the suite before continuing.

---

### Task 7: Verify in a real browser and publish

**Files:** Modify `design.md` (status line: B1 done), publish the artifact.

- [ ] **Step 1:** `npm test` all pass; `npm run build`; `node tests/bundle-size.mjs` passes.
- [ ] **Step 2:** Headless Chromium on the production build, 6 distinct `?dev&day=N` days (cover all 4 looks and at least 2 variants): menu, briefing (all 3 hostiles), intro (3 frames), 10 s of play, pause, end screen; no console errors; viewport 1280x760; look at the screenshots and fix anything unreadable.
- [ ] **Step 3:** Commit (`b1: verified and published`), then publish with `publish_files` (new asset name, remove the old asset, include changed `source/` files and `docs/`), give the artifact URL, state exactly what was and was not verified (not the real artifact viewer: WebGL is off there).
