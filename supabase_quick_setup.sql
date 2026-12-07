-- supabase_quick_setup.sql
-- =========================
-- Run this once in the Supabase SQL editor (your project > SQL Editor > New query).
-- It creates the table used by the QUICK RESPONSE version (quick.html).
-- The existing "sessions" table (full simulator) is not changed.

create table if not exists quick_sessions (
  id              bigint generated always as identity primary key,
  session_number  text not null unique,   -- auto-generated, for example SRT-261207-K7M2Q
  level           text not null,          -- BSBXCS302 or ICTCYS406
  seed            bigint not null,        -- rebuilds the same incident and answer key
  scenario_id     text,                   -- P1, P2, P3, M1, M2, M3, D1, D2, D3
  client          text,
  ticket_number   text,
  ticket          jsonb,                  -- the ticket the student saw
  student_name    text,                   -- from the Author field of the report
  answers         jsonb,                  -- playbook, actions, escalation, reports
  report          jsonb,                  -- the Situation Report fields
  result          jsonb,                  -- score for each criterion (2.1, 2.2, 2.3, 3.1)
  score           integer,
  max_score       integer,
  started_at      timestamptz default now(),
  completed_at    timestamptz             -- empty until the student submits
);

-- Only the service role (used by the Netlify function) can use the table.
alter table quick_sessions enable row level security;

create policy "Service role full access"
  on quick_sessions for all
  to service_role
  using (true)
  with check (true);

create index if not exists quick_sessions_level_idx on quick_sessions (level);
create index if not exists quick_sessions_started_idx on quick_sessions (started_at desc);
