#!/usr/bin/env python3
# Authoring helper for the 90-day calendar: emits the UNIVERSES literal into src/universe-data.js.
# The generated file is the source of truth; edit it (or this script and re-run) to change content.
import json, re, sys
import itertools, random
LOOKS = ['bunker', 'ruins', 'city', 'forest', 'frozen', 'desert', 'orbital']
VAR = {'orbital': ['base','powerfail','breach'], 'desert': ['base','duststorm','goldenhour'], 'frozen': ['base','whiteout','aurora'], 'bunker': ['base','redalert','flooded'], 'ruins': ['base','dawn','ashstorm'], 'city': ['base','rain','blackout'], 'forest': ['base','ember','mist']}
TW = ['ammo','headshot','swarm','sniper','blackout','sprint']; WP = ['carbine','pistol','smg','shotgun']
BPM = {'bunker': 92, 'ruins': 86, 'city': 108, 'forest': 78, 'frozen': 70, 'desert': 96, 'orbital': 74}
FAST = {'redalert','ashstorm','blackout','ember','whiteout','duststorm','powerfail'}; CALM = {'flooded','dawn','mist','aurora','goldenhour','breach'}
BEAR_EXTRAS = ['scarf','patch','badge','antenna']; SCORPION_EXTRAS = ['scarf','patch','badge','antenna']; JELLYFISH_EXTRAS = ['halo','spines','barnacles','antenna']
EXTRA = ['goggles','scarf','badge','antenna','patch','shades','pouches']
KITS = {'orbital': ['crew', None, 'airlock'], 'desert': ['nomad', None, 'dunewatch'], 'frozen': ['crew', None, 'whitecoat'], 'bunker': ['vault','breacher','watcher'], 'ruins': ['ash','cinder','dusk'], 'city': ['enforcer','bruiser','eye'], 'forest': ['ranger','feral','moon']}
ROLES = ['grunt','rusher','sniper']
WORLDS = {
 'orbital': ['HELIOS RING','TETHER STATION','NADIR DOCK','CORONA HAB','LAGRANGE-5','THE SPINDLE','AURORA RELAY','VANTAGE ARRAY','ZENITH PLATFORM','COLD APOGEE','OBSIDIAN HAB','PERIGEE YARD','ORBITAL FOUNDRY','MERIDIAN LOCK','KESTREL DOCK','HALO COMPLEX','DARKSIDE RELAY','THE GANTRY','CINDER SATELLITE','SOLSTICE ARRAY','TRANSIT RING','QUIET ORBIT','VOID HARBOUR','STARDUST DECK'],
 'desert': ['KHARAZ DUNES','SALT REACH','AMBER MESA','THE GLASS DUNES','SCORCH BASIN','MIRAGE WELLS','OBELISK FLATS','KHEPRIN SANDS','DRY CISTERN','SUN TEMPLE','HOLLOW MINARET','CARAVAN’S END','BLEACHED COURT','THE LONG DUNE','SIROCCO GATE','NOMAD ROW','SERPENT STAIRS','TALL SAND KEEP','OASIS OF ASH','ZENITH BAZAAR','COPPER WADI','THE BURNING ARCH','DUNEFALL','SAND VAULT'],
 'bunker': ['KESSARA-9','HOLLOW VAULT','DEEPWATCH 4','TALLOW STATION','GRAVEMARK','SUBLEVEL ZERO','IRON CISTERN','COLD ARCHIVE','SILO 12','PARAGON BUNKER','LAST BULKHEAD','MERIDIAN VAULT','CARDINAL DEEP','OSSUARY-3','BLACKLINE','THE LEDGER','ASH SILO','QUIET SHAFT','RELIQUARY','HALCYON-B','WARDEN’S REST','STILL WATER','KILN-6','THE ESCROW'],
 'ruins': ['EMBER REACH','CINDER STEPS','SAND CHAPEL','KARAK DUSK','THE BROKEN ARCH','OSSIAN FORUM','SUNDER GATE','ASHEN COURT','LAST BASILICA','RUSTED ZENITH','VESPER TERRACE','MARROW HALL','DRIFT CITADEL','COPPER STAIRS','GLASS ACROPOLIS','THE SALT STEPS','HOLLOW BELFRY','DUSKHAVEN','THORN COLONNADE','PYRE ROW','SCARLET MESA','THE WIDOW’S WALL','TARNISH','SEPULCHRE-9'],
 'city': ['NEON WARD-7','CHROME ALLEY','LOWLIGHT DISTRICT','KOWLOON-X','THE GLASS MILE','VELVET GRID','SLIPSTREAM SQUARE','OVERPASS 9','RAINMARKET','TOLL ROW','CINDER NEON','HALOGEN WARD','TRANSIT CROSS','CORPORATE REACH','SYNDICATE PLAZA','THE LONG BLOCK','ARCADE 22','STATIC DISTRICT','MIDNIGHT FREIGHT','SIGNAL HILL','PAWN TOWER','GRIDLOCK-3','THE UNDERPASS','LUMEN ROW'],
 'frozen': ['WHITE STATION','POLAR WARD','ICE LOCK 9','HOARFROST BASE','NORTHERN CISTERN','CRYO FIELD','THE WHITE LINE','GLACIER RUN','PERMAFROST-4','FROZEN RELAY','ARCTIC DEPOT','SNOWBOUND DOCK','WINTERMARK','SLEET HOLLOW','TUNDRA GATE','THE PALE YARD','BLIZZARD KEEP','ICEFALL CAMP','COLD STORAGE','SHIVER POINT','FLURRY STATION','BOREAL OUTPOST','HIBERNAL-3','DEEP WINTER'],
 'forest': ['PINE HOLLOW','THORNWOOD','MOONGLADE','WITHERBROOK','LANTERN BOG','HOLLOW OAKS','SILVER FERNS','DEEPROOT','OWL MARCH','GRAVE CANOPY','MIRKWATER','STAG REACH','FEN OF LAMPS','IVORY GROVE','WILLOW WAKE','DARKMOSS','BRAMBLE KEEP','HEARTWOOD-5','COLD HOLLOW','NIGHT ARBOR','FOXFIRE GLEN','THE TANGLE','WYRM PINES','LOW CANOPY'],
}
PLANETS = {
 'orbital': [('#1c3050','#60b8ff','#a0c0e8',True),('#2a2050','#a080ff','#b8a8e8',False),('#103a48','#40e8e0','#90d0d0',True),('#401c40','#ff60c8','#d098c8',False),('#1c3a60','#70c0ff','#98b8e0',True),('#303a58','#90a0ff','#b0b8e8',False)],
 'desert': [('#c89a5a','#ffd890','#f0e0b8',False),('#b8804a','#ffb870','#ecd0a0',True),('#d4a870','#fff0b0','#f8ecc8',False),('#a8704a','#ff9a60','#e8c0a0',True),('#c8a878','#ffe0a0','#f4e4c0',False),('#b88a5a','#ffc880','#f0d8b0',True)],
 'bunker': [('#6b6f66','#9fb5a8','#c9d3cc',False),('#58606a','#8fb0c8','#c0ccd6',False),('#74685a','#c8b090','#d8ccb8',True),('#4a5a52','#80c0a8','#b8d4c8',False),('#6a5a6a','#b890b8','#d4c0d4',True),('#5a6270','#88a0d0','#c0c8e0',False)],
 'ruins': [('#8a4a38','#ff9a62','#e8b48a',True),('#9a5a30','#ffc070','#f0d0a0',False),('#7a3a40','#ff7a8a','#e8a8b0',True),('#8a6a3a','#ffd080','#ecd8a8',False),('#6a3a30','#e87850','#d8a088',True),('#a07048','#ffb890','#f0d0b8',False)],
 'city': [('#1d2c4f','#4aa8ff','#7a8fc2',False),('#2a2050','#a070ff','#a898d8',True),('#103a4a','#40e0e8','#80c8d0',False),('#401c48','#ff5ad0','#c890c8',False),('#1c3a5a','#60c0ff','#90b0d8',True),('#2a2a58','#8890ff','#a8a8e0',False)],
 'frozen': [('#d8e4ee','#9ad4ff','#ffffff',False),('#c8d8e8','#a0f0ff','#f0faff',True),('#b0c4d8','#80b8ff','#e0ecf8',False),('#d0e0e0','#90e0d8','#f4fcfc',True),('#a8b8d0','#a0a8ff','#dce0f4',False),('#e0e8f0','#ffd8b0','#fff4e8',True)],
 'forest': [('#1f4a3c','#58e0c0','#a8d8c8',True),('#2a5a28','#90e870','#c0e0a8',False),('#1a4a50','#50d8e0','#a0d4d8',True),('#3a4a20','#c8e060','#d4e0a0',False),('#2a3a50','#70b0e8','#a8c4e0',True),('#3a5038','#a0d8a0','#c8e0c0',False)],
}
POOL = {
 'orbital': {'grunt': [('DECK GUARD','Mag-boots and a steady hand.'),('AIRLOCK WARDEN','Opens doors only for himself.'),('HAB SENTRY','Fights where there is no up.'),('DOCK MARSHAL','Controls every cargo bay.'),('ARRAY TECH','Armed, and wishes he were elsewhere.')],
            'rusher': [('MOON JELLY','Glows brighter the closer it gets.'),('VOID BLOOM','Opens in the dark and does not close.'),('SOLAR SIREN','Beautiful. Stings anyway.'),('TETHER WRAITH','Rides the cables, wants your oxygen.'),('GLASS DRIFTER','See-through. Not harmless.')],
            'sniper': [('GANTRY EYE','Waits on the beam with the stars behind.'),('PORTHOLE SHOT','One window. One answer.'),('ZERO-G MARKSMAN','Rolls as he fires, never misses.'),('RELAY WATCHER','Sees every light on the ring.'),('SHADOW TECH','Fires from the unlit side.')]},
 'desert': {'grunt': [('SAND GUARD','Squints into the glare and never misses.'),('CARAVAN WARDEN','Guards a convoy that no longer exists.'),('WELL SENTRY','Holds the last water for miles.'),('DUNE PATROL','Walks the ridge so you cannot.'),('SALT RIDER','Dry-eyed, dry-mouthed, dead on target.')],
            'rusher': [('DUNE CRAWLER','Surfaces under your feet. Stings first.'),('BRASS STINGER','Shell like a kettle, temper like one too.'),('SALT SCUTTLER','Eight legs, one thought: you.'),('GLASS TAIL','Born in a lightning strike. Behaves like it.'),('KHAN SCORPION','Rules the dunes and wants yours.')],
            'sniper': [('HEAT HAZE','A shimmer, then a shot.'),('MINARET EYE','Sees the whole desert from a broken tower.'),('SUNBLIND','Fires from the glare you cannot look at.'),('DRY RIFLE','Patient as a bleached bone.'),('SANDGLASS SHOT','One grain. One round.')]},
 'bunker': {'grunt': [('SILO WARDEN','Locks doors behind you and counts the seconds.'),('BULKHEAD SENTRY','Never leaves his post, never misses twice.'),('ARCHIVE MARSHAL','Guards what the Syndicate would rather forget.'),('SHAFT TROOPER','Fights where the ceiling is low and the air is thin.'),('ESCROW GUARD','Paid by the hour. Shoots by the minute.')],
            'rusher': [('DOOR-KICKER','Arrives before the door finishes opening.'),('PRESSURE RAM','Hits like a closing blast door.'),('CELL WARDEN','Hates tight rooms, and makes them tighter.'),('HAMMER HAND','Swings first. Asks nobody.'),('VAULT BRUTE','Muscle the Syndicate keeps inside the walls.')],
            'sniper': [('CAMERA EYE','The lens blinks. The shot does not.'),('CEILING ASSET','Waits in the rafters for a clean line.'),('LONG CORRIDOR','Owns every straight line in the building.'),('SILENT AUDITOR','Counts you, then collects.'),('SLIT GUNNER','Fires from the dark between two doors.')]},
 'ruins': {'grunt': [('DUST LEGIONARY','Wears the empire’s rust like a medal.'),('CINDER SCOUT','Burns bridges, then covers them.'),('SAND CENTURION','Marches in a straight line toward you.'),('KILN SOLDIER','Forged in a furnace nobody remembers.'),('RELIC GUARD','Protects ruins that stopped mattering.')],
           'rusher': [('DUNE RAIDER','Out of the glare, already swinging.'),('RUBBLE BRUTE','Comes through walls the old way.'),('PYRE RUNNER','Screams, burns, charges.'),('SCAVENGER KING','Hits first. Loots second.'),('BONE CRUSHER','Slow to anger? Never.')],
           'sniper': [('EMBER SPOTTER','Waits in the heat shimmer.'),('DUSTWATCH','Sees through the haze. You barely do.'),('ARCH SHOOTER','Perches where the roof used to be.'),('SUNSET RIFLE','Fires with the last light behind him.'),('CRACKED EYE','One good eye. One good shot.')]},
 'city': {'grunt': [('NEON PATROL','Reflects the signs, not the law.'),('TOLL COLLECTOR','Collects time. Takes it by force.'),('HALOGEN GUARD','Always under a streetlight, never alone.'),('LOBBY SECURITY','Smiles at visitors. Not today.'),('MIDNIGHT BEAT','Walks the ward until someone runs.')],
          'rusher': [('ALLEY SMASH','Out of the crowd, straight at you.'),('GRID BREAKER','Treats red lights as a suggestion.'),('CROWD CUTTER','Moves through people like water.'),('DOCK HAMMER','Built on a loading bay and bad debts.'),('CHROME FIST','Cybernetic and not very subtle.')],
          'sniper': [('SIGNAL SHOT','Waits on the antenna, aims on the beep.'),('TOWER GHOST','Seen from the street only afterwards.'),('BILLBOARD EYE','Hidden in the advert you ignored.'),('RAIN SNIPER','Water on the lens, patience in the hands.'),('LONG BLOCK','Fires down the avenue, never twice.')]},
 'frozen': {'grunt': [('PARKA GUARD','Zipped to the chin, finger on the trigger.'),('SNOWDRIFT TROOPER','Fights from behind the weather.'),('BREAKROOM HAND','Off shift, never off duty.'),('FROST SENTRY','Counts breaths in the cold.'),('DEEP-FREEZE CREW','Thawed out. Not happy.')],
            'rusher': [('TUNDRA MAW','Too many teeth. Too much appetite.'),('GLACIER BEAST','Wakes when the ice cracks.'),('FROSTBITE','Fast, furious, and always hungry.'),('PALE HOWLER','It was a bear. It still is, somehow.'),('STATION GRIZZLY','Escaped the lab. Brought the lab with it.')],
            'sniper': [('WHITE COAT','Invisible until the muzzle flash.'),('SNOW LINE','Lies still in the drift until you pass.'),('ICE PICK','One round. One answer.'),('PERMAFROST EYE','Patient since the last thaw.'),('FLURRY SHOT','Fires through the storm, never blinks.')]},
 'forest': {'grunt': [('PINE WARDEN','Keeps the treeline, knows every trunk.'),('MOSS SENTRY','Quiet as the forest, twice as patient.'),('LANTERN GUARD','Lit from within, aimed from afar.'),('BRAMBLE SCOUT','Fights among the thorns.'),('HOLLOW TROOPER','Hollowed out, not hollow in aim.')],
            'rusher': [('THORN BRAWLER','Hunts in a straight line, through brambles.'),('WOLF RUNNER','Howls first. Strikes second.'),('BARK BRUTE','Hits like a falling bough.'),('FEN CHARGER','Comes out of the mist, swinging.'),('ROOTBREAKER','Tears up the earth to reach you.')],
            'sniper': [('OWL EYE','Silent, patient, the last thing you hear.'),('CANOPY MARKSMAN','Aim from above, patience from below.'),('MIST SHOOTER','A shape in the fog, then the flash.'),('FOXFIRE RIFLE','Misdirects you with lights.'),('GLEN WATCHER','Sees you from three trees away.')]},
}
# legacy (first occurrence of each look) comes from LEGACY in universe-data.js, so pool entry 0 is read from there at runtime.
LEG = {'orbital': [('STATION GUARD','Zero-g trained and fully armed.'),('DRIFTER','It floats. It stings. It does not stop.'),('AIRLOCK EYE','Fires from the dark beside the airlock.')],
       'desert': [('DUNE NOMAD','Veiled gunman who knows where the shade is.'),('SAND STALKER','Eight legs, one stinger, no patience.'),('MIRAGE EYE','A shimmer on the ridge. Then a crack.')],
       'bunker': [('VAULT GUARD','Hired muscle. Holds the corridor and trades shots.'),('BREACHER','Built to hit hard at arm’s length.'),('WATCHER','Sees you long before you see it.')],
       'ruins': [('ASH TROOPER','Scavenger soldier in salvaged plate.'),('CINDER HOUND','Screams, sprints, swings.'),('DUSK MARKSMAN','Sets up where the light dies.')],
       'city': [('SYNDICATE ENFORCER','Corporate security with a sidearm.'),('STREET BRUISER','Closes the gap through the crowd.'),('ROOFTOP EYE','High ground, long patience.')],
       'frozen': [('OUTPOST HAND','Frozen crew with a sidearm and nothing to lose.'),('WHITE TERROR','It was a bear. The station did something to it.'),('RIDGE WATCHER','A white coat on a white ridge. Then a flash.')],
       'forest': [('OUTPOST RANGER','Patrols the treeline, keeps distance.'),('FERAL RAIDER','Hunts in a straight, fast line.'),('MOON SPOTTER','A glint in the pines, then a flash.')]}
