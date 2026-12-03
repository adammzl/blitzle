# Part B: Universes, hostile models and the 90-day calendar - design

Status: DRAFT for approval. Date: 2026-12-03. Project: Daily FPS (spike5, Vite + three.js).

## 1. Intent and why
Every day the Clock posts one zone, the same for every runner. The author wants every day to feel like a *different universe*, so the game is worth coming back
to and the author is proud of it (and it has a chance of earning money). Today a "universe" is one of 4 hard-coded themes with the same human hostiles.
Part B makes the universe a first-class, authored thing: its own world look, its own hostiles (people in some worlds, beasts and aliens in others), planet, music,
twist and weapon, planned for the first 90 days.

## 2. Goals
- G1. A universe is a data record: day number, world name, planet look, map look + variant, 3 hostile models (name, tagline, model, extras), daily twist,
  daily weapon, music mood. One pure module is the single source of truth (no DOM, no three.js), so the server (Part D) can import it to recompute scores
  with the right twist weights.
- G2. A 90-day calendar of such records, authored (names, taglines), starting on `CALENDAR_START` (UTC date).
- G3. B1: variants of the 4 existing "Meridian" looks (bunker, dusk ruins, night city, moonlit forest): palette, fog, sky, light colour, prop density, music key/tempo.
  Their hostiles stay **human soldiers** (the Syndicate's own men), re-skinned per look and per day (gear, coat, headgear, trim tint).
- G4. B2: three NEW looks, one at a time, each shippable on its own and each a **creature world** with its own hostile body plan:
  **Frozen outpost** (snow, pale-blue light, bright; quadruped beasts), **Desert ruins** (harsh midday sun, sandstone; many-legged sand creatures),
  **Orbital station** (metal corridors, strip lights, vents, glass; floating aliens). Total 7 looks.
- G5. The menu, briefing, intro and end screen read from the universe record (universe number = calendar day index, planet, names, music, the day's hostile models).
- G6. Tests prove the calendar is valid and varied, and every hostile model is playable and fair.
- G7. Hostile models differ by universe (author's requirement). Roles stay the gameplay (see 7.3); the model is the body plan, the parts and the attack look.

## 3. Non-goals
New level layout generator, new gameplay roles or weapons, backend/accounts (Parts C-D), replay/ghost changes, monetisation. The calendar loop after day 90 is a
placeholder: the author will keep looking for new ideas and updates (new looks, new batches of days).

## 4. Anti-goals (failure even if it "works")
- Days that look identical back to back, or one look dominating the calendar.
- Anything non-deterministic: every client and the future server must resolve the same universe, twist, weapon and weights for a date.
- Unreadable or unfair hostiles: the role must be readable at a glance (colour-coded floor ring, name tag, alert icon stay; each role keeps a distinct silhouette in every
  world), a model must have a clear head / weak point, and what you see must be what you hit (hit volumes match the model).
- A model so big or small that a day becomes trivial or impossible.
- Breaking the relative asset base ("./") that makes the artifact load.

## 5. Constraints
- Procedural only (no image or audio files). Each built file < 750 KB (existing guard test). Models are built from primitives like today's.
- Layouts are shared by all looks, so a look = textures + lighting + props + exit styling + music mood + sky + 3 hostile models.
- Dates before `CALENDAR_START` use the old seed-derived behaviour so existing bests and ghosts keep working.
- Everyone plays the same day, so model sizes never make the leaderboard unfair between players; they only change how hard that day is. Guard rails keep days in range.

## 6. Approaches considered
1. 90 fully hand-written records - simple, verbose, hard to rebalance.
2. **Look families + variants + short universe records (chosen).** Easy to rebalance, testable, authored names.
3. Procedural universes from the seed - endless but no authored personality; rejected.
Scope chosen by the author: variants of the 4 looks AND 3 new looks; humans stay in the four Meridian looks; the three new looks are creature worlds.

## 7. Design (my calls unless marked "author")
### 7.1 Data
- `src/universe-data.js` (pure): `LOOKS` (7 families), `VARIANTS` (~3 per look), `UNIVERSES` (90 records), `CALENDAR_START`.
- `src/calendar.js` (pure): `universeForSeed(seed)` -> record. Day index = whole UTC days since `CALENDAR_START` (+1); beyond day 90 the calendar loops while the displayed
  universe number keeps counting (91, 92, ...). Before the start date: legacy fallback.
- Record: `{ n, world, look, variant, planet{base,atmo,cloud,ring}, hostiles{grunt,rusher,sniper:{name,tagline,model,extras}}, twist, weapon, music{...} }`.
- Twist and weapon are curated in the calendar so the rotation has variety; they remain data, so scoring weights are deterministic.
### 7.2 Hostile models
- A model registry: `buildHostile(role, modelId, extras)` returns the same interface `makeEnemy` uses today (root, head and body hit meshes, torso/head pivots,
  legs, aiming arm, muzzle, flash) so AI, hit detection and rendering keep working. Each body plan implements the animations: walk/gait, attack wind-up, attack, hit
  flinch, death.
- Body plans: **biped** (exists; used by the human soldiers), then one new plan per creature look: **quadruped** (frozen), **many-legged** (desert), **floating** (orbital).
  Models are built on a plan plus parts (head/horns/armour/tail/fins...), palette and `extras` (accessories and trim tint chosen by the day's variant).
- Today's per-type human gear moves into the default human model for each of the 4 Meridian looks (so they keep their current hostiles), plus new human models/extras per look.
- 21 models in total: 3 roles x 7 looks. The briefing and the menu show the day's models.
### 7.3 Roles stay gameplay (author asked for beasts/aliens; stats unchanged)
- grunt = mid-range shooter that strafes; rusher = melee charger; sniper = long-range, laser warning, slow high-damage shot. Stats stay per role.
- A creature expresses the role through its attack look: spit / energy bolt / claw lunge / beam instead of a gun flash; the shot origin is the model's muzzle point.
### 7.4 Size and hit rules (author: heights will differ)
- Each model has a size class (small / medium / large) with allowed height 1.0-2.6 m and width <= 1.6 m, its own head or weak-point volume and body volumes, declared in
  data and checked by tests. The headshot zone is never smaller than today's, and headshot = instant kill still applies. Floating models keep their weak point reachable
  (not above eye-line + 3 m, not behind geometry by construction).
- Hit volumes match the visible model within a tolerance (a test compares model bounds with declared volumes). Per-role stats (hp, damage, speed) do not change with size.
### 7.5 Wiring and order of work
- World, music, space and briefing read merged look+variant params instead of switching on 4 theme names. The universe tag and planet come from the record.
- B1 first: data layer, calendar, model registry with the biped plan, human models for the 4 Meridian looks, variants of the 4 looks, UI reads the record.
- B2, one look at a time: each adds the world look + its creature body plan + 3 models + music + planet, then unlocks its days. Until a look exists, its days are filled
  with variants of existing looks (the calendar never has holes).
- I write all 90 universes (names, taglines, planet palettes) for the author to review.

## 8. Tests (vitest)
Calendar: 90 entries; each record resolves to an existing look + variant + models; unique world names; no identical look+variant within 3 days; no look more than 2 days in a
row; twist differs from the previous day; every weapon and twist used; every look used; hostile names unique per day; loop beyond day 90; fallback before the start date;
determinism. Models: each builds for its role; height and width within class limits; head/weak point and body hit meshes present; declared volumes match bounds; headshot
zone not smaller than today's; same role never shares model + extras within 7 days.

## 9. Left to the builder
Exact variant and extras parameters, creature designs and animation tuning, tagline wording, the 90 names, music scale/tempo tuning, planet palettes, prop details.

## 10. Decided by the author
- Day 1 starts when the project is finished. `CALENDAR_START` is one constant set at launch; until then previews use a rolling preview start (and `?dev&day=N`) so all content can
  be viewed; setting the real date is a launch checklist item (Part E).
- After day 90 the calendar loops, and the author keeps looking for new ideas and updates.
- Hostile models differ by universe and may be beasts, aliens or wild animals; sizes will differ.
- Humans stay in the four Meridian looks; the three new looks are creature worlds (my proposal, accepted).

## 11. My calls to check
- One new body plan per creature look (quadruped, many-legged, floating); models vary per look, and per day through variant extras and tint.
- Hit volumes are per model (not one shared hitbox), kept honest by tests; stats stay per role.
- Creature "attack looks" replace gun flashes; shot origin = model muzzle point.
