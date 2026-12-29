-- Comet Supabase schema
-- Run this in the Supabase SQL Editor to set up the database.

-- ── Shared tables (ingest writes; invited users read) ──
create table if not exists hackathons (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text not null,
  title text not null,
  url text,
  starts_at timestamptz,
  deadline timestamptz,
  participants integer default 0,
  submissions integer,
  tags jsonb default '[]',
  eligibility_text text,
  min_age integer,
  student_only boolean default false,
  beginner_friendly boolean default true,
  ai_rules text,
  last_verified_at timestamptz,
  raw_rules_text text,
  unique (source, external_id)
);

create table if not exists hackathon_snapshots (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid references hackathons(id) on delete cascade,
  taken_at timestamptz default now(),
  participants integer,
  submissions integer
);

create table if not exists tracks (
  id uuid primary key default gen_random_uuid(),
  hackathon_id uuid references hackathons(id) on delete cascade,
  name text not null,
  sponsor text,
  prize_amount numeric,
  prize_asset text check (prize_asset in ('usd','usdc','stablecoin_other','token','credits','mixed')),
  prize_usd_value numeric,
  prize_value_as_of timestamptz,
  n_prizes integer default 1,
  entry_share numeric default 1,
  est_hours integer check (est_hours > 0) default 20,
  rubric_text text,
  url text
);

-- ── Private tables (user_id on every row; RLS own rows only) ──
create table if not exists profiles (
  user_id uuid references auth.users(id) on delete cascade primary key,
  display_name text,
  stack_tags text[] default '{}',
  hours_per_week integer,
  country text,
  age_band text check (age_band in ('13-15','16-17','18+')),
  is_student boolean default false,
  hourly_value_usd numeric
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text,
  claude_md text,
  content_hash text,
  stack_tags text[] default '{}',
  updated_at timestamptz default now()
);

create table if not exists fit_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  track_id uuid references tracks(id) on delete cascade,
  project_hash text,
  rubric_hash text,
  score integer check (score >= 0 and score <= 5),
  reason text,
  created_at timestamptz default now()
);

create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  track_id uuid references tracks(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  status text check (status in ('saved','building','submitted','won','lost')) default 'saved',
  hours_spent numeric,
  reuse_pct numeric,
  prize_won_usd numeric,
  notes text,
  updated_at timestamptz default now(),
  unique (user_id, track_id)
);

create table if not exists application_steps (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references applications(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  step_key text,
  done_at timestamptz default now()
);

create table if not exists mutations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  track_id uuid references tracks(id) on delete cascade,
  original_md text,
  mutated_md text,
  rubric_map jsonb,
  created_at timestamptz default now()
);

create table if not exists blob_state (
  user_id uuid references auth.users(id) on delete cascade primary key,
  xp integer default 0,
  level integer default 1,
  cosmetics jsonb default '{}'
);

-- ── Server-only tables ──
create table if not exists analysis_receipts (
  tx_hash text primary key,
  status text not null default 'pending' check (status in ('pending', 'done')),
  created_at timestamptz default now()
);

alter table analysis_receipts enable row level security;

grant select, insert, update, delete on public.analysis_receipts to service_role;

-- Server-only: no anon policies. Access via service_role (bypasses RLS).

-- ── Server-only tables ──
create table if not exists user_access (
  user_id uuid references auth.users(id) on delete cascade primary key,
  invited boolean default false,
  plan text default 'free',
  limits jsonb default '{}'
);

create table if not exists usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  day date default current_date,
  kind text,
  count integer default 0,
  cost_usd numeric default 0,
  unique (user_id, day, kind)
);

create table if not exists invites (
  code text primary key,
  created_by uuid references auth.users(id),
  used_by uuid references auth.users(id),
  used_at timestamptz
);

-- ── RLS ────────────────────────────────────────────────────────────
alter table hackathons enable row level security;
alter table hackathon_snapshots enable row level security;
alter table tracks enable row level security;
alter table profiles enable row level security;
alter table projects enable row level security;
alter table fit_scores enable row level security;
alter table applications enable row level security;
alter table application_steps enable row level security;
alter table mutations enable row level security;
alter table blob_state enable row level security;
alter table user_access enable row level security;
alter table usage enable row level security;
alter table invites enable row level security;

-- Shared: public read for hackathons/tracks/snapshots
create policy "hackathons public read" on hackathons for select using (true);
create policy "tracks public read" on tracks for select using (true);
create policy "snapshots public read" on hackathon_snapshots for select using (true);

-- Private: users own rows only
create policy "profiles own" on profiles for all using (auth.uid() = user_id);
create policy "projects own" on projects for all using (auth.uid() = user_id);
create policy "fit_scores own" on fit_scores for all using (auth.uid() = user_id);
create policy "applications own" on applications for all using (auth.uid() = user_id);
create policy "application_steps own" on application_steps for all using (auth.uid() = user_id);
create policy "mutations own" on mutations for all using (auth.uid() = user_id);
create policy "blob_state own" on blob_state for all using (auth.uid() = user_id);

-- Server-only: users may select own row, never write
create policy "user_access select own" on user_access for select using (auth.uid() = user_id);
create policy "usage select own" on usage for select using (auth.uid() = user_id);
create policy "invites select own" on invites for select using (auth.uid() = created_by or auth.uid() = used_by);

-- Ingest: service role writes shared tables (bypasses RLS via service key)

-- ── Indexes ─────────────────────────────────────────────────────────
create index if not exists idx_hackathons_deadline on hackathons(deadline);
create index if not exists idx_hackathons_source_external on hackathons(source, external_id);
create index if not exists idx_tracks_hackathon on tracks(hackathon_id);
create index if not exists idx_projects_user on projects(user_id);
create index if not exists idx_fit_scores_user_track on fit_scores(user_id, track_id);
create index if not exists idx_applications_user_track on applications(user_id, track_id);
create index if not exists idx_usage_user_day on usage(user_id, day);
