# Daily FPS - overall design

Status: RECONSTRUCTED from session notes and the code after a container reset. The originally approved doc
(2026-12-03-daily-fps-design.md) is lost. Anything marked [PROPOSED] was never decided. Please correct what is missing or wrong.

## 1. Vision
A browser first-person speedrun. Every day the Clock posts ONE level, the same for every runner on Earth
(seed = UTC date YYYYMMDD). A run takes about 75 seconds. Every day is a different UNIVERSE: its own planet,
world name, hostiles, map style, twist and music. Goal: something the author is proud of, with a chance of earning money.
Fiction: Meridian, 2091. The Syndicate sells time; every kill steals seconds back.

## 2. Player flow
1. Menu: space scene (operator on a platform facing today's planet) + "UNIVERSE n . NAME". Card with date, countdown to
   next zone, zone / twist / weapon, hostile count, best score. Buttons: PLAY, Meet the hostiles, How to play, Ghost, Music, day arrows.
2. Enemy briefing (first time per universe, or via "Meet the hostiles"): the three hostile types with names and taglines.
3. Space intro (~12 s): operator on the platform -> camera rises and pulls back -> dives through the clouds into a white-out
   -> layout pass over the zone (green beam on the exit, teal ring at the start) -> crane down into first person.
   Space / Enter / Esc / click skip it; R restarts the run without it.
4. Run (~75 s): kill hostiles, reach the exit. The exit is never locked.
5. End screen: score breakdown, share card, retry, Leaderboard button and a rank line (local backend only for now).
6. Back to the menu.
Guests can always play, with no account.

## 3. Gameplay rules (locked)
- Player 9 m/s, snappy accel. 2 s start grace. 40 bullets. Body hit 34 dmg, headshot = instant kill.
- Gunshots alert enemies within ~15 m; one noticing alerts its neighbours.
- Enemies: grunt (strafes, pistol), rusher (melee charge), sniper (laser warning, rifle). 9-16 per level, each placed in view of
  a doorway of its room. No dormant or ambush spawns.
- Kill multiplier = 0.4 + 0.6 * kills/total.
- Score weights by default: time 40, HP 25, accuracy 20, ammo 15 (changed per twist).
- Time Steal: +2 s per kill, +4 s for a headshot, chaining up to +3, total cap +30 s.
- Daily twist (e.g. HEADSHOTS ONLY) and daily weapon (e.g. SHOTGUN / BREACHER) derived from the seed.
- Ghost: your own best run replays as a ghost (G toggles).

## 4. Universes and content calendar (Part B1 built: data, calendar, kits, variants; B2 creature looks pending)
A universe = planet look + world name + 3 hostile re-skins (name + tagline) + map style/theme + twist + music mood.
Today: the 4 existing themes are universes 1-4 (src/universes.js): bunker KESSARA-9, ruins EMBER REACH, city NEON WARD-7, forest PINE HOLLOW.
Part B: a data layer plus a 90-day calendar (universes, enemy re-skins, map styles, twists, music moods). Names are placeholders.

## 5. Accounts, leaderboards, anti-cheat (Parts C, D)
- Backend: Supabase. Auth: Google or email magic link. The user creates the project and gives only the public URL and anon key,
  NEVER service keys.
- Tables: profiles, runs. One best entry per user per day.
- Edge functions: start-run, submit-run. The server recomputes the score from the submitted run data (shared scoring/validation module with tests).
- Client: a net adapter with a local backend first, then Supabase. Screens: Leaderboard, Profile. End screen gets the Leaderboard button and rank line.
- Part F (later): replay verification and other players' ghosts.

## 6. Money [PROPOSED - nothing decided]
Ideas to discuss: cosmetic operator skins, supporter tier, sponsored universe, non-intrusive ads on the menu. Not designed yet.

## 7. Tech
Vite + three.js (procedural textures, no asset files), relative base "./" (REQUIRED: root-absolute URLs 404 in the artifact viewer).
Modules: level.js (seeded level generation, fairness check), world.js (themes), enemies/characters.js, audio.js + music.js,
space.js + space-path.js (space scene and camera), zone-path.js (zone half of the intro), cinematic.js (stage, intro wrapper, markers),
briefing.js, endscreen.js, universes.js, twists.js, main.js. Hosting (Part E): Cloudflare Pages suggested.

## 8. Roadmap
A presentation pass (briefing, space intro, end screen, menu): DONE, menu and intro just reworked.
B1 universe data + 90-day calendar + human kits + look variants: DONE | B2.1 Frozen outpost (white-bear creature, snow look, 12 days): DONE | B2.2 Desert ruins (sand-scorpion creature, sun look, 12 days): DONE | B2.3 Orbital station (hovering jellyfish creature, dark station look, 13 days): DONE | C net adapter + local backend + leaderboard/profile screens: DONE (local only; only today's real zone ranks, dev-override and past-map runs never submit) | D Supabase backend + shared ghosts: DONE in code (SQL, start-run/submit-run, shared scoring, plausibility checks, Supabase adapter, Ghost button Off/My best/Today's #1, README); NOT yet run against a real Supabase project |
E hosting | F replay verification (server re-simulates runs; shared ghosts already done in D).

## 9. Known issues / open questions
- Sniper coat flaps look boxy; planet ring is a flat grey band; enemy/universe names are placeholders.
- Audio, real mouse feel and pointer lock inside the real viewer are unverified.
- Menu/flow items the user said were "discussed earlier" may still be missing.
