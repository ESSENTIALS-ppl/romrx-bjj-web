-- 20261214170000_bjj_technique_library.sql
-- DRAFT. NOT APPLIED. Apply only through MCP apply_migration after Jim's yes. Never db push.
-- +BJJ Technique Library: tags, personal notes, per-technique diary, YouTube links, Systems, 7 escape seed rows.
--
-- Durability guarantees for personal rows (notes, diary, videos, private tags, own systems):
--   * No TTL column, no cleanup function, no cron job touches these tables.
--   * technique_id references public.techniques ON DELETE SET NULL, never CASCADE. Each row keeps a
--     technique_code (and the diary keeps technique_name) snapshot, so a removed seed row never removes entries.
--   * No foreign key from any assessment, retest, reset, drill, game plan or competency table.
--   * user_id references auth.users ON DELETE CASCADE: rows go only when the account itself is erased
--     (P1-25 erase flow deletes auth.users) or when the owner deletes a row under RLS.
--   * A diary edit cannot change user_id, technique_code, technique_name, entry_date or created_at (trigger).

begin;

-- ---------------------------------------------------------------- helpers
create or replace function public.bjj_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.bjj_diary_keep_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- technique_id may change only through ON DELETE SET NULL; the snapshot and date never change.
  new.user_id        := old.user_id;
  new.technique_code := old.technique_code;
  new.technique_name := old.technique_name;
  new.entry_date     := old.entry_date;
  new.created_at     := old.created_at;
  new.updated_at     := now();
  return new;
end $$;

revoke all on function public.bjj_touch_updated_at() from public, anon, authenticated;
revoke all on function public.bjj_diary_keep_identity() from public, anon, authenticated;

-- ---------------------------------------------------------------- tags
create table public.bjj_tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,      -- null = seeded system tag
  slug       text not null check (slug ~ '^[a-z0-9-]{1,60}$'),
  label      text not null check (char_length(btrim(label)) between 1 and 40),
  kind       text not null check (kind in ('position', 'type', 'game', 'custom')),
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  constraint bjj_tags_user_kind check ((user_id is null and kind <> 'custom') or (user_id is not null and kind = 'custom'))
);
create unique index bjj_tags_system_slug_key on public.bjj_tags (slug) where user_id is null;
create unique index bjj_tags_user_slug_key on public.bjj_tags (user_id, slug) where user_id is not null;

alter table public.bjj_tags enable row level security;
alter table public.bjj_tags force row level security;
revoke all on public.bjj_tags from anon;
grant select on public.bjj_tags to anon;
grant select, insert, update, delete on public.bjj_tags to authenticated;
-- seeded rows (user_id is null) are readable by everyone; personal rows only by their owner
create policy bjj_tags_select on public.bjj_tags for select to anon, authenticated using (user_id is null or user_id = (select auth.uid()));
create policy bjj_tags_insert_own on public.bjj_tags for insert to authenticated with check (user_id = (select auth.uid()));
create policy bjj_tags_update_own on public.bjj_tags for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bjj_tags_delete_own on public.bjj_tags for delete to authenticated using (user_id = (select auth.uid()));

create table public.bjj_technique_tags (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete cascade,  -- null = seeded link
  technique_id   uuid references public.techniques(id) on delete set null,
  technique_code text not null check (technique_code ~ '^[A-Z]{2}[0-9]{1,3}$'),
  tag_id         uuid not null references public.bjj_tags(id) on delete cascade,
  created_at     timestamptz not null default now(),
  constraint bjj_technique_tags_unique unique nulls not distinct (user_id, technique_code, tag_id)
);
create index bjj_technique_tags_code_idx on public.bjj_technique_tags (technique_code);
create index bjj_technique_tags_user_idx on public.bjj_technique_tags (user_id) where user_id is not null;
create index bjj_technique_tags_tag_idx on public.bjj_technique_tags (tag_id);
create index bjj_technique_tags_technique_idx on public.bjj_technique_tags (technique_id);

alter table public.bjj_technique_tags enable row level security;
alter table public.bjj_technique_tags force row level security;
revoke all on public.bjj_technique_tags from anon;
grant select on public.bjj_technique_tags to anon;
grant select, insert, update, delete on public.bjj_technique_tags to authenticated;
-- seeded rows (user_id is null) are readable by everyone; personal rows only by their owner
create policy bjj_technique_tags_select on public.bjj_technique_tags for select to anon, authenticated using (user_id is null or user_id = (select auth.uid()));
create policy bjj_technique_tags_insert_own on public.bjj_technique_tags for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_tags g where g.id = tag_id and g.user_id = (select auth.uid())));
create policy bjj_technique_tags_update_own on public.bjj_technique_tags for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_tags g where g.id = tag_id and g.user_id = (select auth.uid())));
create policy bjj_technique_tags_delete_own on public.bjj_technique_tags for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- personal notes (one per technique)
create table public.bjj_technique_notes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  technique_id   uuid references public.techniques(id) on delete set null,
  technique_code text not null check (technique_code ~ '^[A-Z]{2}[0-9]{1,3}$'),
  body           text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint bjj_technique_notes_one_per_technique unique (user_id, technique_code)
);
create index bjj_technique_notes_technique_idx on public.bjj_technique_notes (technique_id);
create trigger bjj_technique_notes_touch before update on public.bjj_technique_notes
  for each row execute function public.bjj_touch_updated_at();

alter table public.bjj_technique_notes enable row level security;
alter table public.bjj_technique_notes force row level security;
revoke all on public.bjj_technique_notes from anon;
grant select, insert, update, delete on public.bjj_technique_notes to authenticated;
create policy bjj_technique_notes_select_own on public.bjj_technique_notes for select to authenticated using (user_id = (select auth.uid()));
create policy bjj_technique_notes_insert_own on public.bjj_technique_notes for insert to authenticated with check (user_id = (select auth.uid()));
create policy bjj_technique_notes_update_own on public.bjj_technique_notes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bjj_technique_notes_delete_own on public.bjj_technique_notes for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- per-technique diary (unlimited dated entries)
create table public.bjj_technique_diary_entries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  technique_id   uuid references public.techniques(id) on delete set null,
  technique_code text not null check (technique_code ~ '^[A-Z]{2}[0-9]{1,3}$'),
  technique_name text not null check (char_length(technique_name) between 1 and 200),
  entry_date     date not null default current_date,
  body           text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index bjj_diary_user_technique_date_idx on public.bjj_technique_diary_entries (user_id, technique_code, entry_date desc, created_at desc);
