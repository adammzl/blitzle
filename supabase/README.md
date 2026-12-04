# Setting up the Daily FPS backend (Supabase)

You do this once. It takes about 30 minutes. Until you do, the game runs fully offline with a local-only leaderboard, so nothing is broken by skipping it.

**What you will share with me or put in the game:** only the *Project URL* and the *anon key* (both are public by design). **Never** paste the `service_role` key, the database password or `RUN_TOKEN_SECRET` anywhere in this repo or in a chat.

## 1. Create the project
1. Sign up at supabase.com and create a new project (free tier is fine). Pick the region closest to your players.
2. Open **Project Settings -> API**. Copy the **Project URL** and the **anon public** key. Keep the project reference (the `abcdxyz` in `https://abcdxyz.supabase.co`).

## 2. Create the tables
1. Open **SQL Editor -> New query**, paste the whole of `supabase/migrations/0001_init.sql`, and press **Run**. You should see "Success".
2. Check **Table Editor**: `profiles`, `runs`, `ghosts` exist. Each shows a green "RLS enabled" badge. Do not turn RLS off.

## 3. Turn on sign-in
1. **Authentication -> Providers -> Email**: enable it (magic link; no password needed).
2. **Authentication -> URL Configuration**: set **Site URL** to where the game is hosted (for testing `http://localhost:5173`), and add the same address under **Redirect URLs**.
3. Google (optional): in Google Cloud Console create an OAuth client (type Web), add `https://<ref>.supabase.co/auth/v1/callback` as an authorised redirect URI, then paste the client id and secret into **Authentication -> Providers -> Google**.

## 4. Deploy the two functions
Needs the Supabase CLI (`npm i -g supabase`) and a terminal in this repository.
```bash
supabase login
supabase link --project-ref <ref>
npm run sync:shared
supabase secrets set RUN_TOKEN_SECRET=$(openssl rand -hex 32)
supabase functions deploy start-run
supabase functions deploy submit-run
```
`npm run sync:shared` copies the scoring and validation code into `supabase/functions/_shared`. Run it again whenever those source files change (a test fails if the copies are stale). `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are given to the functions by Supabase itself; you never set them.

## 5. Point the game at the project
Edit `public/config.js`:
```js
window.DFPS_CONFIG = { url: 'https://<ref>.supabase.co', anonKey: '<anon public key>' };
```
Then `npm run build` and deploy `dist/` as before.

## 6. Check it works
1. Open the game, sign in with your email (the link in the mail brings you back signed in).
2. Play and clear a zone. The end screen should say `RANK #1 of 1` (or better), and the run should appear in **Table Editor -> runs**.
3. Press Ghost on the menu until it says "today's #1": you race the best run for the day.

## How it behaves
- **Guests** can always play. Their runs stay on their device and are not ranked.
- **Rankings**: only a clear on today's real zone, with no developer URL options, is sent. The server recomputes the score and rejects impossible runs (too fast, too many kills, teleporting, wrong score).
- **Honest limit**: these checks stop casual tampering, not a determined cheater, because the server does not replay the run. Replay verification is a later part (F). Ghost recordings already use the format it will need.
- **Offline or server down**: the run is kept locally and the game carries on.

## If something goes wrong
| Symptom | Likely cause |
|---|---|
| End screen says "OFFLINE" or no rank | functions not deployed, wrong URL in `config.js`, or `RUN_TOKEN_SECRET` not set |
| Run rejected with `score` | `npm run sync:shared` not re-run after changing scoring code, then redeploy |
| Magic link opens a blank/old page | Site URL / Redirect URL in step 3 does not match where the game is hosted |
| `new row violates row-level security` | something tried to write a table directly; runs and ghosts are written only by the functions |
| Handle "taken" | handles are unique; pick another |

## Not tested yet
This was built and tested against a mock server and a throwaway local PostgreSQL, not a real Supabase project. Expect small differences on the first real run (Google setup, redirect URLs, function permissions); send me the exact error text and I will fix it.
