#!/bin/bash
# LOCAL ONLY. Proof item 3: do the 7 escape seed rows (no ROM thresholds) break or change public.recompute_user_eligibility?
cd /workspace/bjj-e2e-local
DB=$(grep "^LOCAL_DB_URL=" .e2e.env | cut -d= -f2-)
case "$DB" in *127.0.0.1*) ;; *) echo REFUSED; exit 2;; esac
U=${PROVE_USER:-A}   # A or B; both go through the normal path (assessment, drills, competency, recompute), never direct eligibility inserts
A=$(grep "^E2E_USER_${U}_ID=" .e2e.env | cut -d= -f2-)
MIG=$1; [ -z "$MIG" ] && MIG=/workspace/bjj-technique-lib-20261214/supabase/migrations
O=/workspace/process/bjj-technique-run-20261214/e2e/sql/eligibility; [ "$U" != "A" ] && O=$O-$U
mkdir -p $O
q(){ psql "$DB" -X -q -At -v ON_ERROR_STOP=1 -c "$1"; }
q "update public.users set sports_enabled = array['general','bjj'] where id='$A' and not ('bjj' = any(coalesce(sports_enabled, '{}')))"
# a realistic assessment for A so tiers vary (local fixture)
q "insert into public.assessments (user_id, sport, check_kind, hip_er_l, hip_er_r, hip_ir_l, hip_ir_r, shoulder_er_l, shoulder_er_r, ankle_df_l, ankle_df_r, assessed_at) select '$A', 'bjj', 'full', 40, 42, 30, 28, 80, 85, 30, 32, now() where not exists (select 1 from public.assessments where user_id='$A' and hip_ir_l = 30)"
LATEST="(select id from public.assessments where user_id='$A' order by assessed_at desc nulls last, created_at desc nulls last limit 1)"
fresh(){ q "delete from public.technique_eligibility where user_id='$A' and assessment_id=$LATEST"; }
snap(){ q "select technique_code||' '||tier||' '||coalesce((select string_agg(x, ';' order by x) from unnest(limiting_joints) x),'') from public.technique_eligibility e where user_id='$A' and assessment_id=(select id from public.assessments where user_id='$A' order by assessed_at desc nulls last, created_at desc nulls last limit 1) order by technique_code" > $1; }
echo "stamp: $(date)  user=$U  (v9: 170000, 170150, 170100)"
echo "== BEFORE: migration reverted (no WE rows)"
psql "$DB" -q -c "delete from public.bjj_technique_diary_entries; delete from public.bjj_technique_notes; delete from public.bjj_technique_videos; delete from public.bjj_tags where user_id is not null; delete from public.bjj_systems where user_id is not null; delete from public.technique_eligibility e using public.techniques t where t.id=e.technique_id and t.code like 'WE_'; delete from public.user_technique_competency c using public.techniques t where t.id=c.technique_id and t.code like 'WE_';"
[ "$(q "select position('technique_eligibility_exclusions' in pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure))")" != "0" ] && psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql && echo companion_revert_ok
[ "$(q "select count(*) from pg_trigger where tgname='bjj_eligibility_skip_excluded'")" = "1" ] && psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170150_bjj_eligibility_skip_excluded_revert.sql && echo skip_revert_ok
q "drop table if exists public.technique_eligibility_exclusions"
[ -n "$(q "select to_regclass('public.bjj_technique_diary_entries')")" ] && psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170000_bjj_technique_library_revert.sql && echo revert_ok
fresh
q "select public.recompute_user_eligibility('$A')::text" | sed -E 's/[0-9a-f-]{36}/<id>/g'
snap $O/before.txt; wc -l < $O/before.txt
echo "== AFTER: migration applied, A logs escapes (drills + competency on WE1..WE7)"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170000_bjj_technique_library.sql && echo apply_ok
q "insert into public.drill_sessions (user_id, technique_name, category, sport, drilled_at) select '$A', name, category, 'bjj', now() from public.techniques where code like 'WE_'"
q "insert into public.user_technique_competency (user_id, technique_id, state) select '$A', id, 'learning' from public.techniques where code like 'WE_' on conflict do nothing"
fresh
q "select public.recompute_user_eligibility('$A')::text" | sed -E 's/[0-9a-f-]{36}/<id>/g'
snap $O/after.txt; wc -l < $O/after.txt
echo "== diff before -> after (lines starting > are new or changed)"
diff $O/before.txt $O/after.txt
echo "== WE rows in after:"; grep -c '^WE' $O/after.txt
q "select 'competency_rows_WE='||count(*) from public.user_technique_competency c join public.techniques t on t.id=c.technique_id where c.user_id='$A' and t.code like 'WE_'"

echo "== AFTER150: 20261214170150 applied alone (skip trigger), fresh recompute; the WE rows written above are cleared first (on prod 170150 goes right after 170000, so there are none)"
q "delete from public.technique_eligibility e using public.techniques t where t.id=e.technique_id and t.code like 'WE_'"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170150_bjj_eligibility_skip_excluded.sql && echo skip_apply_ok
fresh
q "select public.recompute_user_eligibility('$A')::text" | sed -E 's/[0-9a-f-]{36}/<id>/g'
snap $O/after-skip.txt; wc -l < $O/after-skip.txt
echo "== diff before -> after-skip (empty = identical eligibility, trigger alone)"
diff $O/before.txt $O/after-skip.txt && echo IDENTICAL_SKIP_ONLY
echo "== AFTER2: companion 20261214170100 applied (escapes excluded), fresh recompute"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility.sql && echo companion_apply_ok
fresh
q "select public.recompute_user_eligibility('$A')::text" | sed -E 's/[0-9a-f-]{36}/<id>/g'
snap $O/after-excluded.txt; wc -l < $O/after-excluded.txt
echo "== diff before -> after-excluded (empty = identical eligibility)"
diff $O/before.txt $O/after-excluded.txt && echo IDENTICAL
q "select 'md5_after_companion='||md5(pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure))"
echo "== revert round trip: companion revert restores the original function"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql && echo companion_revert_ok
q "select 'md5_after_revert='||md5(pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure))"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility.sql && echo companion_reapply_ok
q "delete from public.drill_sessions where user_id='$A' and technique_name in (select name from public.techniques where code like 'WE_')"
q "select 'skip_trigger_present='||count(*) from pg_trigger where tgname='bjj_eligibility_skip_excluded'"
q "select 'we_rows_any_user='||count(*) from public.technique_eligibility e join public.techniques t on t.id=e.technique_id where t.code like 'WE_'"
