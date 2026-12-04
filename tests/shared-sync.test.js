import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SHARED } from '../tools/sync-shared.mjs';

describe('edge function shared copies', () => {
  it('every shared module is copied verbatim into supabase/functions/_shared (run: node tools/sync-shared.mjs)', () => {
    for (const f of SHARED) {
      expect(existsSync(`supabase/functions/_shared/${f}`), f).toBe(true);
      expect(readFileSync(`supabase/functions/_shared/${f}`, 'utf8'), f).toBe(readFileSync(`src/${f}`, 'utf8'));
    }
  });
  it('the entries import only from _shared and contain no secrets or hardcoded URLs', () => {
    for (const fn of ['start-run', 'submit-run']) {
      const src = readFileSync(`supabase/functions/${fn}/index.ts`, 'utf8');
      expect(src).not.toMatch(/https?:\/\/[a-z0-9-]+\.supabase\.co/i); expect(src).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);
      expect(src).toMatch(/\.\.\/_shared\//);
    }
  });
});
