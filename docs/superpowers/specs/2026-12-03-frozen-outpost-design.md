# B2.1: Frozen outpost (first creature look) - design

Status: DRAFT for approval. Date: 2026-12-03. Parent: `2026-12-03-universes-calendar-design.md` (Part B). Builds on the shipped B1 (calendar, kits, variants).

## 1. Intent and why
Every day should feel like a different universe. B1 gave 90 days across four human worlds. The author wants some days to be worlds with *beasts*. Frozen outpost is the
first: a bright snow world whose most memorable hostile is a mutated white bear. It must feel like a new world on the first second of the menu, not a reskin.

## 2. Decided by the author
- The rusher is a **white bear that looks more beast/mutated** (not a plain bear). Body plan: **true quadruped** (option 1: four legs, low and heavy, big head).
- **Grunt and sniper are humans** (blended into the same world). This reverses the B-design line "humans stay in the four Meridian looks"; the parent spec is updated to match.
- Heights differ per model; roles stay gameplay (stats unchanged).

## 3. Goals
- G1. New look `frozen`: snow floor, pale-blue bright light, light fog, prefab/ice-block outpost walls, snow drift scatter, falling snow, pale sky gradient, cold exit lamp. Distinct at a glance from the 4 existing looks. 3 variants (base, one stormy, one calm/aurora).
- G2. Mutated white bear model, role rusher: quadruped gait, charge, rears up on hind legs for a two-paw swing, hit flinch and death; head = weak point; same AI and hit detection, no gameplay change.
- G3. Frozen human kits for grunt and sniper (parka, fur collar, hood, goggles, long white coat for the sniper), same fairness rules as B1 kits.
- G4. Calendar: `frozen` joins the rotation (~1 day in 5). Records, world names and hostile names for those days are authored. Music mood for the look.
- G5. Tests: bear fairness and rig tests, extended calendar validity, variant tests cover the new look.

## 4. Non-goals
Desert ruins and Orbital station (B2.2, B2.3, own plans); new roles, weapons or twists; backend; changing the layout generator; changing legacy (pre-start) behaviour.

## 5. Anti-goals (a failure even if it works)
- Bear trivially easy (tiny, slow-looking) or unfair (huge, head hard to hit); the headshot zone is never smaller than today's, headshot = instant kill still applies.
- Looks like a man in a bear suit, or like a reskinned human.
- Role unreadable: ring colour (red for rusher), name tag, alert icon stay; the bear keeps a clearly different silhouette from the two humans.
- Existing days, ghosts, best-run keys or the legacy fallback change. Built files over 750 KB. Relative base broken. Non-determinism.

## 6. Constraints
Procedural primitives only, no assets. Pure data stays pure (no three.js in universe/calendar/model data). Each built file < 750 KB. Layouts are shared by all looks.
Rig contract: AI/animation use `legs, arm, armL, torsoG, headG, flash, muzzle` and the head/body hit lists (`updateEnemy` drives `legs[0..1]`, `arm`, `armL` by weapon type).

## 7. Approaches (bear body)
1. **True quadruped with its own gait and rear-up swing (chosen by the author).** Most beast-like; needs bespoke animation, so it adds a per-model animation hook beside the human one.
2. Upright mutant bear on the human rig: cheap but reads as a bear costume. Rejected.
3. Quadruped driven by the human rig: quick but a stiff gait. Rejected.

## 8. Design (my calls unless marked "author")
- Registry: `hostile-models.js` gains a `CREATURES` table (bear plus size class, declared head/body volumes, role). `getModel(look, role, id)` returns `{kind:'human', kit}` or `{kind:'creature', id}`. `makeEnemy` branches on kind.
- Bear: shoulder height about 1.25 m, standing reach under 2.6 m, width under 1.6 m. Mutations: patchy white/grey fur plates, spine spurs, oversized jaw with a pale glow, one swollen forelimb. Weak-point head volume at least 0.5 m across (above today's 0.41 floor). Floor ring stays red.
- Animation hook: a creature supplies `animate(e, dt, ctx)` for gait/swing/flinch/death; humans keep the current code path. Gameplay numbers (hp, speed, damage, ranges) stay in `enemy-types.js`.
- World: `frozen` entry in `THEME_DEFS` plus texture/prop branches; a few `level.theme ===` switches gain a frozen case. `THEMES` in `level.js` stays the four legacy themes (so legacy seeds are unchanged); `LOOK_KEYS` gains `frozen`.
- Calendar: rotation orders extended to five looks; days 1-4 stay as they are; later days re-dealt and re-authored (nothing has launched, so no player data is affected). Frozen days use the bear for rusher and frozen kits for the humans.
- Music: cold sparse mood (slow, sine lead, wide chords).

## 9. Tests
Bear: builds; height and width within limits; head and body hit meshes present; head box >= today's baseline and >= 0.5 m; hit list matches visible parts; animation hook runs for walk/charge/swing/flinch/death without NaN; looks distinct from the human silhouettes (height ratio check). Calendar: all B1 validity tests keep passing with 5 looks. Variants: `frozen` has >= 3 valid variants. Visual: headless Chromium screenshots of bear states and 3 frozen days (WebGL is off in the artifact viewer, so the real viewer is not verified).

## 10. Left to the builder
Exact bear proportions and colours, gait timing, the frozen texture look, prop details, the 24 frozen-day world names and hostile names, music tuning.

## 11. My calls to check
- Bear is melee only (as the rusher role), no ranged attack.
- Only the bear is a creature in this look; grunt and sniper are humans.
- Existing days 5-90 are re-dealt to make room for frozen days.
