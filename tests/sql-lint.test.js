import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/0001_init.sql', 'utf8'), low = sql.toLowerCase();
describe('0001_init.sql', () => {
  it('creates the three tables and the leaderboard view', () => {
    for (const t of ['profiles', 'runs', 'ghosts']) expect(low).toMatch(new RegExp(`create table public\\.${t}\\b`));
    expect(low).toMatch(/create (or replace )?view public\.leaderboard_v/);
  });
  it('enables row level security on every table', () => {
    for (const t of ['profiles', 'runs', 'ghosts']) expect(low).toMatch(new RegExp(`alter table public\\.${t} enable row level security`));
  });
  it('clients can never write runs or ghosts, and the view hides user ids', () => {
    expect(low).toMatch(/revoke all on public\.runs, public\.ghosts from anon, authenticated/);
    expect(low).not.toMatch(/grant[^;]*(insert|update|delete)[^;]*on public\.(runs|ghosts)/);
    const start = low.indexOf('create view public.leaderboard_v'), view = low.slice(start, low.indexOf(' from ', start)); // the selected columns only
    expect(view).not.toMatch(/user_id/);
  });
  it('has one best run per user per day, a handle check and no secrets', () => {
    expect(low).toMatch(/unique \(user_id, day\)/); expect(low).toMatch(/started_at bigint not null/);
    expect(low).toMatch(/handle ~ '\^\[a-za-z0-9 _-\]\{3,16\}\$'/);
    expect(sql).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/); expect(low).not.toMatch(/service_role_key|password\s*=/);
  });
});