create index bjj_diary_technique_idx on public.bjj_technique_diary_entries (technique_id);
create trigger bjj_diary_keep_identity before update on public.bjj_technique_diary_entries
  for each row execute function public.bjj_diary_keep_identity();

alter table public.bjj_technique_diary_entries enable row level security;
alter table public.bjj_technique_diary_entries force row level security;
revoke all on public.bjj_technique_diary_entries from anon;
grant select, insert, update, delete on public.bjj_technique_diary_entries to authenticated;
create policy bjj_technique_diary_entries_select_own on public.bjj_technique_diary_entries for select to authenticated using (user_id = (select auth.uid()));
create policy bjj_technique_diary_entries_insert_own on public.bjj_technique_diary_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy bjj_technique_diary_entries_update_own on public.bjj_technique_diary_entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bjj_technique_diary_entries_delete_own on public.bjj_technique_diary_entries for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- user YouTube links (URL text only; no storage, no uploads)
create table public.bjj_technique_videos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  technique_id   uuid references public.techniques(id) on delete set null,
  technique_code text not null check (technique_code ~ '^[A-Z]{2}[0-9]{1,3}$'),
  url            text not null,
  video_id       text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  kind           text not null check (kind in ('watch', 'short')),
  title          text check (title is null or char_length(title) <= 120),
  created_at     timestamptz not null default now(),
  constraint bjj_technique_videos_host check (
       url ~ '^https://(www\.|m\.)?youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
    or url ~ '^https://(www\.|m\.)?youtube\.com/shorts/[A-Za-z0-9_-]{11}$'
    or url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}$'),
  constraint bjj_technique_videos_id_matches check (right(url, 11) = video_id),
  constraint bjj_technique_videos_unique unique (user_id, technique_code, video_id)
);
create index bjj_technique_videos_technique_idx on public.bjj_technique_videos (technique_id);

alter table public.bjj_technique_videos enable row level security;
alter table public.bjj_technique_videos force row level security;
revoke all on public.bjj_technique_videos from anon;
grant select, insert, update, delete on public.bjj_technique_videos to authenticated;
create policy bjj_technique_videos_select_own on public.bjj_technique_videos for select to authenticated using (user_id = (select auth.uid()));
create policy bjj_technique_videos_insert_own on public.bjj_technique_videos for insert to authenticated with check (user_id = (select auth.uid()));
create policy bjj_technique_videos_update_own on public.bjj_technique_videos for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bjj_technique_videos_delete_own on public.bjj_technique_videos for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- Systems (starter = user_id null, read-only; own = owner-only)
create table public.bjj_systems (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete cascade,
  starter_key    text unique check (starter_key is null or starter_key ~ '^[a-z0-9-]{1,40}$'),
  name           text not null check (char_length(btrim(name)) between 1 and 80),
  description    text check (description is null or char_length(description) <= 500),
  start_position text check (start_position is null or char_length(start_position) <= 40),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint bjj_systems_starter_shape check ((user_id is null) = (starter_key is not null))
);
create index bjj_systems_user_idx on public.bjj_systems (user_id) where user_id is not null;
create trigger bjj_systems_touch before update on public.bjj_systems
  for each row execute function public.bjj_touch_updated_at();

alter table public.bjj_systems enable row level security;
alter table public.bjj_systems force row level security;
revoke all on public.bjj_systems from anon;
grant select on public.bjj_systems to anon;
grant select, insert, update, delete on public.bjj_systems to authenticated;
-- seeded rows (user_id is null) are readable by everyone; personal rows only by their owner
create policy bjj_systems_select on public.bjj_systems for select to anon, authenticated using (user_id is null or user_id = (select auth.uid()));
create policy bjj_systems_insert_own on public.bjj_systems for insert to authenticated with check (user_id = (select auth.uid()));
create policy bjj_systems_update_own on public.bjj_systems for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy bjj_systems_delete_own on public.bjj_systems for delete to authenticated using (user_id = (select auth.uid()));

create table public.bjj_system_nodes (
  id             uuid primary key default gen_random_uuid(),
  system_id      uuid not null references public.bjj_systems(id) on delete cascade,
  user_id        uuid references auth.users(id) on delete cascade,
  technique_id   uuid references public.techniques(id) on delete set null,
  technique_code text check (technique_code is null or technique_code ~ '^[A-Z]{2}[0-9]{1,3}$'),
  label          text not null check (char_length(btrim(label)) between 1 and 80),
  sort           integer not null default 0,
  constraint bjj_system_nodes_id_system_key unique (id, system_id)
);
create index bjj_system_nodes_system_idx on public.bjj_system_nodes (system_id, sort);
create index bjj_system_nodes_technique_idx on public.bjj_system_nodes (technique_id);
create index bjj_system_nodes_user_idx on public.bjj_system_nodes (user_id) where user_id is not null;

alter table public.bjj_system_nodes enable row level security;
alter table public.bjj_system_nodes force row level security;
revoke all on public.bjj_system_nodes from anon;
grant select on public.bjj_system_nodes to anon;
grant select, insert, update, delete on public.bjj_system_nodes to authenticated;
-- seeded rows (user_id is null) are readable by everyone; personal rows only by their owner
create policy bjj_system_nodes_select on public.bjj_system_nodes for select to anon, authenticated using (user_id is null or user_id = (select auth.uid()));
create policy bjj_system_nodes_insert_own on public.bjj_system_nodes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_systems s where s.id = system_id and s.user_id = (select auth.uid())));
create policy bjj_system_nodes_update_own on public.bjj_system_nodes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_systems s where s.id = system_id and s.user_id = (select auth.uid())));
create policy bjj_system_nodes_delete_own on public.bjj_system_nodes for delete to authenticated using (user_id = (select auth.uid()));

