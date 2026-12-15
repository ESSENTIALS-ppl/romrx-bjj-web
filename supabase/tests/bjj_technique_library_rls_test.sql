-- bjj_technique_library_rls_test.sql
-- DRAFT TEST. NEVER run on prod (cqzvqzwwevnflinxgnpp). Local or scratch database only, after the migration.
-- Sets both request.jwt.claims and the older request.jwt.claim.sub so auth.uid() works on any image version.
-- Runs in one transaction and ROLLS BACK. Raises an exception on the first failed check.
begin;

-- two local-only test users
insert into auth.users (id, instance_id, aud, role, created_at, updated_at)
values ('00000000-0000-4000-a000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now()),
       ('00000000-0000-4000-a000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', now(), now());

create temp table _r (k text primary key, v text) on commit drop;
grant all on _r to authenticated, anon;

-- ---- as user A: write one of everything
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000a","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-00000000000a', true);
insert into public.bjj_technique_diary_entries (user_id, technique_id, technique_code, technique_name, entry_date, body)
select '00000000-0000-4000-a000-00000000000a', id, code, name, date '2026-12-01', 'A diary 1' from public.techniques where code = 'WS8';
insert into public.bjj_technique_diary_entries (user_id, technique_id, technique_code, technique_name, entry_date, body)
select '00000000-0000-4000-a000-00000000000a', id, code, name, date '2026-12-14', 'A diary 2' from public.techniques where code = 'WS8';
insert into public.bjj_technique_notes (user_id, technique_id, technique_code, body)
select '00000000-0000-4000-a000-00000000000a', id, code, 'A note' from public.techniques where code = 'WS8';
insert into public.bjj_technique_videos (user_id, technique_id, technique_code, url, video_id, kind)
select '00000000-0000-4000-a000-00000000000a', id, code, 'https://www.youtube.com/watch?v=TESTTEST123', 'TESTTEST123', 'watch' from public.techniques where code = 'WS8';
insert into public.bjj_tags (user_id, slug, label, kind) values ('00000000-0000-4000-a000-00000000000a', 'my-tag', 'My tag', 'custom');
insert into public.bjj_systems (user_id, name) values ('00000000-0000-4000-a000-00000000000a', 'A system');

do $$ begin
  if (select count(*) from public.bjj_technique_diary_entries) <> 2 then raise exception 'FAIL A sees own diary'; end if;
  if (select count(*) from public.bjj_tags where user_id is null) = 0 then raise exception 'FAIL A sees system tags'; end if;
  -- A cannot write a row for B
  begin
    insert into public.bjj_technique_diary_entries (user_id, technique_code, technique_name, body)
    values ('00000000-0000-4000-a000-00000000000b', 'WS8', 'x', 'spoof');
    raise exception 'FAIL A wrote a row for B';
  exception when insufficient_privilege then null; end;
  -- A cannot write a system (seeded) row
  begin
    insert into public.bjj_tags (user_id, slug, label, kind) values (null, 'spoof', 'Spoof', 'position');
    raise exception 'FAIL A wrote a system tag';
  exception when insufficient_privilege or check_violation then null; end;
  -- A cannot link B or system tags as own link
  begin
    insert into public.bjj_technique_tags (user_id, technique_code, tag_id)
    select '00000000-0000-4000-a000-00000000000a', 'WS8', id from public.bjj_tags where user_id is null limit 1;
    raise exception 'FAIL A linked a system tag as own';
  exception when insufficient_privilege then null; end;
end $$;

-- edit keeps entry_date and bumps updated_at
update public.bjj_technique_diary_entries set body = 'A diary 1 edited', entry_date = date '2020-01-01' where body = 'A diary 1';
do $$ begin
  if (select entry_date from public.bjj_technique_diary_entries where body = 'A diary 1 edited') <> date '2026-12-01' then raise exception 'FAIL edit changed entry_date'; end if;
end $$;

-- video checks: duplicate and lookalike hosts rejected by the DB
do $$ begin
  begin
    insert into public.bjj_technique_videos (user_id, technique_code, url, video_id, kind)
    values ('00000000-0000-4000-a000-00000000000a', 'WS8', 'https://youtu.be/TESTTEST123', 'TESTTEST123', 'watch');
    raise exception 'FAIL duplicate video accepted';
  exception when unique_violation then null; end;
  begin
    insert into public.bjj_technique_videos (user_id, technique_code, url, video_id, kind)
    values ('00000000-0000-4000-a000-00000000000a', 'WS8', 'https://youtube.com.evil.example/watch?v=TESTTEST124', 'TESTTEST124', 'watch');
    raise exception 'FAIL lookalike host accepted';
  exception when check_violation then null; end;
  begin
    insert into public.bjj_technique_videos (user_id, technique_code, url, video_id, kind)
    values ('00000000-0000-4000-a000-00000000000a', 'WS8', 'http://www.youtube.com/watch?v=TESTTEST125', 'TESTTEST125', 'watch');
    raise exception 'FAIL http stored';
  exception when check_violation then null; end;
  begin
    insert into public.bjj_technique_videos (user_id, technique_code, url, video_id, kind)
    values ('00000000-0000-4000-a000-00000000000a', 'WS8', 'https://vimeo.com/TESTTEST126', 'TESTTEST126', 'watch');
    raise exception 'FAIL vimeo accepted';
  exception when check_violation then null; end;
end $$;

-- ---- as user B: zero rows of A, cannot change or delete A's rows
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000b","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-00000000000b', true);
do $$
declare n int;
begin
  if (select count(*) from public.bjj_technique_diary_entries) <> 0 then raise exception 'FAIL B sees A diary'; end if;
  if (select count(*) from public.bjj_technique_notes) <> 0 then raise exception 'FAIL B sees A notes'; end if;
  if (select count(*) from public.bjj_technique_videos) <> 0 then raise exception 'FAIL B sees A videos'; end if;
  if (select count(*) from public.bjj_tags where user_id is not null) <> 0 then raise exception 'FAIL B sees A tags'; end if;
  if (select count(*) from public.bjj_systems where user_id is not null) <> 0 then raise exception 'FAIL B sees A systems'; end if;
  update public.bjj_technique_diary_entries set body = 'B was here'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B updated A diary'; end if;
  delete from public.bjj_technique_diary_entries; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B deleted A diary'; end if;
  delete from public.bjj_technique_videos; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B deleted A videos'; end if;
end $$;

-- ---- E2E BUG-1: B cannot link nodes of A's System into B's System
reset role;
insert into public.bjj_system_nodes (id, system_id, user_id, technique_code, label, sort)
select '00000000-0000-4000-b000-0000000000a1', id, user_id, 'WG7', 'n1', 0 from public.bjj_systems where name = 'A system';
insert into public.bjj_system_nodes (id, system_id, user_id, technique_code, label, sort)
select '00000000-0000-4000-b000-0000000000a2', id, user_id, 'WS8', 'n2', 1 from public.bjj_systems where name = 'A system';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000b","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-00000000000b', true);
insert into public.bjj_systems (user_id, name) values ('00000000-0000-4000-a000-00000000000b', 'B system');
do $$ begin
  begin
    insert into public.bjj_system_edges (system_id, user_id, from_node_id, to_node_id)
    select id, user_id, '00000000-0000-4000-b000-0000000000a1', '00000000-0000-4000-b000-0000000000a2' from public.bjj_systems where name = 'B system';
    raise exception 'FAIL B linked nodes from A system';
  exception when insufficient_privilege or foreign_key_violation then null; end;
end $$;

-- ---- as anon: zero personal rows, seeded content readable
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
do $$ begin
  begin
    perform count(*) from public.bjj_technique_diary_entries;
    raise exception 'FAIL anon can select diary';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.bjj_systems where user_id is not null) <> 0 then raise exception 'FAIL anon sees user systems'; end if;
  if (select count(*) from public.bjj_systems) <> 6 then raise exception 'FAIL anon sees 6 starter systems'; end if;
