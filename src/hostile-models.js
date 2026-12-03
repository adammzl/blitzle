// Hostile model data (pure: no DOM, no three.js). A kit is a plain object of cosmetic options consumed by buildHuman:
//   { vest?: number, gear?: number, head?: id, shoulders?: id, back?: id, front?: id }
// `default` is always {} = today's exact gear. Extras are small named accessories; the day's variant chooses them.
// Models are cosmetic only: stats stay per role (enemy-types.js) and size/hit rules are enforced by checkModel + tests.
export const MODEL_LIMITS = { height: [1.0, 2.6], width: 1.6, headMin: 0.41 };
export const EXTRA_IDS = ['goggles', 'scarf', 'badge', 'antenna', 'patch', 'shades', 'pouches'];

export const HUMAN_KITS = {
  bunker: {
    grunt:  { default: {}, vault:    { vest: 0x3a3a40, gear: 0x2a2d2a, head: 'gasmask', shoulders: 'epaulets', back: 'tank' } },
    rusher: { default: {}, breacher: { vest: 0x3a1a1a, head: 'brow', shoulders: 'pauldrons', front: 'bandolier' } },
    sniper: { default: {}, watcher:  { vest: 0x10222e, head: 'monocle', back: 'bedroll', front: 'apron' } },
  },
  ruins: {
    grunt:  { default: {}, ash:    { vest: 0x4a3a2a, gear: 0x2a2018, head: 'bandana', shoulders: 'pauldrons', back: 'bedroll' } },
    rusher: { default: {}, cinder: { vest: 0x5a1c10, head: 'horns', shoulders: 'furcollar', front: 'bandolier' } },
    sniper: { default: {}, dusk:   { head: 'widehat', back: 'cape', front: 'apron' } },
  },
  city: {
    grunt:  { default: {}, enforcer: { vest: 0x202838, head: 'cap', shoulders: 'epaulets', front: 'tabard' } },
    rusher: { default: {}, bruiser:  { vest: 0x30202a, head: 'headset', shoulders: 'furcollar', front: 'bandolier' } },
    sniper: { default: {}, eye:      { vest: 0x0e1c2c, head: 'monocle', shoulders: 'epaulets', back: 'tank' } },
  },
  frozen: { // the rusher here is the bear (a creature), so it has no human kits
    grunt:  { default: {}, crew:      { vest: 0x5a6e82, gear: 0x2a3038, head: 'headset', shoulders: 'furcollar', back: 'tank' } },
    rusher: { default: {} },
    sniper: { default: {}, whitecoat: { vest: 0xc8d4de, gear: 0x303840, head: 'bandana', shoulders: 'furcollar', back: 'cape', front: 'apron' } },
  },
  desert: { // the rusher here is the sand scorpion (a creature), so it has no human kits
    grunt:  { default: {}, nomad:     { vest: 0xb89a68, gear: 0x4a3a28, head: 'bandana', shoulders: 'epaulets', back: 'bedroll' } },
    rusher: { default: {} },
    sniper: { default: {}, dunewatch: { vest: 0xd8c49a, gear: 0x4a3a28, head: 'widehat', shoulders: 'furcollar', back: 'cape', front: 'bandolier' } },
  },
  orbital: { // the rusher here is the jellyfish drifter (a creature), so it has no human kits
    grunt:  { default: {}, crew:    { vest: 0x3a4a6a, gear: 0x20283a, head: 'gasmask', shoulders: 'pauldrons', back: 'tank' } },
    rusher: { default: {} },
    sniper: { default: {}, airlock: { vest: 0x1c2438, gear: 0x10141f, head: 'monocle', shoulders: 'epaulets', back: 'cape', front: 'tabard' } },
  },
  forest: {
    grunt:  { default: {}, ranger: { vest: 0x2a3a22, gear: 0x2a2418, head: 'widehat', shoulders: 'furcollar', back: 'bedroll' } },
    rusher: { default: {}, feral:  { vest: 0x3a2a14, head: 'horns', shoulders: 'pauldrons', front: 'tabard' } },
    sniper: { default: {}, moon:   { vest: 0x14283a, head: 'bandana', shoulders: 'furcollar', back: 'cape' } },
  },
};

// kit by id; unknown look / role / id falls back to the plain default (never throws)
export function getKit(look, role, modelId) {
  const kits = HUMAN_KITS[look]?.[role] ?? HUMAN_KITS.bunker[role];
  if (!kits) return {};
  return kits[modelId] ?? kits.default;
}

// Fair-play check for a measured model. m = { height, width, headSize (largest edge of the head/weak-point box), hasHead, hasBody }.
export function checkModel(m, role) { // eslint-disable-line no-unused-vars
  const bad = [];
  if (m.height < MODEL_LIMITS.height[0] || m.height > MODEL_LIMITS.height[1]) bad.push(`height ${m.height.toFixed(2)} outside ${MODEL_LIMITS.height.join('-')}`);
  if (m.width > MODEL_LIMITS.width) bad.push(`width ${m.width.toFixed(2)} over ${MODEL_LIMITS.width}`);
  if (m.headSize < MODEL_LIMITS.headMin) bad.push(`head zone ${m.headSize.toFixed(2)} under ${MODEL_LIMITS.headMin}`);
  if (!m.hasHead) bad.push('no head hit mesh');
  if (!m.hasBody) bad.push('no body hit mesh');
  return bad;
}

// Creature bodies (pure data). Width = lateral (x) footprint; length (z) is allowed to be longer for quadrupeds.
export const CREATURES = {
  bear: { role: 'rusher', sizeClass: 'large', maxHeight: 2.6, maxWidth: 1.6, maxLength: 2.4, headMin: 0.5 },
  scorpion: { role: 'rusher', sizeClass: 'large', maxHeight: 2.6, maxWidth: 1.6, maxLength: 2.4, headMin: 0.5 },
  jellyfish: { role: 'rusher', sizeClass: 'large', maxHeight: 2.6, maxWidth: 1.6, maxLength: 2.4, headMin: 0.5 },
};

// human kit or creature for a look+role+model id; unknown input falls back to the human default kit (never throws)
export function getModel(look, role, modelId) {
  const c = modelId && Object.hasOwn(CREATURES, modelId) ? CREATURES[modelId] : null;
  if (c && c.role === role) return { kind: 'creature', id: modelId };
  return { kind: 'human', kit: getKit(look, role, modelId) };
}

export function checkCreature(m, id) {
  const c = CREATURES[id], bad = [];
  if (!c) return [`unknown creature ${id}`];
  if (m.height < MODEL_LIMITS.height[0] || m.height > c.maxHeight) bad.push(`height ${m.height.toFixed(2)} outside ${MODEL_LIMITS.height[0]}-${c.maxHeight}`);
  if (m.width > c.maxWidth) bad.push(`width ${m.width.toFixed(2)} over ${c.maxWidth}`);
  if (m.headSize < c.headMin) bad.push(`head zone ${m.headSize.toFixed(2)} under ${c.headMin}`);
  if (!m.hasHead) bad.push('no head hit mesh');
  if (!m.hasBody) bad.push('no body hit mesh');
  return bad;
}