create table public.bjj_system_edges (
  id           uuid primary key default gen_random_uuid(),
  system_id    uuid not null references public.bjj_systems(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete cascade,
  from_node_id uuid not null,
  to_node_id   uuid not null,
  label        text check (label is null or char_length(label) <= 200),
  sort         integer not null default 0,
  constraint bjj_system_edges_not_self check (from_node_id <> to_node_id),
  -- E2E BUG-1 fix: both ends must be nodes of the SAME System (enforced for every role, RLS or not)
  constraint bjj_system_edges_from_same_system foreign key (from_node_id, system_id) references public.bjj_system_nodes (id, system_id) on delete cascade,
  constraint bjj_system_edges_to_same_system foreign key (to_node_id, system_id) references public.bjj_system_nodes (id, system_id) on delete cascade
);
create index bjj_system_edges_system_idx on public.bjj_system_edges (system_id);
create index bjj_system_edges_from_idx on public.bjj_system_edges (from_node_id);
create index bjj_system_edges_to_idx on public.bjj_system_edges (to_node_id);
create index bjj_system_edges_user_idx on public.bjj_system_edges (user_id) where user_id is not null;

alter table public.bjj_system_edges enable row level security;
alter table public.bjj_system_edges force row level security;
revoke all on public.bjj_system_edges from anon;
grant select on public.bjj_system_edges to anon;
grant select, insert, update, delete on public.bjj_system_edges to authenticated;
-- seeded rows (user_id is null) are readable by everyone; personal rows only by their owner
create policy bjj_system_edges_select on public.bjj_system_edges for select to anon, authenticated using (user_id is null or user_id = (select auth.uid()));
create policy bjj_system_edges_insert_own on public.bjj_system_edges for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_systems s where s.id = system_id and s.user_id = (select auth.uid())) and exists (select 1 from public.bjj_system_nodes n where n.id = from_node_id and n.system_id = bjj_system_edges.system_id and n.user_id = (select auth.uid())) and exists (select 1 from public.bjj_system_nodes n where n.id = to_node_id and n.system_id = bjj_system_edges.system_id and n.user_id = (select auth.uid())));
create policy bjj_system_edges_update_own on public.bjj_system_edges for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.bjj_systems s where s.id = system_id and s.user_id = (select auth.uid())) and exists (select 1 from public.bjj_system_nodes n where n.id = from_node_id and n.system_id = bjj_system_edges.system_id and n.user_id = (select auth.uid())) and exists (select 1 from public.bjj_system_nodes n where n.id = to_node_id and n.system_id = bjj_system_edges.system_id and n.user_id = (select auth.uid())));
create policy bjj_system_edges_delete_own on public.bjj_system_edges for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- seed: 7 NEW escape techniques (Quinn v2 NEW-E1..NEW-E7 = WE1..WE7)
-- No ROM thresholds (all *_min null). See BACKEND-PROOF / receipt OPEN item on eligibility.
insert into public.techniques (code, name, belt, category, sport, ruleset, description) values
  ('WE1', 'Upa Escape (Bridge and Roll) from Mount', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'Trap one of their arms and the same-side foot, bridge your hips up and roll them over so you end on top.')),
  ('WE2', 'Elbow-Knee Escape (Shrimp) from Mount', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'Turn onto your side, push your hips away from them, and slide a knee back between you and them to get your guard back.')),
  ('WE3', 'Side Control Shrimp to Guard Recovery', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'Frame with your arms, turn to your side, and shrimp your hips away until your knees are back between you and them.')),
  ('WE4', 'Side Control Escape to Knees (Turtle)', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'Turn away, use your elbow to block their hip, and get to your hands and knees.')),
  ('WE5', 'Back Escape to the Mat Side (Shoulder Walk and Hip Escape)', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'Slide your shoulders down to the mat on one side, then work your hips out until you are facing them.')),
  ('WE6', 'Guard Recovery by Hip Escape (Shrimp) and Reguard', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'When your guard is being passed, turn to your side, shrimp away, and bring your knees or legs back between you and them.')),
  ('WE7', 'Technical Stand-Up', 'white', 'Escapes', 'bjj', 'both', jsonb_build_object('when', 'From sitting, post one hand behind you, lift your hips, step back with one foot, and stand up while facing them.'))
on conflict (code) do nothing;

-- ---------------------------------------------------------------- seed: system tags (Quinn v2 taxonomy)
insert into public.bjj_tags (slug, label, kind, sort) values
  ('position-standing', 'Standing', 'position', 0),
  ('position-closed-guard', 'Closed guard', 'position', 1),
  ('position-open-guard', 'Open guard', 'position', 2),
  ('position-half-guard', 'Half guard', 'position', 3),
  ('position-side-control', 'Side control', 'position', 4),
  ('position-north-south', 'North-south', 'position', 5),
  ('position-knee-on-belly', 'Knee on belly', 'position', 6),
  ('position-mount', 'Mount', 'position', 7),
  ('position-back', 'Back', 'position', 8),
  ('position-turtle', 'Turtle', 'position', 9),
  ('position-leg-entanglement', 'Leg entanglement', 'position', 10),
  ('type-takedown', 'Takedown', 'type', 11),
  ('type-pass', 'Pass', 'type', 12),
  ('type-sweep', 'Sweep', 'type', 13),
  ('type-submission', 'Submission', 'type', 14),
  ('type-transition', 'Transition', 'type', 15),
  ('type-escape', 'Escape', 'type', 16),
  ('type-guard', 'Guard', 'type', 17),
  ('type-control', 'Control', 'type', 18),
  ('gi-gi', 'Gi', 'game', 19),
  ('gi-no-gi', 'No-gi', 'game', 20),
  ('gi-both', 'Both', 'game', 21),
  ('belt-white', 'White', 'game', 22),
  ('belt-blue', 'Blue', 'game', 23),
  ('belt-purple', 'Purple', 'game', 24),
  ('belt-brown', 'Brown', 'game', 25),
  ('belt-black', 'Black', 'game', 26),
  ('belt-all', 'All belts', 'game', 27);

