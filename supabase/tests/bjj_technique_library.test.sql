-- pgTAP: +BJJ technique library (draft migration 20261214170000), LOCAL stack only.
-- Run: supabase test db --db-url "$LOCAL_DB_URL"   (see /workspace/process/bjj-technique-run-20261214/e2e/E2E-README.md)
-- Everything runs in one transaction and is rolled back. Test users are local-only fixtures.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- fixtures (rolled back)
insert into auth.users (id, email, aud, role, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('aaaaaaaa-0000-4000-8000-00000000000a', 'sqltest-a@example.test', 'authenticated', 'authenticated', '{}', '{}', now(), now()),
       ('bbbbbbbb-0000-4000-8000-00000000000b', 'sqltest-b@example.test', 'authenticated', 'authenticated', '{}', '{}', now(), now());
create function pg_temp.aff(q text) returns int language plpgsql as $f$ declare n int; begin execute q; get diagnostics n = row_count; return n; end $f$;
create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated, anon;

-- ===== 1. structure: RLS forced on every new table
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_tags'::regclass), 'RLS enabled and forced on bjj_tags');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_technique_tags'::regclass), 'RLS enabled and forced on bjj_technique_tags');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_technique_notes'::regclass), 'RLS enabled and forced on bjj_technique_notes');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_technique_diary_entries'::regclass), 'RLS enabled and forced on bjj_technique_diary_entries');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_technique_videos'::regclass), 'RLS enabled and forced on bjj_technique_videos');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_systems'::regclass), 'RLS enabled and forced on bjj_systems');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_system_nodes'::regclass), 'RLS enabled and forced on bjj_system_nodes');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.bjj_system_edges'::regclass), 'RLS enabled and forced on bjj_system_edges');
select ok(not has_table_privilege('anon','public.bjj_technique_notes','select'), 'anon has no SELECT grant on bjj_technique_notes');
select ok(not has_table_privilege('anon','public.bjj_technique_diary_entries','select'), 'anon has no SELECT grant on bjj_technique_diary_entries');
select ok(not has_table_privilege('anon','public.bjj_technique_videos','select'), 'anon has no SELECT grant on bjj_technique_videos');
select is((select count(*)::int from pg_policies where schemaname='public' and tablename = any(array['bjj_tags','bjj_technique_tags','bjj_technique_notes','bjj_technique_diary_entries','bjj_technique_videos','bjj_systems','bjj_system_nodes','bjj_system_edges']) and roles @> array['public']::name[]), 0, 'no policy is granted to role public');
select is((select count(*)::int from pg_policies where schemaname='public' and tablename = any(array['bjj_technique_notes','bjj_technique_diary_entries','bjj_technique_videos']) and coalesce(qual, with_check) not like '%auth.uid()%'), 0, 'every personal-table policy is scoped by auth.uid()');

-- ===== 8. seed integrity: starters, links resolve
select is((select count(*)::int from bjj_systems where user_id is null), 6, '6 starter Systems');
select is((select count(*)::int from bjj_system_edges where user_id is null), 48, '48 starter links');
select is((select count(*)::int from bjj_system_nodes n where n.user_id is null and n.technique_code is not null and not exists (select 1 from techniques t where t.code=n.technique_code and t.sport='bjj')), 0, 'every starter node with a code resolves to an existing technique ');
select is((select count(*)::int from bjj_system_nodes where user_id is null and technique_code is null), 3, '3 starter start nodes are position labels with no technique (Quinn v5)');
select is((select count(*)::int from bjj_system_nodes where user_id is null and technique_code is null and technique_id is not null), 0, 'start nodes carry no technique id');
select is((select string_agg(label, ', ' order by sort) from bjj_system_nodes n where n.user_id is null and n.technique_code is null and n.system_id = (select id from bjj_systems where starter_key = 'starter-6')), 'Stuck under Mount, Stuck under Side Control, Back taken', 'Escapes from Underneath has 3 start points');
select is((select count(*)::int from bjj_system_edges e join bjj_system_nodes a on a.id = e.from_node_id where e.user_id is null and a.technique_code is null), 5, '5 starter links leave a start node');
select is((select count(*)::int from bjj_system_edges e join bjj_system_nodes b on b.id = e.to_node_id where e.user_id is null and b.technique_code is null), 0, 'no starter link leads into a start node');
select is((select count(*)::int from bjj_system_edges e join bjj_system_nodes a on a.id=e.from_node_id join bjj_system_nodes b on b.id=e.to_node_id where e.user_id is null and (a.system_id<>e.system_id or b.system_id<>e.system_id)), 0, 'every starter link joins two nodes of the same System');
select is((select count(*)::int from bjj_technique_tags l where l.user_id is null and not exists (select 1 from techniques t where t.code=l.technique_code)), 0, 'every seeded tag link resolves to a technique');
select is((select count(*)::int from techniques where code in ('WE1','WE2','WE3','WE4','WE5','WE6','WE7') and sport='bjj'), 7, '7 escape seed rows present');


