// The net adapter. Screens and main.js only ever call getNet(); a backend is any object with:
//   name: string
//   submitRun(run) -> Promise<{accepted, reason?, rank?, of?, best?}>   run = {day, score, t, kills, total, hp, headshots, kind, universe, twist, weapon, look, unranked?}
//   getLeaderboard(day, limit?, {dev?}) -> Promise<{rows:[{rank,handle,score,t,you,sample}], you}>
//   getProfile() -> Promise<{handle, stats:{runs,clears,bestScore,bestDay,streak}, history:[{day,score,t,kind,universe}]}>
//   setHandle(name) -> Promise<{ok, value?, error?}>
// tests/net-contract.js is the executable version of this contract.
import { createLocalNet } from './net-local.js';
import { createSupabaseNet } from './net-supabase.js';

let active = null;
// Supabase only when public/config.js has a URL and anon key; otherwise (and for guests / failures) everything stays local.
export function getNet() {
  if (active) return active;
  const local = createLocalNet(), cfg = typeof window !== 'undefined' && window.DFPS_CONFIG;
  active = cfg && cfg.url && cfg.anonKey ? createSupabaseNet({ url: cfg.url, anonKey: cfg.anonKey, local }) : local;
  if (active.adoptHash && typeof location !== 'undefined' && location.hash) { try { if (active.adoptHash(location.hash)) history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ } }
  return active;
}
export const setNet = (n) => { active = n || null; };