-- ---------------------------------------------------------------- seed: technique tag links (550)
insert into public.bjj_technique_tags (technique_id, technique_code, tag_id)
select t.id, v.code, g.id
from (values
  ('BT10', 'position-standing'),
  ('BT10', 'type-takedown'),
  ('BT10', 'gi-gi'),
  ('BT10', 'belt-blue'),
  ('BT11', 'position-standing'),
  ('BT11', 'type-takedown'),
  ('BT11', 'gi-both'),
  ('BT11', 'belt-blue'),
  ('BT12', 'position-standing'),
  ('BT12', 'type-transition'),
  ('BT12', 'gi-both'),
  ('BT12', 'belt-blue'),
  ('BT4', 'position-standing'),
  ('BT4', 'type-takedown'),
  ('BT4', 'gi-both'),
  ('BT4', 'belt-blue'),
  ('BT5', 'position-standing'),
  ('BT5', 'type-takedown'),
  ('BT5', 'gi-both'),
  ('BT5', 'belt-blue'),
  ('BT6', 'position-standing'),
  ('BT6', 'type-takedown'),
  ('BT6', 'gi-both'),
  ('BT6', 'belt-blue'),
  ('BT7', 'position-standing'),
  ('BT7', 'type-takedown'),
  ('BT7', 'gi-both'),
  ('BT7', 'belt-blue'),
  ('BT8', 'position-standing'),
  ('BT8', 'type-takedown'),
  ('BT8', 'gi-both'),
  ('BT8', 'belt-blue'),
  ('BT9', 'position-standing'),
  ('BT9', 'type-takedown'),
  ('BT9', 'gi-both'),
  ('BT9', 'belt-blue'),
  ('WT1', 'position-standing'),
  ('WT1', 'type-takedown'),
  ('WT1', 'gi-gi'),
  ('WT1', 'belt-white'),
  ('WT2', 'position-standing'),
  ('WT2', 'type-takedown'),
  ('WT2', 'gi-gi'),
  ('WT2', 'belt-white'),
  ('WT3', 'position-standing'),
  ('WT3', 'type-takedown'),
  ('WT3', 'gi-both'),
  ('WT3', 'belt-white'),
  ('WT4', 'position-standing'),
  ('WT4', 'type-takedown'),
  ('WT4', 'gi-both'),
  ('WT4', 'belt-white'),
  ('WT5', 'position-standing'),
  ('WT5', 'type-takedown'),
  ('WT5', 'gi-both'),
  ('WT5', 'belt-white'),
  ('BP1', 'position-closed-guard'),
  ('BP1', 'type-pass'),
  ('BP1', 'gi-both'),
  ('BP1', 'belt-blue'),
  ('BP10', 'position-open-guard'),
  ('BP10', 'type-pass'),
  ('BP10', 'gi-both'),
  ('BP10', 'belt-blue'),
  ('BP11', 'position-open-guard'),
  ('BP11', 'type-pass'),
  ('BP11', 'gi-gi'),
  ('BP11', 'belt-blue'),
  ('BP12', 'position-open-guard'),
  ('BP12', 'type-pass'),
  ('BP12', 'gi-gi'),
  ('BP12', 'belt-blue'),
  ('BP13', 'position-open-guard'),
  ('BP13', 'type-pass'),
  ('BP13', 'gi-both'),
  ('BP13', 'belt-blue'),
  ('BP14', 'position-open-guard'),
  ('BP14', 'type-pass'),
  ('BP14', 'gi-both'),
  ('BP14', 'belt-blue'),
  ('BP15', 'position-open-guard'),
  ('BP15', 'type-pass'),
  ('BP15', 'gi-both'),
  ('BP15', 'belt-blue'),
  ('BP16', 'position-leg-entanglement'),
  ('BP16', 'type-pass'),
  ('BP16', 'gi-both'),
  ('BP16', 'belt-blue'),
  ('BP17', 'position-half-guard'),
  ('BP17', 'type-pass'),
  ('BP17', 'gi-both'),
  ('BP17', 'belt-blue'),
  ('BP18', 'position-half-guard'),
  ('BP18', 'type-pass'),
  ('BP18', 'gi-both'),
  ('BP18', 'belt-blue'),
  ('BP19', 'position-half-guard'),
  ('BP19', 'type-pass'),
  ('BP19', 'gi-both'),
  ('BP19', 'belt-blue'),
  ('BP2', 'position-closed-guard'),
  ('BP2', 'type-pass'),
  ('BP2', 'gi-both'),
  ('BP2', 'belt-blue'),
  ('BP20', 'position-half-guard'),
  ('BP20', 'type-pass'),
  ('BP20', 'gi-both'),
  ('BP20', 'belt-blue'),
  ('BP3', 'position-closed-guard'),
  ('BP3', 'type-pass'),
  ('BP3', 'gi-both'),
  ('BP3', 'belt-blue'),
  ('BP4', 'position-open-guard'),
  ('BP4', 'type-pass'),
  ('BP4', 'gi-both'),
  ('BP4', 'belt-blue'),
  ('BP5', 'position-open-guard'),
  ('BP5', 'type-pass'),
  ('BP5', 'gi-both'),
  ('BP5', 'belt-blue'),
  ('BP6', 'position-open-guard'),
  ('BP6', 'type-pass'),
  ('BP6', 'gi-both'),
  ('BP6', 'belt-blue'),
  ('BP7', 'position-open-guard'),
  ('BP7', 'type-pass'),
  ('BP7', 'gi-both'),
  ('BP7', 'belt-blue'),
  ('BP9', 'position-open-guard'),
  ('BP9', 'type-pass'),
  ('BP9', 'gi-both'),
  ('BP9', 'belt-blue'),
  ('WP1', 'position-closed-guard'),
  ('WP1', 'type-pass'),
  ('WP1', 'gi-both'),
  ('WP1', 'belt-white'),
  ('WP3', 'position-half-guard'),
  ('WP3', 'type-pass'),
  ('WP3', 'gi-both'),
  ('WP3', 'belt-white'),
  ('BG1', 'position-open-guard'),
  ('BG1', 'type-guard'),
  ('BG1', 'gi-both'),
  ('BG1', 'belt-blue'),
  ('BG3', 'position-open-guard'),
  ('BG3', 'type-guard'),
  ('BG3', 'gi-both'),
  ('BG3', 'belt-blue'),
  ('BG4', 'position-leg-entanglement'),
  ('BG4', 'type-guard'),
  ('BG4', 'gi-both'),
  ('BG4', 'belt-blue'),
  ('BG5', 'position-open-guard'),
  ('BG5', 'type-guard'),
  ('BG5', 'gi-gi'),
  ('BG5', 'belt-blue'),
  ('WG5', 'position-open-guard'),
  ('WG5', 'type-guard'),
  ('WG5', 'gi-both'),
  ('WG5', 'belt-white'),
  ('BS10', 'position-open-guard'),
  ('BS10', 'type-sweep'),
  ('BS10', 'gi-both'),
  ('BS10', 'belt-blue'),
  ('BS12', 'position-open-guard'),
  ('BS12', 'type-sweep'),
  ('BS12', 'gi-both'),
  ('BS12', 'belt-blue'),
  ('BS13', 'position-half-guard'),
  ('BS13', 'type-sweep'),
  ('BS13', 'gi-both'),
  ('BS13', 'belt-blue'),
  ('BS14', 'position-half-guard'),
  ('BS14', 'type-sweep'),
  ('BS14', 'gi-both'),
  ('BS14', 'belt-blue'),
  ('BS16', 'position-half-guard'),
  ('BS16', 'type-sweep'),
  ('BS16', 'gi-both'),
  ('BS16', 'belt-blue'),
  ('BS2', 'position-open-guard'),
  ('BS2', 'type-sweep'),
  ('BS2', 'gi-both'),
  ('BS2', 'belt-blue'),
  ('BS8', 'position-open-guard'),
  ('BS8', 'type-sweep'),
  ('BS8', 'gi-both'),
  ('BS8', 'belt-blue'),
  ('BS9', 'position-open-guard'),
  ('BS9', 'type-sweep'),
  ('BS9', 'gi-both'),
  ('BS9', 'belt-blue'),
  ('WS4', 'position-open-guard'),
  ('WS4', 'type-sweep'),
  ('WS4', 'gi-both'),
  ('WS4', 'belt-white'),
  ('BC1', 'position-leg-entanglement'),
  ('BC1', 'type-guard'),
  ('BC1', 'gi-both'),
  ('BC1', 'belt-blue'),
  ('BX18', 'position-turtle'),
  ('BX18', 'type-submission'),
  ('BX18', 'gi-gi'),
  ('BX18', 'belt-blue'),
  ('BX19', 'position-leg-entanglement'),
  ('BX19', 'type-submission'),
  ('BX19', 'gi-both'),
  ('BX19', 'belt-all'),
  ('BX20', 'position-leg-entanglement'),
  ('BX20', 'type-submission'),
  ('BX20', 'gi-both'),
  ('BX20', 'belt-brown'),
  ('BX20', 'belt-black'),
  ('BX21', 'position-leg-entanglement'),
  ('BX21', 'type-submission'),
  ('BX21', 'gi-both'),
  ('BX21', 'belt-brown'),
  ('BX21', 'belt-black'),
  ('WP4', 'position-open-guard'),
  ('WP4', 'type-pass'),
  ('WP4', 'gi-both'),
  ('WP4', 'belt-white'),
  ('WP6', 'position-half-guard'),
  ('WP6', 'type-pass'),
  ('WP6', 'gi-both'),
  ('WP6', 'belt-white'),
  ('WP7', 'position-half-guard'),
  ('WP7', 'type-pass'),
  ('WP7', 'gi-both'),
  ('WP7', 'belt-white'),
  ('WG6', 'position-open-guard'),
  ('WG6', 'type-guard'),
  ('WG6', 'gi-both'),
  ('WG6', 'belt-white'),
  ('BS1', 'position-closed-guard'),
  ('BS1', 'type-sweep'),
  ('BS1', 'gi-both'),
  ('BS1', 'belt-blue'),
  ('BS3', 'position-closed-guard'),
  ('BS3', 'type-sweep'),
  ('BS3', 'gi-both'),
  ('BS3', 'belt-blue'),
  ('WS7', 'position-open-guard'),
  ('WS7', 'type-sweep'),
  ('WS7', 'gi-both'),
  ('WS7', 'belt-white'),
  ('WS8', 'position-half-guard'),
  ('WS8', 'type-sweep'),
  ('WS8', 'gi-both'),
  ('WS8', 'belt-white'),
  ('BX5', 'position-closed-guard'),
  ('BX5', 'type-submission'),
  ('BX5', 'gi-both'),
  ('BX5', 'belt-blue'),
  ('WX10', 'position-half-guard'),
  ('WX10', 'type-submission'),
  ('WX10', 'gi-both'),
  ('WX10', 'belt-white'),
  ('WG1', 'position-standing'),
  ('WG1', 'type-transition'),
  ('WG1', 'gi-both'),
  ('WG1', 'belt-white'),
  ('BS11', 'position-open-guard'),
  ('BS11', 'type-sweep'),
  ('BS11', 'gi-both'),
  ('BS11', 'belt-blue'),
  ('BS18', 'position-half-guard'),
  ('BS18', 'type-sweep'),
  ('BS18', 'gi-both'),
  ('BS18', 'belt-blue'),
  ('BS19', 'position-open-guard'),
  ('BS19', 'type-sweep'),
  ('BS19', 'gi-both'),
  ('BS19', 'belt-blue'),
  ('WS2', 'position-closed-guard'),
  ('WS2', 'type-sweep'),
  ('WS2', 'gi-both'),
  ('WS2', 'belt-white'),
  ('WS5', 'position-open-guard'),
  ('WS5', 'type-sweep'),
  ('WS5', 'gi-gi'),
  ('WS5', 'belt-white'),
  ('WS6', 'position-open-guard'),
  ('WS6', 'type-sweep'),
  ('WS6', 'gi-gi'),
  ('WS6', 'belt-white'),
  ('WC2', 'position-north-south'),
  ('WC2', 'type-control'),
  ('WC2', 'gi-both'),
  ('WC2', 'belt-white'),
  ('WC6', 'position-back'),
  ('WC6', 'type-control'),
  ('WC6', 'gi-both'),
  ('WC6', 'belt-white'),
  ('WX3', 'position-closed-guard'),
  ('WX3', 'type-submission'),
  ('WX3', 'gi-both'),
  ('WX3', 'belt-white'),
  ('WX4', 'position-closed-guard'),
  ('WX4', 'type-submission'),
  ('WX4', 'gi-both'),
  ('WX4', 'belt-white'),
  ('WX7', 'position-back'),
  ('WX7', 'type-submission'),
  ('WX7', 'gi-both'),
  ('WX7', 'belt-white'),
  ('BT3', 'position-standing'),
  ('BT3', 'type-takedown'),
  ('BT3', 'gi-gi'),
  ('BT3', 'belt-blue'),
  ('BG2', 'position-half-guard'),
  ('BG2', 'type-guard'),
  ('BG2', 'gi-both'),
  ('BG2', 'belt-blue'),
  ('BS17', 'position-half-guard'),
  ('BS17', 'type-sweep'),
  ('BS17', 'gi-both'),
  ('BS17', 'belt-blue'),
  ('WC5', 'position-side-control'),
  ('WC5', 'type-control'),
  ('WC5', 'gi-both'),
  ('WC5', 'belt-white'),
  ('BT1', 'position-standing'),
  ('BT1', 'type-takedown'),
  ('BT1', 'gi-both'),
  ('BT1', 'belt-blue'),
  ('BT2', 'position-standing'),
  ('BT2', 'type-takedown'),
  ('BT2', 'gi-gi'),
  ('BT2', 'belt-blue'),
  ('BP8', 'position-open-guard'),
  ('BP8', 'type-pass'),
  ('BP8', 'gi-both'),
  ('BP8', 'belt-blue'),
  ('WG7', 'position-half-guard'),
  ('WG7', 'type-guard'),
  ('WG7', 'gi-both'),
  ('WG7', 'belt-white'),
  ('BS15', 'position-half-guard'),
  ('BS15', 'type-sweep'),
  ('BS15', 'gi-both'),
  ('BS15', 'belt-blue'),
  ('BX1', 'position-side-control'),
  ('BX1', 'type-submission'),
  ('BX1', 'gi-gi'),
  ('BX1', 'belt-blue'),
  ('BX11', 'position-knee-on-belly'),
  ('BX11', 'type-submission'),
  ('BX11', 'gi-gi'),
  ('BX11', 'belt-blue'),
  ('BX16', 'position-back'),
  ('BX16', 'type-submission'),
  ('BX16', 'gi-gi'),
  ('BX16', 'belt-blue'),
  ('BX17', 'position-side-control'),
  ('BX17', 'type-submission'),
  ('BX17', 'gi-gi'),
  ('BX17', 'belt-blue'),
  ('BX3', 'position-north-south'),
  ('BX3', 'type-submission'),
  ('BX3', 'gi-both'),
  ('BX3', 'belt-blue'),
  ('BX6', 'position-closed-guard'),
  ('BX6', 'type-submission'),
  ('BX6', 'gi-gi'),
  ('BX6', 'belt-blue'),
  ('WX1', 'position-side-control'),
  ('WX1', 'type-submission'),
  ('WX1', 'gi-both'),
  ('WX1', 'belt-white'),
  ('WX5', 'position-mount'),
  ('WX5', 'type-submission'),
  ('WX5', 'gi-both'),
  ('WX5', 'belt-white'),
  ('WX8', 'position-back'),
  ('WX8', 'type-submission'),
  ('WX8', 'gi-gi'),
  ('WX8', 'belt-white'),
  ('WX9', 'position-half-guard'),
  ('WX9', 'type-submission'),
  ('WX9', 'gi-both'),
  ('WX9', 'belt-white'),
  ('WP2', 'position-open-guard'),
  ('WP2', 'type-pass'),
  ('WP2', 'gi-both'),
  ('WP2', 'belt-white'),
  ('WG2', 'position-open-guard'),
  ('WG2', 'type-guard'),
  ('WG2', 'gi-gi'),
  ('WG2', 'belt-white'),
  ('BS20', 'position-open-guard'),
  ('BS20', 'type-sweep'),
  ('BS20', 'gi-gi'),
  ('BS20', 'belt-blue'),
  ('BS21', 'position-open-guard'),
  ('BS21', 'type-sweep'),
  ('BS21', 'gi-gi'),
  ('BS21', 'belt-blue'),
  ('BS4', 'position-open-guard'),
  ('BS4', 'type-sweep'),
  ('BS4', 'gi-gi'),
  ('BS4', 'belt-blue'),
  ('BS5', 'position-open-guard'),
  ('BS5', 'type-sweep'),
  ('BS5', 'gi-gi'),
  ('BS5', 'belt-blue'),
  ('BS7', 'position-open-guard'),
  ('BS7', 'type-sweep'),
  ('BS7', 'gi-gi'),
  ('BS7', 'belt-blue'),
  ('WS1', 'position-closed-guard'),
  ('WS1', 'type-sweep'),
  ('WS1', 'gi-both'),
  ('WS1', 'belt-white'),
  ('WC3', 'position-mount'),
  ('WC3', 'type-control'),
  ('WC3', 'gi-both'),
  ('WC3', 'belt-white'),
  ('BX10', 'position-knee-on-belly'),
  ('BX10', 'type-submission'),
  ('BX10', 'gi-both'),
  ('BX10', 'belt-blue'),
  ('BX13', 'position-knee-on-belly'),
  ('BX13', 'type-submission'),
  ('BX13', 'gi-gi'),
  ('BX13', 'belt-blue'),
  ('BX14', 'position-mount'),
  ('BX14', 'type-submission'),
  ('BX14', 'gi-gi'),
  ('BX14', 'belt-blue'),
  ('BX4', 'position-closed-guard'),
  ('BX4', 'type-submission'),
  ('BX4', 'gi-both'),
  ('BX4', 'belt-blue'),
  ('BX8', 'position-mount'),
  ('BX8', 'type-submission'),
  ('BX8', 'gi-both'),
  ('BX8', 'belt-blue'),
  ('WP5', 'position-open-guard'),
  ('WP5', 'type-pass'),
  ('WP5', 'gi-both'),
  ('WP5', 'belt-white'),
  ('WG4', 'position-open-guard'),
  ('WG4', 'type-guard'),
  ('WG4', 'gi-gi'),
  ('WG4', 'belt-white'),
  ('BS6', 'position-open-guard'),
  ('BS6', 'type-sweep'),
  ('BS6', 'gi-gi'),
  ('BS6', 'belt-blue'),
  ('BX15', 'position-back'),
  ('BX15', 'type-submission'),
  ('BX15', 'gi-both'),
  ('BX15', 'belt-blue'),
  ('BX7', 'position-mount'),
  ('BX7', 'type-submission'),
  ('BX7', 'gi-gi'),
  ('BX7', 'belt-blue'),
  ('BX9', 'position-mount'),
  ('BX9', 'type-submission'),
  ('BX9', 'gi-both'),
  ('BX9', 'belt-blue'),
  ('WG3', 'position-open-guard'),
  ('WG3', 'type-guard'),
  ('WG3', 'gi-gi'),
  ('WG3', 'belt-white'),
  ('WS3', 'position-open-guard'),
  ('WS3', 'type-sweep'),
  ('WS3', 'gi-gi'),
  ('WS3', 'belt-white'),
  ('WC1', 'position-side-control'),
  ('WC1', 'type-control'),
  ('WC1', 'gi-both'),
  ('WC1', 'belt-white'),
  ('WC4', 'position-knee-on-belly'),
  ('WC4', 'type-control'),
  ('WC4', 'gi-both'),
  ('WC4', 'belt-white'),
  ('BX12', 'position-knee-on-belly'),
  ('BX12', 'type-submission'),
  ('BX12', 'gi-gi'),
  ('BX12', 'belt-blue'),
  ('BX2', 'position-side-control'),
  ('BX2', 'type-submission'),
  ('BX2', 'gi-both'),
  ('BX2', 'belt-blue'),
  ('WX6', 'position-mount'),
  ('WX6', 'type-submission'),
  ('WX6', 'gi-gi'),
  ('WX6', 'belt-white'),
  ('WX2', 'position-side-control'),
  ('WX2', 'type-submission'),
  ('WX2', 'gi-both'),
  ('WX2', 'belt-white'),
  ('WE1', 'position-mount'),
  ('WE1', 'type-escape'),
  ('WE1', 'gi-both'),
  ('WE1', 'belt-white'),
  ('WE2', 'position-mount'),
  ('WE2', 'type-escape'),
  ('WE2', 'gi-both'),
  ('WE2', 'belt-white'),
  ('WE3', 'position-side-control'),
  ('WE3', 'type-escape'),
  ('WE3', 'gi-both'),
  ('WE3', 'belt-white'),
  ('WE4', 'position-side-control'),
  ('WE4', 'type-escape'),
  ('WE4', 'gi-both'),
  ('WE4', 'belt-white'),
  ('WE5', 'position-back'),
  ('WE5', 'type-escape'),
  ('WE5', 'gi-both'),
  ('WE5', 'belt-white'),
  ('WE6', 'position-open-guard'),
  ('WE6', 'type-escape'),
  ('WE6', 'gi-both'),
  ('WE6', 'belt-white'),
  ('WE7', 'position-open-guard'),
  ('WE7', 'type-escape'),
  ('WE7', 'gi-both'),
  ('WE7', 'belt-white'),
  ('WD1', 'type-escape'),
  ('WD1', 'gi-both'),
  ('WD1', 'belt-white'),
  ('WD2', 'type-escape'),
  ('WD2', 'gi-both'),
  ('WD2', 'belt-white'),
  ('WD3', 'type-escape'),
  ('WD3', 'gi-both'),
  ('WD3', 'belt-white'),
  ('WD4', 'type-escape'),
  ('WD4', 'gi-both'),
  ('WD4', 'belt-white'),
  ('WD5', 'type-escape'),
  ('WD5', 'gi-both'),
  ('WD5', 'belt-white'),
  ('WD6', 'type-escape'),
  ('WD6', 'gi-both'),
  ('WD6', 'belt-white'),
  ('WD7', 'type-escape'),
  ('WD7', 'gi-both'),
  ('WD7', 'belt-white'),
  ('WD8', 'type-escape'),
  ('WD8', 'gi-both'),
  ('WD8', 'belt-white'),
  ('WS9', 'position-half-guard'),
  ('WS9', 'type-sweep'),
  ('WS9', 'gi-both'),
  ('WS9', 'belt-white')
) as v(code, slug)
join public.techniques t on t.code = v.code and t.sport = 'bjj'
join public.bjj_tags g on g.slug = v.slug and g.user_id is null;

