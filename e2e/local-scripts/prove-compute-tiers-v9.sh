#!/bin/bash
# LOCAL ONLY. End to end: the LIVE compute-tiers source (v62, read-only via get_edge_function) runs under Deno on this box
# against the LOCAL stack; the local "assessments" trigger posts to it exactly as on prod (pg_net, same body).
# Phase 1 without 170150 (bug: WE rows written), phase 2 with 170150 (0 WE rows, all others written).
cd /workspace/bjj-e2e-local
DB=$(grep "^LOCAL_DB_URL=" .e2e.env | cut -d= -f2-)
case "$DB" in *127.0.0.1*) ;; *) echo REFUSED; exit 2;; esac
MIG=$1; [ -z "$MIG" ] && MIG=/workspace/bjj-technique-lib-20261214/supabase/migrations
A=$(grep "^E2E_USER_A_ID=" .e2e.env | cut -d= -f2-)
FN=/workspace/bjj-e2e-local/live-compute-tiers-v62
q(){ psql "$DB" -X -q -At -v ON_ERROR_STOP=1 -c "$1"; }
echo "stamp: $(date)"
q "select 'trigger_url='||substring(pg_get_functiondef('public.tg_assessments_compute_tiers'::regproc) from 'url := ''([^'']+)''')"
ps -eo pid=,comm=,args= | awk '$2=="deno" && /live-compute-tiers-v62|source\/index.ts/ {print $1}' | xargs -r kill 2>/dev/null; sleep 1
( export SUPABASE_URL=http://127.0.0.1:54321; export SUPABASE_SERVICE_ROLE_KEY="$(grep '^SERVICE_ROLE_KEY=' .local-env.raw | cut -d= -f2- | tr -d '"')"; export SUPABASE_ANON_KEY="$(grep '^ANON_KEY=' .local-env.raw | cut -d= -f2- | tr -d '"')"
  cd $FN && nohup deno run --allow-net --allow-env --allow-read source/index.ts > /tmp/compute-tiers-local.log 2>&1 & echo $! > /tmp/ct-deno.pid )
for i in $(seq 1 60); do curl -s -o /dev/null -m 2 http://127.0.0.1:8000/ && break; sleep 1; done
echo "deno up: $(curl -s -o /dev/null -w '%{http_code}' -m 3 -X OPTIONS http://127.0.0.1:8000/compute-tiers)"
run(){  # $1 label: insert one assessment for A, wait for compute-tiers to write rows through the trigger
  local AID=$(q "insert into public.assessments (user_id, sport, check_kind, hip_er_l, hip_er_r, hip_ir_l, hip_ir_r, shoulder_er_l, shoulder_er_r, ankle_df_l, ankle_df_r, assessed_at) values ('$A','bjj','full',40,42,30,28,80,85,30,32, now()) returning id" | head -1)
  local n=0; for i in $(seq 1 40); do n=$(q "select count(*) from public.technique_eligibility where assessment_id='$AID'"); [ "$n" -gt 0 ] && break; sleep 1; done; sleep 2
  echo "$1 rows_total=$(q "select count(*) from public.technique_eligibility where assessment_id='$AID'") we_rows=$(q "select count(*) from public.technique_eligibility e join public.techniques t on t.id=e.technique_id where e.assessment_id='$AID' and t.code like 'WE_'") bjj_techniques=$(q "select count(*) from public.techniques where sport='bjj'") tiers=$(q "select string_agg(tier||':'||c, ',' order by tier) from (select tier, count(*) c from public.technique_eligibility where assessment_id='$AID' group by tier) x")"
  q "select '$1 http_status='||coalesce(status_code::text,'none')||' body='||left(regexp_replace(coalesce(content,error_msg,''),'\s+',' ','g'),220) from net._http_response order by created desc limit 1"
}
echo "== phase 1: 170000 + 170100 + 170200 applied, 170150 NOT applied (what the v8 plan would have shipped)"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql && echo companion_revert_ok
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170150_bjj_eligibility_skip_excluded_revert.sql && echo skip_revert_ok
q "drop table if exists public.technique_eligibility_exclusions"
psql "$DB" -q -v ON_ERROR_STOP=1 -f /workspace/bjj-technique-lib-20261214/supabase/migrations/20261214170100_bjj_escapes_excluded_from_eligibility.sql 2>/dev/null; true
q "select 'phase1 skip_trigger='||count(*) from pg_trigger where tgname='bjj_eligibility_skip_excluded'"
run phase1
echo "== clear the WE rows phase 1 wrote (local), then apply 170150 the v9 way: revert 170100, apply 170150, apply 170100"
q "delete from public.technique_eligibility e using public.techniques t where t.id=e.technique_id and t.code like 'WE_'"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql && echo companion_revert_ok
q "drop table if exists public.technique_eligibility_exclusions"
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170150_bjj_eligibility_skip_excluded.sql && echo skip_apply_ok
psql "$DB" -q -v ON_ERROR_STOP=1 -f $MIG/20261214170100_bjj_escapes_excluded_from_eligibility.sql && echo companion_apply_ok
echo "== phase 2: 170000 + 170150 + 170100 + 170200 (v9)"
run phase2
q "select 'we_rows_any_user='||count(*) from public.technique_eligibility e join public.techniques t on t.id=e.technique_id where t.code like 'WE_'"
echo "== Settings belt-change path: direct POST to compute-tiers with the assessment record (same as supabase.functions.invoke)"
REC=$(q "select row_to_json(a) from public.assessments a where user_id='$A' order by created_at desc limit 1")
echo "direct_post http=$(curl -s -o /tmp/ct-direct.json -w '%{http_code}' -m 30 -X POST http://127.0.0.1:8000/compute-tiers -H 'Content-Type: application/json' -d "{\"record\": $REC}") body=$(head -c 220 /tmp/ct-direct.json)"
q "select 'after_direct we_rows_any_user='||count(*) from public.technique_eligibility e join public.techniques t on t.id=e.technique_id where t.code like 'WE_'"
ps -eo pid=,comm=,args= | awk '$2=="deno" && /live-compute-tiers-v62|source\/index.ts/ {print $1}' | xargs -r kill 2>/dev/null; sleep 1; echo "deno stopped: $(ps -eo comm= | grep -c '^deno$') deno processes left"
grep -ciE "uncaught|AddrInUse|error:" /tmp/compute-tiers-local.log | sed 's/^/deno_log_error_lines=/'