-- ===== 2. owner A writes one row in every table
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true); set local role authenticated;
with x as (insert into bjj_technique_notes (user_id, technique_code, body) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'A note') returning id) insert into ids select 'noteA', id from x;
with x as (insert into bjj_technique_diary_entries (user_id, technique_id, technique_code, technique_name, entry_date, body) select 'aaaaaaaa-0000-4000-8000-00000000000a', id, code, name, '2026-12-01', 'A diary 1' from techniques where code='WS8' returning id) insert into ids select 'diaryA', id from x;
insert into bjj_technique_diary_entries (user_id, technique_id, technique_code, technique_name, entry_date, body) select 'aaaaaaaa-0000-4000-8000-00000000000a', id, code, name, '2026-12-02', 'A diary 2' from techniques where code='WS8';
with x as (insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://www.youtube.com/watch?v=TESTVIDEO01', 'TESTVIDEO01', 'watch') returning id) insert into ids select 'videoA', id from x;
with x as (insert into bjj_tags (user_id, slug, label, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'a-private', 'A private', 'custom') returning id) insert into ids select 'tagA', id from x;
with x as (insert into bjj_technique_tags (user_id, technique_code, tag_id) select 'aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', v from ids where k='tagA' returning id) insert into ids select 'ttA', id from x;
with x as (insert into bjj_systems (user_id, name) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'A system') returning id) insert into ids select 'sysA', id from x;
with x as (insert into bjj_system_nodes (system_id, user_id, technique_code, label, sort) select v, 'aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'n1', 0 from ids where k='sysA' returning id) insert into ids select 'nodeA1', id from x;
with x as (insert into bjj_system_nodes (system_id, user_id, technique_code, label, sort) select v, 'aaaaaaaa-0000-4000-8000-00000000000a', 'WE1', 'n2', 1 from ids where k='sysA' returning id) insert into ids select 'nodeA2', id from x;
with x as (insert into bjj_system_edges (system_id, user_id, from_node_id, to_node_id) select (select v from ids where k='sysA'), 'aaaaaaaa-0000-4000-8000-00000000000a', (select v from ids where k='nodeA1'), (select v from ids where k='nodeA2') returning id) insert into ids select 'edgeA', id from x;
select is((select count(*)::int from ids), 9, 'owner A can insert into all 8 tables');
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 2, 'A reads own diary entries');
select is((select count(*)::int from bjj_technique_notes), 1, 'A reads own note');
select is((select count(*)::int from bjj_technique_videos), 1, 'A reads own video link');
select is((select count(*)::int from bjj_tags where user_id is not null), 1, 'A reads own private tag');