combos = {l: {r: [(m, ex) for m in ('default', KITS[l][ROLES.index(r)]) for ex in ([[]] + [[e] for e in EXTRA])] for r in ROLES if KITS[l][ROLES.index(r)]} for l in LOOKS}
combos['frozen']['rusher'] = [('bear', ex) for ex in ([[]] + [[e] for e in BEAR_EXTRAS])]
combos['orbital']['rusher'] = [('jellyfish', ex) for ex in ([[]] + [[e] for e in JELLYFISH_EXTRAS])]
combos['desert']['rusher'] = [('scorpion', ex) for ex in ([[]] + [[e] for e in SCORPION_EXTRAS])]
# deal: days 1-4 are the four original worlds; later days run in 7-day cycles of all seven looks
rng = random.Random(15)
PERMS = list(itertools.permutations(LOOKS)); rng.shuffle(PERMS)
DEAL = [(l, 0) for l in LOOKS[:4]]; prev = 'forest'; k = 0
while len(DEAL) < 90:
    p = next(q for q in PERMS if q[0] != prev)
    PERMS.remove(p); PERMS.append(p)
    DEAL += [(l, k) for l in p]; prev = p[-1]; k += 1
DEAL = DEAL[:90]
def q(s): return json.dumps(s, ensure_ascii=False)
recs, occ = [], {l: 0 for l in LOOKS}
for i in range(90):
    look, k = DEAL[i]; o = occ[look]; occ[look] += 1
    variant = 'base' if i < 4 else VAR[look][(k + 1) % 3]
    planet = PLANETS[look][o % 6]
    hostiles = {}
    for ri, r in enumerate(ROLES):
        if o == 0: name, tag = LEG[look][ri]
        else: name, tag = POOL[look][r][(o - 1 + ri) % 5]
        ci = 0 if o == 0 else (1 + o % 4 if (look in ('frozen','desert','orbital') and r == 'rusher') else 1 + (o * 4 + ri * 3) % 15)
        m, ex = combos[look][r][ci]
        hostiles[r] = dict(name=name, tagline=tag, model=m, extras=ex)
    music = {'key': [0, 2, -2, 3, -1][o % 5]}
    if variant in FAST: music['bpm'] = BPM[look] + 8
    elif variant in CALM: music['bpm'] = BPM[look] - 6
    recs.append(dict(world=WORLDS[look][o], look=look, variant=variant, planet=dict(base=planet[0], atmo=planet[1], cloud=planet[2], ring=planet[3]),
                     hostiles=hostiles, twist=TW[(i * 5) % 6], weapon=WP[(i + i // 4) % 4], music=music))
out = 'export const UNIVERSES = [\n' + ''.join('  ' + json.dumps(r, ensure_ascii=False) + ',\n' for r in recs) + '];\n'
p = 'src/universe-data.js'; s = open(p).read()
s = re.sub(r"const H = .*?\n\}\);\n", lambda m: '', s, count=1, flags=re.S) if 'const H =' in s else s
s = re.sub(r"export const UNIVERSES = \[.*?\n\];\n", lambda m: out, s, count=1, flags=re.S) if 'export const UNIVERSES = [' in s else s
open(p, 'w').write(s)
print('ok', len(recs))
