-- pgTAP: 20261214170150 skip trigger on public.technique_eligibility, LOCAL stack only.
-- Proves the exact compute-tiers write (live v62: supabase-js .upsert(rows, { onConflict: "user_id,assessment_id,technique_id" })
-- over PostgREST as service_role, one row per bjj technique) writes 0 WE rows, never errors, and writes every other row as before.
-- The upsert below is the SQL PostgREST runs for that call: INSERT ... SELECT FROM json_populate_recordset ... ON CONFLICT (...) DO UPDATE.
-- Everything runs in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, aud, role, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values ('cccccccc-0000-4000-8000-00000000000c', 'sqltest-c@example.test', 'authenticated', 'authenticated', '{}', '{}', now(), now());
insert into public.users (id) select 'cccccccc-0000-4000-8000-00000000000c' where not exists (select 1 from public.users where id = 'cccccccc-0000-4000-8000-00000000000c');
update public.users set sports_enabled = array['general','bjj'] where id = 'cccccccc-0000-4000-8000-00000000000c';
insert into public.assessments (id, user_id, sport, check_kind, hip_er_l, hip_er_r, hip_ir_l, hip_ir_r, shoulder_er_l, shoulder_er_r, ankle_df_l, ankle_df_r, assessed_at)
values ('cccccccc-1111-4000-8000-00000000000c', 'cccccccc-0000-4000-8000-00000000000c', 'bjj', 'full', 40, 42, 30, 28, 80, 85, 30, 32, now());

-- 1. trigger and list are in place
select has_trigger('public', 'technique_eligibility', 'bjj_eligibility_skip_excluded', 'skip trigger exists on technique_eligibility');
select is((select tgtype & 2 = 2 and tgtype & 4 = 4 and tgtype & 16 = 16 from pg_trigger where tgname = 'bjj_eligibility_skip_excluded'), true, 'trigger is BEFORE, fires on INSERT and UPDATE');
select is((select prosecdef from pg_proc where proname = 'bjj_eligibility_skip_excluded'), true, 'trigger function is SECURITY DEFINER');
select is((select count(*)::int from technique_eligibility_exclusions x join techniques t on t.id = x.technique_id where t.sport = 'bjj' and t.code ~ '^WE[1-7]$'), 7, 'exclusion list holds exactly WE1..WE7');
select is((select count(*)::int from technique_eligibility_exclusions), 7, 'exclusion list holds nothing else');
select is(has_function_privilege('anon', 'public.bjj_eligibility_skip_excluded()', 'execute') or has_function_privilege('authenticated', 'public.bjj_eligibility_skip_excluded()', 'execute'), false, 'anon and authenticated cannot call the trigger function');

-- 2. the compute-tiers upsert, as service_role, every bjj technique (rows shaped like compute-tiers builds them)
create temp table ct_rows on commit drop as
select 'cccccccc-0000-4000-8000-00000000000c'::uuid as user_id, null::uuid as athlete_id, 'cccccccc-1111-4000-8000-00000000000c'::uuid as assessment_id,
       t.id as technique_id, t.code as technique_code, 'bjj'::text as sport, 'GREEN'::text as tier, array[]::text[] as limiting_joints, now() as computed_at
from techniques t where t.sport = 'bjj';
grant select on ct_rows to service_role;
select ok((select count(*) from ct_rows where technique_code ~ '^WE[1-7]$') = 7, 'the batch compute-tiers would send includes the 7 escape rows');