-- ===== 3. user B: 0 rows, 0 updates, 0 deletes, no forged inserts
reset role;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true); set local role authenticated;
select is((select count(*)::int from bjj_technique_notes where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_technique_notes');
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_technique_diary_entries');
select is((select count(*)::int from bjj_technique_videos where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_technique_videos');
select is((select count(*)::int from bjj_technique_tags where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_technique_tags');
select is((select count(*)::int from bjj_system_nodes where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_system_nodes');
select is((select count(*)::int from bjj_system_edges where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A rows in bjj_system_edges');
select is((select count(*)::int from bjj_tags where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A private tags');
select is((select count(*)::int from bjj_systems where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'B sees 0 of A systems');
select is(pg_temp.aff($q$update bjj_technique_diary_entries set body='hacked' where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B updates 0 of A diary rows');
select is(pg_temp.aff($q$delete from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B deletes 0 of A diary rows');
select is(pg_temp.aff($q$update bjj_technique_notes set body='hacked' where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B updates 0 of A notes');
select is(pg_temp.aff($q$delete from bjj_technique_notes where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B deletes 0 of A notes');
select is(pg_temp.aff($q$update bjj_technique_videos set title='x' where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B updates 0 of A video links');
select is(pg_temp.aff($q$delete from bjj_technique_videos where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B deletes 0 of A video links');
select is(pg_temp.aff($q$delete from bjj_tags where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B deletes 0 of A tags');
select is(pg_temp.aff($q$delete from bjj_systems where user_id='aaaaaaaa-0000-4000-8000-00000000000a'$q$), 0, 'B deletes 0 of A systems');
select throws_ok($$insert into bjj_technique_diary_entries (user_id, technique_code, technique_name, body) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'x', 'forged')$$, '42501', null, 'B cannot insert a diary row owned by A');
select throws_ok($$insert into bjj_technique_notes (user_id, technique_code, body) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WX4', 'forged')$$, '42501', null, 'B cannot insert a note owned by A');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://youtu.be/TESTVIDEO02', 'TESTVIDEO02', 'watch')$$, '42501', null, 'B cannot insert a video owned by A');
select throws_ok($$insert into bjj_tags (user_id, slug, label, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'forged', 'forged', 'custom')$$, '42501', null, 'B cannot insert a tag owned by A');
select throws_ok($$insert into bjj_technique_tags (user_id, technique_code, tag_id) select 'bbbbbbbb-0000-4000-8000-00000000000b', 'WS8', v from ids where k='tagA'$$, '42501', null, 'B cannot link a technique to A private tag');
select throws_ok($$insert into bjj_system_nodes (system_id, user_id, technique_code, label) select v, 'bbbbbbbb-0000-4000-8000-00000000000b', 'WS8', 'x' from ids where k='sysA'$$, '42501', null, 'B cannot add a node to A system');
-- B builds own system, then tries to point an edge at A's nodes (cross-owner edge)
with x as (insert into bjj_systems (user_id, name) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'B system') returning id) insert into ids select 'sysB', id from x;
select throws_ok($$insert into bjj_system_edges (system_id, user_id, from_node_id, to_node_id) select (select v from ids where k='sysB'), 'bbbbbbbb-0000-4000-8000-00000000000b', (select v from ids where k='nodeA1'), (select v from ids where k='nodeA2')$$, null, null, 'B cannot create an edge in B system that points at A nodes');
-- starters are read-only for every user
select is(pg_temp.aff($q$update bjj_systems set name='x' where user_id is null$q$), 0, 'B updates 0 starter Systems');
select is(pg_temp.aff($q$delete from bjj_systems where user_id is null$q$), 0, 'B deletes 0 starter Systems');
select is(pg_temp.aff($q$delete from bjj_system_edges where user_id is null$q$), 0, 'B deletes 0 starter links');
select is(pg_temp.aff($q$update bjj_tags set label='x' where user_id is null$q$), 0, 'B updates 0 system tags');
select is(pg_temp.aff($q$delete from bjj_technique_tags where user_id is null$q$), 0, 'B deletes 0 seeded tag links');
select throws_ok($$insert into bjj_systems (user_id, starter_key, name) values (null, 'forged', 'forged')$$, '42501', null, 'B cannot insert a starter System');
select is((select count(*)::int from bjj_systems where user_id is null), 6, 'B reads the 6 starter Systems');

-- ===== 4. anon: no personal rows, starters readable
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true); set local role anon;
select throws_ok($$select 1 from bjj_technique_notes$$, '42501', null, 'anon is denied on bjj_technique_notes');
select throws_ok($$select 1 from bjj_technique_diary_entries$$, '42501', null, 'anon is denied on bjj_technique_diary_entries');
select throws_ok($$select 1 from bjj_technique_videos$$, '42501', null, 'anon is denied on bjj_technique_videos');
select is((select count(*)::int from bjj_tags where user_id is not null), 0, 'anon sees 0 private tags');
select is((select count(*)::int from bjj_systems where user_id is not null), 0, 'anon sees 0 user Systems');
select is((select count(*)::int from bjj_system_edges where user_id is null), 48, 'anon reads 48 starter links');
select throws_ok($$insert into bjj_tags (slug, label, kind) values ('x', 'x', 'position')$$, '42501', null, 'anon cannot insert tags');

-- ===== 5. diary edit keeps identity (trigger)
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true); set local role authenticated;
update bjj_technique_diary_entries set body='A diary 1 edited', entry_date='2020-01-01', technique_code='WX4', created_at='2020-01-01' where id=(select v from ids where k='diaryA');
select is((select entry_date::text from bjj_technique_diary_entries where id=(select v from ids where k='diaryA')), '2026-12-01', 'diary edit keeps entry_date');
select is((select technique_code from bjj_technique_diary_entries where id=(select v from ids where k='diaryA')), 'WS8', 'diary edit keeps technique_code');
select is((select body from bjj_technique_diary_entries where id=(select v from ids where k='diaryA')), 'A diary 1 edited', 'diary edit saves new text');
select ok((select created_at > '2026-01-01' from bjj_technique_diary_entries where id=(select v from ids where k='diaryA')), 'diary edit keeps created_at');
select lives_ok($$insert into bjj_technique_diary_entries (user_id, technique_code, technique_name, entry_date, body) select 'aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'x', '2026-12-02', 'A diary ' || g from generate_series(3, 202) g$$, 'unlimited entries: 200 more entries for one technique insert fine');
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a' and technique_code='WS8'), 202, 'A has 202 entries on one technique');

-- ===== 6. URL host CHECK and unique (user, technique, video_id)
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://www.youtube.com/watch?v=TESTVIDEO03', 'TESTVIDEO03', 'watch')$$, 'CHECK accepts https://www.youtube.com/watch?v=TESTVIDEO03');
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://youtube.com/watch?v=TESTVIDEO04', 'TESTVIDEO04', 'watch')$$, 'CHECK accepts https://youtube.com/watch?v=TESTVIDEO04');
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://m.youtube.com/watch?v=TESTVIDEO05', 'TESTVIDEO05', 'watch')$$, 'CHECK accepts https://m.youtube.com/watch?v=TESTVIDEO05');
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://youtu.be/TESTVIDEO06', 'TESTVIDEO06', 'watch')$$, 'CHECK accepts https://youtu.be/TESTVIDEO06');
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://www.youtube.com/shorts/TESTVIDEO07', 'TESTVIDEO07', 'short')$$, 'CHECK accepts https://www.youtube.com/shorts/TESTVIDEO07');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'http://www.youtube.com/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects http://www.youtube.com/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://youtube.com.evil.example/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://youtube.com.evil.example/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://evil.example/youtube.com/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://evil.example/youtube.com/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://www.youtube.com.evil.example/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://www.youtube.com.evil.example/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://youtu.be.evil.example/TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://youtu.be.evil.example/TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://notyoutube.com/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://notyoutube.com/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://www.youtube.com/watch?v=TESTVIDEO08&t=5', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://www.youtube.com/watch?v=TESTVIDEO08&t=5');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://vimeo.com/TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://vimeo.com/TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'javascript:alert(1)//TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects javascript:alert(1)//TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://www.youtube.com@evil.example/watch?v=TESTVIDEO08', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://www.youtube.com@evil.example/watch?v=TESTVIDEO08');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'https://www.youtube.com/watch?v=TESTVIDEO08\nhttps://evil.example', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects https://www.youtube.com/watch?v=TESTVIDEO08 newline https://evil.example');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', E'', 'TESTVIDEO08', 'watch')$$, '23514', null, 'CHECK rejects (empty)');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://youtu.be/TESTVIDEO09', 'TESTVIDEO10', 'watch')$$, '23514', null, 'CHECK rejects url/video_id mismatch');
select throws_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WS8', 'https://youtu.be/TESTVIDEO01', 'TESTVIDEO01', 'watch')$$, '23505', null, 'unique (user, technique, video_id): same video twice on one technique is refused');
select lives_ok($$insert into bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'WX4', 'https://youtu.be/TESTVIDEO01', 'TESTVIDEO01', 'watch')$$, 'same video id on a different technique is allowed');

-- ===== 7. no cascade into diary/notes/videos; account deletion is the only automatic path
reset role;
select is((select count(*)::int from pg_constraint where contype='f' and confrelid = any(array['public.bjj_technique_diary_entries'::regclass,'public.bjj_technique_notes'::regclass,'public.bjj_technique_videos'::regclass])), 0, 'nothing references diary, notes or videos (no inbound FK)');
select set_eq($$select confrelid::regclass::text || ':' || confdeltype::text from pg_constraint where contype='f' and conrelid='public.bjj_technique_diary_entries'::regclass$$, array['auth.users:c','techniques:n'], 'diary FKs: auth.users ON DELETE CASCADE, techniques ON DELETE SET NULL only');
select set_eq($$select confrelid::regclass::text || ':' || confdeltype::text from pg_constraint where contype='f' and conrelid='public.bjj_technique_notes'::regclass$$, array['auth.users:c','techniques:n'], 'notes FKs: auth.users cascade, techniques set null only');
select set_eq($$select confrelid::regclass::text || ':' || confdeltype::text from pg_constraint where contype='f' and conrelid='public.bjj_technique_videos'::regclass$$, array['auth.users:c','techniques:n'], 'videos FKs: auth.users cascade, techniques set null only');
select is((select count(*)::int from information_schema.columns where table_schema='public' and table_name like 'bjj\_%' and column_name ~* '(expire|ttl|purge|delete_after|retention)'), 0, 'no TTL or expiry column on any new table');
select is((select count(*)::int from cron.job where command ~* 'bjj_'), 0, 'no cron job touches bjj_ tables (local)');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','ops') and p.prosrc ~* 'bjj_technique_(diary|notes|videos)' and p.proname <> 'p1_25_complete_account_deletion'), 0, 'no function body deletes or touches diary, notes or videos (only the P1-25 account erase, draft 20261214170200)');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid='public.bjj_technique_diary_entries'::regclass and tgtype & 8 = 8), 0, 'no DELETE trigger on diary');
-- real deletes of competency, retest/assessment, drill, game plan, technique seed row
insert into user_technique_competency (user_id, technique_id, state) select 'aaaaaaaa-0000-4000-8000-00000000000a', id, 'drilled' from techniques where code='WS8';
insert into drill_sessions (user_id, technique_name, sport) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'x', 'bjj');
insert into game_plans (user_id, name, sport) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'gp', 'bjj');
select lives_ok($$insert into assessments (user_id, sport, check_kind, hip_er_l) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'bjj', 'full', 40)$$, 'fixture: A has an assessment (retest record)');
delete from user_technique_competency where user_id='aaaaaaaa-0000-4000-8000-00000000000a';
delete from assessments where user_id='aaaaaaaa-0000-4000-8000-00000000000a';
delete from drill_sessions where user_id='aaaaaaaa-0000-4000-8000-00000000000a';
delete from game_plans where user_id='aaaaaaaa-0000-4000-8000-00000000000a';
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 202, 'diary intact after deleting competency, assessment (retest), drills and game plans');
select is((select count(*)::int from bjj_technique_notes where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'note intact after the same deletes');
delete from public.users where id='aaaaaaaa-0000-4000-8000-00000000000a';
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 202, 'diary intact after deleting the public.users profile row (reset)');
-- fixture: other references to the seed rows (eligibility rows have no cascade) are cleared inside this rolled-back transaction
delete from technique_eligibility where technique_id in (select id from techniques where code in ('WE1','WS8'));
delete from techniques where code='WE1';
select is((select count(*)::int from bjj_system_nodes where user_id='aaaaaaaa-0000-4000-8000-00000000000a' and technique_code='WE1' and technique_id is null), 1, 'removing a seed technique keeps own System node (technique_id set null, code kept)');
with d as (delete from techniques where code='WS8' returning 1) select is((select count(*)::int from d), 1, 'fixture: seed technique WS8 removed');
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a' and technique_code='WS8' and technique_id is null), 202, 'diary keeps every entry after a seed technique is removed (technique_id set null, code kept)');
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a' and technique_code='WS8'), 202, 'all 202 diary entries remain after the seed technique is removed');
select is((select count(*)::int from bjj_technique_notes where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 1, 'note remains after the seed technique is removed');
delete from auth.users where id='aaaaaaaa-0000-4000-8000-00000000000a';
select is((select count(*)::int from bjj_technique_diary_entries where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'account deletion (auth.users) removes A diary');
select is((select count(*)::int from bjj_technique_notes where user_id='aaaaaaaa-0000-4000-8000-00000000000a') + (select count(*)::int from bjj_technique_videos where user_id='aaaaaaaa-0000-4000-8000-00000000000a') + (select count(*)::int from bjj_tags where user_id='aaaaaaaa-0000-4000-8000-00000000000a') + (select count(*)::int from bjj_systems where user_id='aaaaaaaa-0000-4000-8000-00000000000a'), 0, 'account deletion removes A notes, videos, tags, systems');

select * from finish();
rollback;
