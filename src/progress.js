// Tiny safe localStorage wrapper: blocked storage (private mode, sandboxed iframes) never throws.
const K = (key) => 'dfps:briefed:' + key;
export function hasBriefed(key) { try { return localStorage.getItem(K(key)) === '1'; } catch { return false; } }
export function markBriefed(key) { try { localStorage.setItem(K(key), '1'); } catch { /* ignore */ } }
