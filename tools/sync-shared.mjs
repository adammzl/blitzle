// Copies the pure modules the edge functions import into supabase/functions/_shared (Supabase deploys each function with its own folder tree).
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SHARED = ['scoring.js', 'validate-run.js', 'run-token.js', 'handlers.js', 'level-facts.js', 'net-core.js', 'calendar.js', 'level.js', 'twists.js', 'universe-data.js', 'lore.js'];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync('supabase/functions/_shared', { recursive: true });
  for (const f of SHARED) copyFileSync(`src/${f}`, `supabase/functions/_shared/${f}`);
  console.log('synced', SHARED.length, 'files');
}