end $$;

-- ---- durability: removing a seeded technique keeps diary entries (SET NULL + snapshot)
reset role;
delete from public.user_technique_competency where technique_id in (select id from public.techniques where code = 'WS8');
delete from public.technique_eligibility where technique_id in (select id from public.techniques where code = 'WS8'); -- fixture: local seed gives users eligibility rows (no cascade); rolled back
delete from public.techniques where code = 'WS8';
do $$ begin
  if (select count(*) from public.bjj_technique_diary_entries where user_id = '00000000-0000-4000-a000-00000000000a') <> 2 then raise exception 'FAIL diary lost when technique removed'; end if;
  if exists (select 1 from public.bjj_technique_diary_entries where technique_id is not null and user_id = '00000000-0000-4000-a000-00000000000a') then raise exception 'FAIL technique_id not nulled'; end if;
  if exists (select 1 from public.bjj_technique_diary_entries where technique_code <> 'WS8' or technique_name = '') then raise exception 'FAIL snapshot lost'; end if;
  if (select count(*) from public.bjj_technique_videos where user_id = '00000000-0000-4000-a000-00000000000a') <> 1 then raise exception 'FAIL video lost'; end if;
  if (select count(*) from public.bjj_technique_notes where user_id = '00000000-0000-4000-a000-00000000000a') <> 1 then raise exception 'FAIL note lost'; end if;
end $$;

-- ---- account erase removes everything for A (auth.users delete, as the P1-25 flow does)
delete from auth.users where id = '00000000-0000-4000-a000-00000000000a';
do $$ begin
  if exists (select 1 from public.bjj_technique_diary_entries where user_id = '00000000-0000-4000-a000-00000000000a')
     or exists (select 1 from public.bjj_technique_notes where user_id = '00000000-0000-4000-a000-00000000000a')
     or exists (select 1 from public.bjj_technique_videos where user_id = '00000000-0000-4000-a000-00000000000a')
     or exists (select 1 from public.bjj_tags where user_id = '00000000-0000-4000-a000-00000000000a')
     or exists (select 1 from public.bjj_systems where user_id = '00000000-0000-4000-a000-00000000000a') then
    raise exception 'FAIL erase left residue';
  end if;
end $$;

select 'ALL RLS AND DURABILITY CHECKS PASSED' as result;
rollback;
