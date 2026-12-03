# B2.3: Orbital station (third creature look) - design

Status: DRAFT for approval. Date: 2026-12-03. Parent: `2026-12-03-universes-calendar-design.md`. Builds on B1, B2.1 (bear) and B2.2 (scorpion).

## 1. Intent and why
Third creature world, and the first hostile that floats. A dark space-station interior whose memorable hostile is a glowing jellyfish drifter. It must feel unlike the bright snow and sand worlds the moment the menu loads.

## 2. Decided by the author
- The rusher is a **jellyfish drifter** (option 1 of three: jellyfish, eye horror, wasp).
- Grunt and sniper are humans (station crew), as in Frozen and Desert.

## 3. Goals
- G1. New look `orbital`: dark panelled metal walls, cyan and magenta light strips, deck-plate floor, viewport windows onto a planet, floating dust. Variants: base, `powerfail` (red emergency light), `breach` (cold blue, debris).
- G2. Jellyfish rusher: translucent dome, bright core as the weak point, trailing tentacles, hovering ~0.9 m above the floor; bobbing drift, pulse-lunge when charging, tentacle flare on the swing, flinch and death.
- G3. Station-crew human kits (grunt, sniper). G4. Seven-look calendar, `orbital` 12-18 days. G5. Tests.

## 4. Non-goals
New roles, weapons, twists, backend; changing layout generator; changing legacy (pre-start) behaviour; true flight pathing (it still moves on the floor plane; only the model hovers).

## 5. Anti-goals
Unfair or invisible: translucency must not make it hard to see in dark rooms (core and tentacle tips glow, red ring stays). Head weak point >= 0.5 m, headshot = instant kill, stats unchanged. Existing days 1-4, ghosts, keys or legacy fallback changed. Built files over 750 KB.

## 6. Constraints
Procedural primitives, no assets, pure data modules stay pure, each built file < 750 KB, rig contract (`legs, arm, armL, torsoG, headG, flash, muzzle`, hit lists) honoured; size rule width <= 1.6, length <= 2.4, height <= 2.6 (hover included).

## 7. Approaches
1. **Jellyfish drifter (chosen).** Best readable in the dark, most unlike bear and scorpion. 2. Eye horror: stock FPS monster. 3. Wasp: too close to the scorpion.

## 8. Design (my calls)
- `CREATURES.jellyfish` in `hostile-models.js`; `buildJellyfish(extras)` in `creatures.js`; extras: halo ring, spines, barnacles, antenna.
- The model hovers inside its root (root stays on the floor so ring, name tag, hit tests are unchanged); `legs` are four tentacle clusters driven by `animate`.
- `THEME_DEFS.orbital` in `world.js` (dark, no bright styling), texture and scenery branches (viewport with planet, strip lights).
- Music mood: slow, wide, detuned. Calendar re-dealt to seven looks; days 1-4 unchanged; seed picked so wrap-around rules hold.

## 9. Tests
Jellyfish within size limits, head >= 0.5 m, hit meshes present, animate has no NaN, extras valid; orbital variants valid; calendar rules with seven looks (each look >= 12, orbital 12-18, jellyfish rusher, crew kits); headless Chromium check of three orbital days plus a legacy day.

## 10. Left to the builder
Proportions, colours, gait/pulse timing, 24 world names and hostile names, music tuning.
