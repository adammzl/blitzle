# Net adapter, local backend, leaderboard and profile (Part C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A backend-agnostic net adapter with a localStorage backend, a Leaderboard screen, a Profile screen, and an end-screen Leaderboard button plus rank line.

**Architecture:** Pure logic in `src/net-core.js` (no DOM, no storage). `src/net-local.js` implements the adapter over localStorage with an in-memory fallback. `src/net.js` exports `getNet()`/`setNet()` and the contract documented in JSDoc. `src/screens.js` is the DOM for both screens. `main.js` wires menu buttons, end-screen additions and `submitRun` in `endRun`.

**Tech Stack:** Vite 5, vanilla DOM, vitest 2 (node env).

**Spec:** `docs/superpowers/specs/2026-12-03-net-adapter-leaderboard-design.md` (approved: "yes").

## Global Constraints
- No network calls. Handles render with `textContent` only (no `innerHTML` with user data).
- Each built file < 750 KB (`node tests/bundle-size.mjs`); relative base `./`.
- Ghost key format, the run record `endRun` builds, legacy seeds unchanged. Pure modules free of DOM and `localStorage` access at import time.
- Run payload: `{day, score, t, kills, total, hp, headshots, kind, universe, twist, weapon, look}`; `day` = the 8-digit UTC seed. Only `kind === 'CLEAR'` ranks; deaths go to history only. Runs under any dev override (`?twist=`, `?weapon=`, `?theme=`, `?seed=`, `?variant=`, `?day=`) are never submitted.
- Commit per task `c: <title>`, push branch `b1-universes`, no PRs.

## Review Focus
- Blocked or full localStorage (throws on get/set) never breaks play, the end screen or the menu; the in-memory fallback keeps working for the session.
- Hostile handle strings (`<img onerror>`, very long, emoji, whitespace-only) are rejected or rendered inert.
- Ties: same score keeps the earlier run; rank counts only strictly higher scores; a worse rerun never replaces the best.
- Streak across month and year boundaries and across gaps; a day with only a death does not count as a ranked day but does count as played (state the rule in the test names).
- Day switcher on the leaderboard for a day with no data shows the empty state; a corrupt stored blob resets cleanly.

---

### Task 1: Pure net logic
**Files:** Create `src/net-core.js`; Test `tests/net-core.test.js`.
**Interfaces:** Produces `validateHandle(s) -> {ok:boolean, value?:string, error?:string}` (trim, collapse inner whitespace, 3-16 chars, `[A-Za-z0-9 _-]`, blocklist of a few words case-insensitive); `defaultHandle(rand=Math.random) -> 'RUNNER-####'`; `rankOf(rows, score) -> {rank:number, of:number}` (`rows` = array of `{score}` best-per-player, rank = 1 + count of strictly higher scores, `of` = rows.length + 1 if score is not already in rows else rows.length — define by test); `streakOf(days:number[], today:number) -> number` (days are 8-digit seeds with a run; consecutive UTC days ending today or yesterday); `prevDay(seed)`; `profileStats(history) -> {runs, clears, bestScore, bestDay, streak}`; `sampleRivals(day, n=8) -> [{handle, score, t, sample:true}]` deterministic from `day`; `buildRows(entries, you, {dev, limit=10}) -> {rows:[{rank,handle,score,t,you,sample}], you}` merging sample rivals only when `dev`.
- [ ] Step 1: write failing tests for every function (handle valid/invalid/blocklist/XSS/whitespace, rank ties, streak across 2026-12-31→2027-01-01 and a gap, stats, sample rivals deterministic and flagged, buildRows highlights `you`, caps to `limit`, no samples when `dev` false). Run: FAIL (module missing).
- [ ] Step 2: implement. Run the full suite: PASS. Commit `c: Net core logic`.

