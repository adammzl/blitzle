# Part C: net adapter, local backend, leaderboard and profile screens - design

Status: DRAFT for approval. Date: 2026-12-03. Parent: `design.md` section 5. Part D (Supabase, edge functions, shared scoring) plugs into what this builds.

## 1. Intent and why
The game is a daily race, so it needs the *shape* of competition before real servers exist: a place to send a finished run, a daily top list, a profile. Building it behind one adapter now means Part D swaps the backend without touching any screen.

## 2. Decided by the author
- Local backend shows **only your own runs**. No fake rivals in normal play. Sample rivals may exist only behind `?dev`, labelled "SAMPLE".

## 3. Goals
- G1. `src/net.js`: the adapter interface `submitRun(run) -> {rank, of, best}`, `getLeaderboard(day, limit) -> {rows, you}`, `getProfile() -> {handle, stats, history}`, `setHandle(name) -> {ok, error}`; `getNet()` returns the active backend (`local` now).
- G2. `src/net-local.js`: localStorage backend, one best run per day (higher score wins; ties keep the earlier), safe when storage is blocked (in-memory fallback, never throws), bounded size.
- G3. Pure helpers (tested): handle validation (3-16 chars, letters/digits/space/_/-, trimmed, profanity-free via a small blocklist), rank computation (rank = 1 + players with a strictly higher score), streak (consecutive UTC days with a run, ending today or yesterday), profile stats.
- G4. Leaderboard screen: day switcher (same arrows as the menu), top 10, own row highlighted, "SAMPLE" rows only in `?dev`, empty state ("Be the first today"). Opened from the menu and from the end screen.
- G5. Profile screen: handle (editable), runs, best score, best day, current streak, last 14 days.
- G6. End screen: a Leaderboard button and a rank line ("RANK #1 of 1 TODAY" / "NEW DAILY BEST" when it improves).
- G7. Tests for all pure parts; headless-browser check of both screens, the end-screen additions and blocked storage.

## 4. Non-goals
Real accounts or auth, any network call, server-side scoring or anti-cheat (Part D), ghosts of others (Part F), cosmetics or money.

## 5. Anti-goals
Fake data shown as real; a thrown exception when storage is blocked; changing ghost keys, the run record the game already builds, or legacy seeds; XSS from handles (render with textContent); built files over 750 KB.

## 6. Constraints
Vanilla DOM like the existing menu/end screens; relative base; each built file < 750 KB; pure logic has no DOM so it runs in vitest's node env; a run is identified by its day key (UTC date seed, 8 digits) plus twist/weapon/look exactly as `ghostKeyFor`.

## 7. Approaches
1. **Adapter + local backend + separate screens (chosen).** Clean seam for Part D; small.
2. Write screens straight against localStorage and rewrite for Supabase later: faster now, rewrites every screen in D.
3. Build the Supabase client now with a fake server: wasteful before the project and keys exist.

## 8. Design (my calls)
- Leaderboard key is the day seed only (one best per user per day across twist/weapon, which are fixed per day anyway). Dev overrides (`?twist=`, `?weapon=`, `?theme=`, `?seed=`) mark a run `unranked` and `submitRun` refuses it, so cheats never reach the list; this also limits the known public-URL-parameter issue.
- Run payload: `{day, score, t, kills, total, hp, headshots, kind, universe: n, twist, weapon, look}`. Only CLEAR runs rank; deaths are stored in history but not on the board.
- Sample rivals (dev only): 8 deterministic fake players per day from the day seed, flagged `sample: true`, never persisted.
- Screens are overlay panels (same visual language as `#how`/`#end`); keyboard: Esc closes.
- Rank line shows rank among stored players for the day: locally that is you only, so "#1 of 1".

## 9. Tests
Handle validation (length, charset, blocklist, trim), rank with ties, streak across month/year boundaries and gaps, profile stats, local backend (one best per day, tie keeps earlier, blocked storage fallback, bounded history, unranked refused, deaths excluded), adapter interface conformance (a shared contract test any backend must pass), leaderboard row building (own row highlight, sample flag only in dev), end-screen text builder.

## 10. Left to the builder
Exact visuals and copy of the two screens, blocklist words, history cap (suggest 120 days).

## 11. My calls to check
- Only CLEAR runs rank. - Dev-override runs never submit. - The handle defaults to `RUNNER-` plus 4 digits and is stored locally until Part D auth.
