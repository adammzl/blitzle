# Part D: Supabase backend and shared ghosts - design

Status: DRAFT for approval. Date: 2026-12-04. Parent: `design.md` section 5, builds on Part C (net adapter, local backend, screens).

## 1. Intent and why
Make the daily race real: one shared leaderboard per day, accounts, and the feature the author wants most: **race other players' ghosts**. A ghost is a recorded run (what `ghost.js` already records), so shared ghosts are "store the recording with the run and fetch it".

## 2. Decided by the author
- Ghost and replay are the same thing to the author; for now the goal is the **ghost as a feature**. Verifying runs by re-simulating them is **not** part of this (it stays Part F).
- Supabase, Google or email magic link; the author supplies only the public URL and anon key, never service keys.

## 3. Goals
- G1. `supabase/migrations/0001_init.sql`: `profiles`, `runs` (one best per user per day), `ghosts` (run_id, jsonb), row-level security: anyone reads the board, nobody writes tables directly.
- G2. `src/scoring.js`: the score formula extracted from `main.js` into a pure module shared by the game and the edge functions (behaviour identical; tests pin it).
- G3. `supabase/functions/start-run`, `submit-run` (Deno): start-run issues a signed run token with the server start time; submit-run checks token, elapsed time, recomputes the score with `scoring.js`, and runs plausibility checks on the ghost trace (see 8). Handlers are pure functions with an injected database so they are unit-tested in node.
- G4. `src/net-supabase.js`: second adapter implementation over plain `fetch` (no SDK), same contract as `net-local.js` (the shared contract test runs against it using a mock server); magic-link and Google sign-in through the Supabase Auth REST endpoints; falls back to the local backend when no project is configured or the user is a guest.
- G5. Shared ghosts: `getGhost(day, which)` on the adapter (`which`: `'mine' | 'top1' | 'rank:n'`); the menu Ghost button cycles Off / My best / Today's #1. With the local backend "Today's #1" is your own best. The race UI (ghost mesh, delta vs ghost) already exists and is reused unchanged; a shared ghost shows the owner's handle on its label.
- G6. `supabase/README.md`: exact steps (create project, run SQL, deploy functions, set secrets, paste URL and anon key into `public/config.js`), written for someone who has never used Supabase.
- G7. Tests: scoring parity with the old formula, trace validation, handlers with a fake db, adapter contract against a mock server, ghost source selection.

## 4. Non-goals
Replay re-simulation or a headless game (Part F), real-time anything, moderation tooling, payments, ghost browsing UI beyond the three sources.

## 5. Anti-goals
Service keys anywhere in the repo or bundle; trusting the client's score; shipping 25 KB ghosts in every leaderboard row; a broken game when the backend is unreachable (guests and offline play always work); changing ghost keys, the local ghost format, or legacy seeds.

## 6. Constraints
Plain `fetch`, each built file < 750 KB, relative base `./`, pure modules free of DOM, config via a small `public/config.js` (`window.DFPS_CONFIG = {url, anonKey}`) that is empty by default so the shipped game is local-only until configured. Ghost data format stays `{s,shots,kills,...}` (20 Hz samples) so Part F can verify it later.

## 7. Approaches (ghost storage)
1. **Separate `ghosts` table, fetched by run id (chosen).** Leaderboard queries stay small; the ghost is only fetched when you race it.
2. A jsonb column on `runs`: simpler, but every board query could drag 25 KB per row.
3. Supabase Storage files: cheap at scale, but adds buckets, policies and a second fetch path before it is needed.

## 8. Design (my calls)
- Auth: anonymous guests can play and keep local data; submitting requires sign-in. Profile handle lives in `profiles` (unique, same validation as `net-core.js`, mirrored in SQL as a check).
- Run token: HMAC over `{user, day, startedAt}` with a function secret; submit-run rejects tokens older than 10 minutes, wrong day, or `now - startedAt` shorter than the claimed run time minus 2 s.
- Plausibility (not proof): time within [8 s, 75 s + 30 s]; kills <= enemy count for that day's level (the level is generated from the seed with the same pure `level.js` code in the function); trace length matches t; consecutive samples move <= 1.6 x max speed x dt; final position near the exit for a CLEAR; fire events >= kills and <= ammo; headshots <= kills; score recomputed from components equals the claim +-1. Violations return a reason and nothing is saved. This stops casual tampering, not a determined cheater: that is Part F.
- One best per user per day: an upsert only when the new score is higher (tie keeps the earlier).
- Leaderboard read: top N via a SQL view joining `profiles`; your rank via a count of strictly higher scores.
- Ghost fetch: `top1` = ghost of the highest-scoring run for that day; `rank:n` likewise. Ghost label shows the handle.

## 9. Tests
Scoring parity with the old inline formula over a grid of inputs; trace validator (each violation, a legitimate recorded run passes); handlers (valid submit saves, replayed token rejected, stale token, wrong day, higher score upserts, lower does not); adapter contract (the shared `runContract`) against an in-process mock of the REST/function endpoints; `getGhost` selection; config-empty fallback to local; SQL is checked by loading it into a throwaway Postgres if available, otherwise reviewed and syntax-checked with a parser.

## 10. Left to the builder
Exact SQL (indexes, view), token encoding, mock-server shape, README wording, ghost label styling.

## 11. My calls to check
- Submitting requires sign-in; guests keep the local board. - Leaderboard rows are public, including handles. - "Today's #1" ghost is the default shared source. - The shipped build is local-only until `public/config.js` is filled in.