-- ---------------------------------------------------------------- seed: 6 starter Systems, 53 nodes, 48 links (Quinn v5; 3 start nodes are position labels with no technique)
insert into public.bjj_systems (starter_key, name, description, start_position) values
  ('starter-1', 'Closed Guard Attack Cycle', 'Chain the three classic closed guard attacks so a defense to one opens the next.', 'closed guard'),
  ('starter-2', 'Open Guard Chain: De La Riva to X Guard to Back', 'Use the De La Riva hook to threaten a sweep, then follow the opponent to X guard or to their back.', 'open guard'),
  ('starter-3', 'Half Guard Sweep and Back Take', 'Start from knee shield half guard, get the underhook, and go to a sweep, deep half or the back.', 'half guard'),
  ('starter-4', 'Mount Submission Flow', 'Hold mount and move between arm and collar attacks as the opponent defends.', 'mount'),
  ('starter-5', 'Side Control to Knee on Belly and Turtle Flow', 'Use side control to reach knee on belly, north-south or the turtle top as the opponent moves.', 'side control'),
  ('starter-6', 'Escapes from Underneath', 'Get out from under mount, side control or a back take. From mount you can come up on top or get back to your guard, from side control you can get back to your guard or up to your knees, and from the back you work until you are facing them.', null);

