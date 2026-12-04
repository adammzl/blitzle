# Supabase backend and shared ghosts (Part D) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A Supabase backend (tables, edge functions, shared scoring, plausibility checks), a Supabase net adapter, and shared ghosts you can race from the menu.

**Architecture:** Pure logic in `src/scoring.js`, `src/validate-run.js`, `src/run-token.js` (Web Crypto, no DOM), used by both the game and the Deno edge functions (copied into `supabase/functions/_shared/` by `tools/sync-shared.mjs`, with a test that the copies are identical). Handlers are pure functions with injected dependencies; `index.ts` entries are thin. `src/net-supabase.js` implements the Part C adapter contract with `fetch`. `getGhost(day, which)` is added to the adapter contract and both backends.

**Tech Stack:** Vite 5, vitest 2 (node env), Deno edge functions, Postgres SQL, plain `fetch`.

**Spec:** `docs/superpowers/specs/2026-12-04-backend-shared-ghosts-design.md` (approved: "yes").

## Global Constraints
- No service keys, secrets or real project URLs in the repo or bundle; `public/config.js` ships empty (`window.DFPS_CONFIG = {}`) so the build is local-only until configured.
- Plain `fetch`, no Supabase SDK. Each built file < 750 KB; relative base `./`.
- Ghost format `{s,shots,kills,...}` (20 Hz) and ghost keys unchanged. The score formula must be byte-for-byte equivalent to today's `scoreOf` (parity test).
- Pure modules free of DOM and storage at import time; they must also run under Deno (ES modules, no Node-only APIs; use `crypto.subtle`).
- Offline, guest and unreachable-backend play always works (adapter errors never break the game or end screen).
- Commit per task `d: <title>`, push `b1-universes`, no PRs.

## Review Focus
- Replay of a used or expired run token, a token for another day, or a forged signature is rejected.
- A submitted score that disagrees with the recomputed one is rejected, never "corrected and saved" silently.
- Ghost payload bounds: huge arrays, NaN, negative or non-monotonic times are rejected before saving.
- Backend unreachable or 401 mid-run: the end screen still shows, local result is kept, no uncaught rejection.
- The shipped config is empty: adapter selection falls back to local with no network calls and no console errors.

---

### Task 1: Shared scoring module
**Files:** Create `src/scoring.js`; Modify `src/main.js` (`scoreOf` uses it); Test `tests/scoring.test.js`.
**Interfaces:** Produces `TIME_LIMIT = 75`, `scoreParts({t, hp, shots, hits, ammo, ammoMax, kills, total, weights:{time,hp,acc,ammo}}) -> {timeP, hpP, acc, ammoP, base, mult, total}` and `finalScore(parts, kind) -> number` (`Math.round(base * mult * (kind==='CLEAR'?1:0.3) * 100)`), identical to the formulas in `main.js` `scoreOf`/`endRun`. Consumes `TWISTS[*].weights` from `twists.js` at the call site only.
- [ ] Step 1: failing parity test: a copy of the OLD inline formulas lives in the test; compare over a grid (t 0-105, hp 0-100, shots/hits, ammo, kills/total including total 0) for every twist's weights and both kinds. Run: FAIL (module missing).
- [ ] Step 2: implement and make `main.js` call it. Full suite PASS, build. Commit `d: Shared scoring module`.

### Task 2: Run validation and run token
**Files:** Create `src/validate-run.js`, `src/run-token.js`; Test `tests/validate-run.test.js`, `tests/run-token.test.js`.
**Interfaces:** `validateGhostShape(g) -> {ok, error?}` (arrays of ints, `s.length % 4 === 0`, length <= 4*20*110, times non-negative and non-decreasing, finite); `validateRun({run, ghost, level, now}) -> {ok, reason?}` where `run` is the Part C payload plus `ammo, ammoMax, hits, shots, weights`, `level` is `{enemies: n, exit:{x,z}, start:{x,z}}`: checks time bounds [8, 105] s, kills <= level.enemies, headshots <= kills, shots <= ammoMax and >= kills, trace duration within 1 s of `t`, per-sample speed <= 1.6 x 9 m/s, first sample near start, last sample within 3 m of exit for CLEAR, recomputed score equals claim +-1 via Task 1. `signToken({user, day, startedAt}, secret) -> Promise<string>` and `verifyToken(token, secret, {now, day, maxAgeMs=600000}) -> Promise<{ok, user?, startedAt?, reason?}>` using `crypto.subtle` HMAC-SHA256, base64url.
- [ ] Step 1: failing tests (each violation, a legitimate synthetic trace passes, token round-trip, tamper, expiry, wrong day, wrong secret, malformed input never throws). Run: FAIL. Step 2: implement. Suite PASS. Commit `d: Run validation and tokens`.

