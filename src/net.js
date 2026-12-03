// The net adapter. Screens and main.js only ever call getNet(); a backend is any object with:
//   name: string
//   submitRun(run) -> Promise<{accepted, reason?, rank?, of?, best?}>   run = {day, score, t, kills, total, hp, headshots, kind, universe, twist, weapon, look, unranked?}
//   getLeaderboard(day, limit?, {dev?}) -> Promise<{rows:[{rank,handle,score,t,you,sample}], you}>
//   getProfile() -> Promise<{handle, stats:{runs,clears,bestScore,bestDay,streak}, history:[{day,score,t,kind,universe}]}>
//   setHandle(name) -> Promise<{ok, value?, error?}>
// tests/net-contract.js is the executable version of this contract.
import { createLocalNet } from './net-local.js';

let active = null;
export const getNet = () => active || (active = createLocalNet());
export const setNet = (n) => { active = n || null; };