insert into public.bjj_system_nodes (system_id, technique_id, technique_code, label, sort)
select s.id, t.id, v.code, coalesce(case t.code when 'BX13' then 'Armbar to Collar Choke Combo from KOB' when 'BX14' then 'Armbar to Cross Collar Combo from Mount' end, t.name), v.sort
from (values
  ('starter-1', 'WG1', 0),
  ('starter-1', 'WX4', 1),
  ('starter-1', 'WX3', 2),
  ('starter-1', 'BX4', 3),
  ('starter-1', 'BS1', 4),
  ('starter-1', 'BX5', 5),
  ('starter-1', 'BS3', 6),
  ('starter-1', 'WE6', 7),
  ('starter-1', 'WG2', 8),
  ('starter-2', 'WG5', 0),
  ('starter-2', 'WS4', 1),
  ('starter-2', 'BS10', 2),
  ('starter-2', 'BS11', 3),
  ('starter-2', 'WG6', 4),
  ('starter-2', 'WS7', 5),
  ('starter-2', 'WC6', 6),
  ('starter-2', 'WE6', 7),
  ('starter-2', 'WE7', 8),
  ('starter-2', 'WP2', 9),
  ('starter-3', 'WG7', 0),
  ('starter-3', 'WS8', 1),
  ('starter-3', 'BG2', 2),
  ('starter-3', 'BS13', 3),
  ('starter-3', 'BS17', 4),
  ('starter-3', 'BS18', 5),
  ('starter-3', 'WC6', 6),
  ('starter-3', 'WE3', 7),
  ('starter-3', 'WG2', 8),
  ('starter-4', 'WC3', 0),
  ('starter-4', 'WX5', 1),
  ('starter-4', 'BX9', 2),
  ('starter-4', 'BX7', 3),
  ('starter-4', 'BX14', 4),
  ('starter-4', 'BX8', 5),
  ('starter-4', 'WX6', 6),
  ('starter-5', 'WC1', 0),
  ('starter-5', 'WX2', 1),
  ('starter-5', 'WC4', 2),
  ('starter-5', 'WC2', 3),
  ('starter-5', 'BX18', 4),
  ('starter-5', 'BX10', 5),
  ('starter-5', 'BX12', 6),
  ('starter-5', 'BX3', 7),
  ('starter-6', 'WE1', 1),
  ('starter-6', 'WE2', 2),
  ('starter-6', 'BP1', 3),
  ('starter-6', 'WG2', 4),
  ('starter-6', 'WE3', 6),
  ('starter-6', 'WE4', 7),
  ('starter-6', 'WE5', 9)
) as v(starter_key, code, sort)
join public.bjj_systems s on s.starter_key = v.starter_key
join public.techniques t on t.code = v.code and t.sport = 'bjj';

