// Guards for the artifact build.
// 1) The viewer serves the page under /_f/v1/, so every URL in index.html must be relative ("./assets/..."), never root-absolute ("/assets/...").
//    A root-absolute URL 404s in the viewer and the game hangs on the loading screen.
// 2) Keep every built file well under 750 KB (an 807 KB single script was also suspected earlier).
import { readdirSync, statSync, readFileSync } from 'fs';
let bad = 0;
const html = readFileSync('dist/index.html', 'utf8');
const abs = [...html.matchAll(/(?:src|href)="(\/[^"/][^"]*)"/g)].map(m => m[1]);
if (abs.length) { bad++; console.log('FAIL root-absolute URLs in dist/index.html: ' + abs.join(', ')); } else console.log('PASS index.html uses only relative URLs');
const LIMIT = 750_000;
for (const f of readdirSync('dist/assets')) { const n = statSync('dist/assets/' + f).size; const ok = n < LIMIT; console.log((ok ? 'PASS ' : 'FAIL ') + f + ' ' + n + ' bytes'); if (!ok) bad++; }
process.exit(bad ? 1 : 0);