set local role service_role;
select lives_ok($$
  insert into public.technique_eligibility (user_id, athlete_id, assessment_id, technique_id, technique_code, sport, tier, limiting_joints, computed_at)
  select user_id, athlete_id, assessment_id, technique_id, technique_code, sport, tier, limiting_joints, computed_at
  from json_populate_recordset(null::public.technique_eligibility, (select json_agg(r) from ct_rows r)) _
  on conflict (user_id, assessment_id, technique_id) do update set
    athlete_id = excluded.athlete_id, technique_code = excluded.technique_code, sport = excluded.sport, tier = excluded.tier,
    limiting_joints = excluded.limiting_joints, computed_at = excluded.computed_at
$$, 'compute-tiers upsert (first write) runs without error');
reset role;
select is((select count(*)::int from technique_eligibility e join techniques t on t.id = e.technique_id where e.assessment_id = 'cccccccc-1111-4000-8000-00000000000c' and t.code ~ '^WE[1-7]$'), 0, 'first write: 0 WE rows written');
select is((select count(*)::int from technique_eligibility where assessment_id = 'cccccccc-1111-4000-8000-00000000000c'), (select count(*)::int - 7 from techniques where sport = 'bjj'), 'first write: every non-escape technique written');
select is((select count(*)::int from technique_eligibility where assessment_id = 'cccccccc-1111-4000-8000-00000000000c' and tier = 'GREEN'), (select count(*)::int - 7 from techniques where sport = 'bjj'), 'first write: values stored as sent');

-- 3. second write hits ON CONFLICT DO UPDATE (compute-tiers re-run, e.g. Settings belt change)
update ct_rows set tier = 'YELLOW', limiting_joints = array['hip_ir:30 vs min 35'];
set local role service_role;
select lives_ok($$
  insert into public.technique_eligibility (user_id, athlete_id, assessment_id, technique_id, technique_code, sport, tier, limiting_joints, computed_at)
  select user_id, athlete_id, assessment_id, technique_id, technique_code, sport, tier, limiting_joints, computed_at
  from json_populate_recordset(null::public.technique_eligibility, (select json_agg(r) from ct_rows r)) _
  on conflict (user_id, assessment_id, technique_id) do update set
    athlete_id = excluded.athlete_id, technique_code = excluded.technique_code, sport = excluded.sport, tier = excluded.tier,
    limiting_joints = excluded.limiting_joints, computed_at = excluded.computed_at
$$, 'compute-tiers upsert (conflict path) runs without error');
reset role;
select is((select count(*)::int from technique_eligibility where assessment_id = 'cccccccc-1111-4000-8000-00000000000c' and tier = 'YELLOW'), (select count(*)::int - 7 from techniques where sport = 'bjj'), 'conflict path: every non-escape row updated');
select is((select count(*)::int from technique_eligibility e join techniques t on t.id = e.technique_id where e.assessment_id = 'cccccccc-1111-4000-8000-00000000000c' and t.code ~ '^WE[1-7]$'), 0, 'conflict path: still 0 WE rows');

-- 4. single-row insert and update into an escape technique are skipped quietly
select lives_ok($$ insert into public.technique_eligibility (user_id, assessment_id, technique_id, technique_code, sport, tier)
  select 'cccccccc-0000-4000-8000-00000000000c', 'cccccccc-1111-4000-8000-00000000000c', id, code, 'bjj', 'GREEN' from techniques where code = 'WE1' $$, 'single WE insert: no error');
select is((select count(*)::int from technique_eligibility e join techniques t on t.id = e.technique_id where t.code = 'WE1' and e.assessment_id = 'cccccccc-1111-4000-8000-00000000000c'), 0, 'single WE insert: no row');
select lives_ok($$ update public.technique_eligibility set technique_id = (select id from techniques where code = 'WE2')
  where id = (select id from public.technique_eligibility where assessment_id = 'cccccccc-1111-4000-8000-00000000000c' order by technique_code limit 1) $$, 'update onto a WE technique: no error');
select is((select count(*)::int from technique_eligibility e join techniques t on t.id = e.technique_id where t.code = 'WE2'), 0, 'update onto a WE technique: skipped, row unchanged');

-- 5. the SQL recompute path writes 0 WE rows too
select lives_ok($$ select public.recompute_user_eligibility('cccccccc-0000-4000-8000-00000000000c') $$, 'recompute_user_eligibility runs');
select is((select count(*)::int from technique_eligibility e join techniques t on t.id = e.technique_id where e.user_id = 'cccccccc-0000-4000-8000-00000000000c' and t.code ~ '^WE[1-7]$'), 0, 'recompute: 0 WE rows');

-- 6. nothing in the whole table points at an escape technique
select is((select count(*)::int from technique_eligibility e join technique_eligibility_exclusions x on x.technique_id = e.technique_id), 0, 'no eligibility row anywhere for an excluded technique');

select * from finish();
rollback;