### Task 3: Edge function handlers and shared-copy sync
**Files:** Create `supabase/functions/_shared/` (generated), `supabase/functions/start-run/index.ts`, `supabase/functions/submit-run/index.ts`, `src/handlers.js` (pure handlers), `tools/sync-shared.mjs`; Test `tests/handlers.test.js`, `tests/shared-sync.test.js`.
**Interfaces:** `handleStartRun({user, day, now}, {secret}) -> {status, body:{token, startedAt}}` (rejects unauthenticated and days other than today UTC +-1). `handleSubmitRun({user, body, now}, {secret, db, levelFor})` where `db = {getBest(user, day) -> {score}|null, saveRun(row), saveGhost(runId, ghost) -> void}` and `levelFor(day) -> level facts`; returns `{status, body}` with 200 `{rank, of, best}` / 400 `{reason}` / 401. `tools/sync-shared.mjs` copies `scoring.js, validate-run.js, run-token.js, handlers.js, net-core.js` into `_shared/`; the sync test asserts copies equal sources. `index.ts` files only wire Deno `serve`, Supabase auth user lookup and a real `db` over PostgREST using the function's injected env (never hardcoded).
- [ ] Step 1: failing handler tests with a fake db (valid submit saves run + ghost, used/expired/foreign-day token, forged signature, score mismatch rejected, lower score does not replace, tie keeps earlier, unauthenticated 401, oversize ghost 400). Run: FAIL. Step 2: implement handlers, entries, sync script. Suite PASS. Commit `d: Edge function handlers`.

### Task 4: SQL migration
**Files:** Create `supabase/migrations/0001_init.sql`; Test `tests/sql-lint.test.js`.
**Interfaces:** Tables `profiles(id uuid pk references auth.users, handle text unique check (...), created_at)`, `runs(id uuid pk, user_id, day int, score int, t real, kills int, total int, hp int, headshots int, universe int, twist text, weapon text, look text, created_at, unique(user_id, day))`, `ghosts(run_id uuid pk references runs on delete cascade, data jsonb)`; view `leaderboard_v` (day, rank-free rows joined with handle); RLS enabled on all: public select on `profiles` (handle only column via view) and `leaderboard_v`, no insert/update/delete policies for clients (functions use the service role from their own environment), select on `ghosts` allowed by run id. A `handle` check mirroring `validateHandle`.
- [ ] Step 1: failing lint test (file exists; contains each table, `enable row level security` for every table, no `grant ... to anon` of write privileges, no secrets). Step 2: write the SQL; if a Postgres binary is available load it into a throwaway database and run a few inserts, otherwise syntax-check with a parser and state that in the ledger. Commit `d: SQL migration`.

### Task 5: Supabase adapter and config fallback
**Files:** Create `src/net-supabase.js`, `public/config.js`; Modify `src/net.js` (`getNet()` picks supabase when `window.DFPS_CONFIG.url` and `anonKey` are set, else local), `index.html` (load `config.js`); Test `tests/net-supabase.test.js`, `tests/mock-supabase.js`.
**Interfaces:** `createSupabaseNet({url, anonKey, fetch, storage, local})` returning the Part C contract plus auth helpers `signInWithEmail(email)`, `signInWithGoogle()`, `signOut()`, `getSession()`; `submitRun` calls `start-run` (token acquired when play starts via `beginRun(day)`) then `submit-run`; reads use PostgREST on `leaderboard_v` and `ghosts`; any network failure rejects with a handled error and the adapter falls back to local for that call. `tests/mock-supabase.js` is an in-process fake `fetch` that implements the endpoints using the real handlers from Task 3.
- [ ] Step 1: failing tests: `runContract('supabase (mock)', ...)` from Part C, plus unreachable server falls back to local without throwing, 401 triggers `needsSignIn`, empty config selects local with zero fetch calls. Run: FAIL. Step 2: implement. Suite PASS, build, bundle guard. Commit `d: Supabase adapter`.

### Task 6: Shared ghosts in the game
**Files:** Modify `src/net.js` contract docs, `src/net-local.js` (`getGhost`), `src/net-supabase.js` (`getGhost`), `src/main.js` (ghost source state, menu button cycling, upload ghost with the run), `index.html` (Ghost button label states); Test extend `tests/net-contract.js` (`getGhost('mine')` returns the saved ghost after a clear, `top1` falls back to mine locally, unknown returns null) and `tests/ghost-source.test.js` for the pure cycling helper `nextGhostSource(cur, available)`.
**Interfaces:** `getGhost(day, which: 'mine'|'top1'|`rank:${n}`) -> Promise<{data, handle, score}|null>`; `nextGhostSource('off'|'mine'|'top1', {shared:boolean})` cycles Off -> My best -> Today's #1 (skipping top1 when `shared` is false). The ghost mesh label shows `handle` for shared ghosts. `submitRun` payload gains `ghost` (the recorder output) which local ignores and the Supabase adapter forwards.
- [ ] Step 1: failing tests (contract additions, cycling helper). Step 2: implement and wire; failure to fetch a shared ghost falls back to my best with a toast. Suite PASS, build. Commit `d: Shared ghosts`.

### Task 7: README, verification, publish
**Files:** Create `supabase/README.md`; Modify `design.md`, publish artifact `cd6e13ef-27c4-4a91-b74b-dd856f9af44f`.
- [ ] Step 1: write the README for a first-time Supabase user (create project, run SQL, create secrets, `supabase functions deploy`, Google provider and magic link settings, paste URL + anon key into `public/config.js`, how to test, what NOT to share). Step 2: `npx vitest run`, `npm run build`, `node tests/bundle-size.mjs`; production build in headless Chromium with the empty config: play, clear, end screen, leaderboard, ghost button cycles Off/My best (top1 hidden), no console errors; with a mock config pointing at an unreachable URL: game still works and falls back. Step 3: commit `d: verified and published`, push, publish (new hashed asset, remove the old one, changed `source/` files incl. `supabase/` and docs); report what was and was not verified (nothing was run against a real Supabase project).