-- Quinn v5 start nodes: position labels with no technique (technique_id and technique_code null)
insert into public.bjj_system_nodes (system_id, technique_id, technique_code, label, sort)
select s.id, null, null, v.label, v.sort
from (values
  ('starter-6', 'Stuck under Mount', 0),
  ('starter-6', 'Stuck under Side Control', 5),
  ('starter-6', 'Back taken', 8)
) as v(starter_key, label, sort)
join public.bjj_systems s on s.starter_key = v.starter_key;

insert into public.bjj_system_edges (system_id, from_node_id, to_node_id, label, sort)
select s.id, a.id, b.id, v.label, v.sort
from (values
  ('starter-1', 'WG1', 'WX4', 'If they step in and keep their hands on your hips', 0, null, null),
  ('starter-1', 'WX4', 'WX3', 'If they pull their arm back and sit up tall', 1, null, null),
  ('starter-1', 'WX3', 'BX4', 'If they pull the trapped arm across and turn away from the choke', 2, null, null),
  ('starter-1', 'BX4', 'WX4', 'If they pull their arm free and stay heavy on top', 3, null, null),
  ('starter-1', 'BS1', 'BX5', 'If they post a hand on the mat to stop the sweep and lean forward', 4, null, null),
  ('starter-1', 'BS1', 'BS3', 'If they sit back and drive their weight into you', 5, null, null),
  ('starter-1', 'WX4', 'WE6', 'If they stand up, open your guard and pass it', 6, null, null),
  ('starter-1', 'WE6', 'WG2', 'If you get your knees and legs back between you and them', 7, null, null),
  ('starter-2', 'WG5', 'WS4', 'If they stay square and heavy on the hooked leg', 0, null, null),
  ('starter-2', 'WG5', 'BS10', 'If they stay low and lean forward over you', 1, null, null),
  ('starter-2', 'WG5', 'BS11', 'If they turn their hips away to clear the hook', 2, null, null),
  ('starter-2', 'WS4', 'WG6', 'If they post the free leg back and stay standing', 3, null, null),
  ('starter-2', 'WG6', 'WS7', 'If they stay standing with bent knees', 4, null, null),
  ('starter-2', 'BS11', 'WC6', 'If their back is exposed after the turn', 5, null, null),
  ('starter-2', 'WG5', 'WE6', 'If they pass your guard', 6, null, null),
  ('starter-2', 'WE6', 'WG5', 'If you get your legs back between you and them and hook their leg', 7, null, null),
  ('starter-2', 'WG6', 'WE7', 'If they step back out of reach and you sit up', 8, null, null),
  ('starter-2', 'WE7', 'WP2', 'If you are up and they sit back into open guard', 9, null, null),
  ('starter-3', 'WG7', 'WS8', 'If they lose the cross-face and you win the underhook', 0, null, null),
  ('starter-3', 'WG7', 'BG2', 'If they press the knee shield down and flatten you out', 1, null, null),
  ('starter-3', 'WS8', 'BS13', 'If they sprawl back and keep their hips low', 2, null, null),
  ('starter-3', 'BG2', 'BS17', 'If their weight is heavy and their hips stay square over you', 3, null, null),
  ('starter-3', 'BG2', 'BS18', 'If they turn their hips away and open their back', 4, null, null),
  ('starter-3', 'BS18', 'WC6', 'If you come up behind them after the roll', 5, null, null),
  ('starter-3', 'WG7', 'WE3', 'If they flatten you out and pass to side control', 6, null, null),
  ('starter-3', 'WE3', 'WG2', 'If you get your knees back between you and them', 7, null, null),
  ('starter-4', 'WC3', 'WX5', 'If they push at your chest or hips with straight arms', 0, null, null),
  ('starter-4', 'WC3', 'BX9', 'If one of their arms is pinned flat to the mat', 1, null, null),
  ('starter-4', 'WC3', 'BX7', 'If they cover their face and neck with crossed arms', 2, null, null),
  ('starter-4', 'WX5', 'BX14', 'If they pull the arm back to defend', 3, null, null),
  ('starter-4', 'WX5', 'BX8', 'If they hug the arm in to their chest to defend', 4, null, null),
  ('starter-4', 'WC3', 'WX6', 'If they keep their hands low and their collar is open', 5, null, null),
  ('starter-5', 'WC1', 'WX2', 'If they bring the near arm across to push you away', 0, null, null),
  ('starter-5', 'WC1', 'WC4', 'If they push their elbow into your hip to make space', 1, null, null),
  ('starter-5', 'WC1', 'WC2', 'If they turn their body toward you', 2, null, null),
  ('starter-5', 'WC1', 'BX18', 'If they turn to their hands and knees', 3, null, null),
  ('starter-5', 'WC4', 'BX10', 'If they push at your knee or hip with both hands', 4, null, null),
  ('starter-5', 'BX10', 'BX12', 'If they pull the arm in to defend', 5, null, null),
  ('starter-5', 'WC2', 'BX3', 'If they stay flat and cover their neck', 6, null, null),
  ('starter-6', null, 'WE1', 'If they sit heavy on your chest', 0, 'Stuck under Mount', null),
  ('starter-6', null, 'WE2', 'If they post a hand or sit up and you cannot bridge and roll', 1, 'Stuck under Mount', null),
  ('starter-6', 'WE1', 'BP1', 'If you roll them over and they wrap their legs around you', 2, null, null),
  ('starter-6', 'WE1', 'WE2', 'If they post a hand or foot wide and the roll does not work', 3, null, null),
  ('starter-6', 'WE2', 'WG2', 'If you get your knees back between you and them', 4, null, null),
  ('starter-6', null, 'WE3', 'If they press on your chest', 5, 'Stuck under Side Control', null),
  ('starter-6', null, 'WE4', 'If you turn away and block their hip with your elbow', 6, 'Stuck under Side Control', null),
  ('starter-6', 'WE3', 'WG2', 'If you get your knees back between you and them', 7, null, null),
  ('starter-6', null, 'WE5', 'If they hold you from behind', 8, 'Back taken', null)
) as v(starter_key, from_code, to_code, label, sort, from_start, to_start)
join public.bjj_systems s on s.starter_key = v.starter_key
join public.bjj_system_nodes a on a.system_id = s.id and (a.technique_code = v.from_code or (v.from_code is null and a.technique_code is null and a.label = v.from_start))
join public.bjj_system_nodes b on b.system_id = s.id and (b.technique_code = v.to_code or (v.to_code is null and b.technique_code is null and b.label = v.to_start));

-- seed sanity: stop the whole migration if any seed row failed to join
do $$
begin
  if (select count(*) from public.techniques where code in ('WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7')) <> 7 then raise exception 'escape seed rows missing'; end if;
  if (select count(*) from public.bjj_tags where user_id is null) <> 28 then raise exception 'system tag count'; end if;
  if (select count(*) from public.bjj_technique_tags where user_id is null) <> 550 then raise exception 'technique tag link count'; end if;
  if (select count(*) from public.bjj_system_nodes where user_id is null) <> 53 then raise exception 'starter node count'; end if;
  if (select count(*) from public.bjj_system_edges where user_id is null) <> 48 then raise exception 'starter link count'; end if;
  if (select count(*) from public.bjj_system_nodes where user_id is null and technique_code is null) <> 3 then raise exception 'starter start node count'; end if;
end $$;

commit;