### Task 2: Local backend and adapter
**Files:** Create `src/net-local.js`, `src/net.js`; Test `tests/net-contract.js` (shared contract helper, not a test file), `tests/net-local.test.js`.
**Interfaces:** Consumes Task 1. Produces `createLocalNet(storage?)` returning `{name:'local', submitRun(run) -> {accepted:boolean, reason?:string, rank?, of?, best?:boolean}, getLeaderboard(day, limit=10, {dev}={}) -> {rows, you}, getProfile() -> {handle, stats, history:[{day,score,t,kind,universe}]}, setHandle(name) -> {ok, value?, error?}}`; storage defaults to `window.localStorage` guarded by try/catch with an in-memory fallback; history capped at 120 days; corrupt JSON resets. `getNet()`/`setNet(n)` in `net.js`. `runContract(createNet)` in `tests/net-contract.js` asserts the interface any backend must satisfy.
- [ ] Step 1: failing tests: contract (accepts a CLEAR, rejects a DEAD from the board but records it in history, one best per day, worse rerun not replacing, tie keeps earlier, `setHandle` validation, default handle stable across calls), blocked storage (get/set throw) still works in memory, corrupt blob resets, history cap, unranked/dev refused by `submitRun({..., unranked:true})` with `reason:'unranked'`. Run: FAIL.
- [ ] Step 2: implement. Suite PASS, build. Commit `c: Local net backend`.

### Task 3: Leaderboard and Profile screens
**Files:** Modify `index.html` (two overlay panels `#lb`, `#prof` with the existing `#how` visual language, styles), create `src/screens.js`; Test `tests/screens-text.test.js` for the pure text helpers exported from `net-core.js` or `screens.js` (`rankLine(res) -> string`, `fmtScore`, `dayLabel(seed)`).
**Interfaces:** Consumes `getNet()`. Produces `openLeaderboard(day, {dev, onClose})`, `openProfile({onClose})`, `closeScreens()`, `rankLine({rank, of, best}) -> 'RANK #1 of 1 TODAY' | 'NEW DAILY BEST - RANK #n of m'`. Leaderboard: day arrows (reuse menu day logic via a callback `dayShift(day, dir)`), top 10 table, own row highlighted, SAMPLE badge for sample rows, empty state "Be the first today". Profile: handle input with Save and error text, stats grid, last 14 days strip. Esc closes. All user text via `textContent`.
- [ ] Step 1: failing tests for `rankLine`, `fmtScore`, `dayLabel`. Run: FAIL. Step 2: implement helpers, HTML, CSS and `screens.js`. Suite PASS, build.
- [ ] Step 3: headless-Chromium screenshots of both screens (empty, with 3 stored runs, `?dev` with sample rivals) at 960x540, read them, fix overflow and readability. Commit `c: Leaderboard and profile screens`.

### Task 4: Wire into the game
**Files:** Modify `src/main.js`, `src/endscreen.js`, `index.html`; Test extend `tests/endscreen.test.js` or `tests/screens-text.test.js` for `buildShareText` unchanged plus rank line.
**Interfaces:** Consumes Tasks 2-3. Menu gets a `Leaderboard` and a `Profile` button (next to Ghost/How to play); end screen gets `#eRank` (rank line) and an `eBoard` button; `endRun` builds the payload, sets `unranked` when any dev override or `?dev` param is active, calls `getNet().submitRun`, and passes `{rank, of, best}` to `showEnd` (`r.rank`). `showEnd` renders the rank line and wires `eBoard` to `openLeaderboard(seed)`; it must not throw if `r.rank` is missing.
- [ ] Step 1: failing tests for the end-screen rank text builder with missing rank. Step 2: wire. Suite PASS, build, bundle guard. Step 3: commit `c: Leaderboard wired into menu and end screen`.

### Task 5: Verify in a real browser and publish
**Files:** Modify `design.md` (status), publish artifact `cd6e13ef-27c4-4a91-b74b-dd856f9af44f`.
- [ ] Step 1: `npx vitest run`, `npm run build`, `node tests/bundle-size.mjs`. Step 2: production build in headless Chromium: play to a CLEAR via `window.__game` (or force `endRun` through the game API), see the end screen rank line, open Leaderboard from the end screen and the menu, open Profile, change handle, reload and confirm persistence, run with storage blocked (override `localStorage` getters to throw before load) and confirm play, end screen and menu still work, run with `?dev&seed=...` and confirm the run is not submitted, no console errors. Step 3: commit `c: verified and published`, push, publish (new hashed asset, remove the old one, changed `source/` files and docs) and report exactly what was and was not verified.
