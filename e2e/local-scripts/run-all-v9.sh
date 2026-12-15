#!/bin/bash
# LOCAL ONLY. Runs the whole backend + UI proof on the local stack in order. Log: e2e/logs/run-all-<time>.log. Safe to re-run.
exec 9>/workspace/bjj-e2e-local/.run.lock; flock 9   # one run at a time on the shared local stack and ports
T=$(date +%H%M%S); O=/workspace/process/bjj-technique-run-20261214/e2e; L=$O/logs/run-all-v9-$T.log
M=/workspace/bjj-technique-lib-20261214/supabase/migrations
cd /workspace/bjj-technique-lib-20261214
DB="$(grep '^LOCAL_DB_URL=' /workspace/bjj-e2e-local/.e2e.env | cut -d= -f2-)"
case "$DB" in *127.0.0.1*) ;; *) echo REFUSED; exit 2;; esac
{
echo "stamp: $(date)  head: $(git rev-parse --short HEAD)"
echo "## 1 apply-draft";  /workspace/bjj-e2e-local/apply-draft-v9.sh $M | grep -E "OK|FAIL|tags="
echo "## 2 seed";        /workspace/bjj-e2e-local/seed-local-users.sh
echo "## 3 pgTAP library"; psql "$DB" -X -q -At -f supabase/tests/bjj_technique_library.test.sql > $O/sql/bjj_technique_library.test-v9-$T.out 2>&1; echo "ok=$(grep -c '^ok' $O/sql/bjj_technique_library.test-v9-$T.out) notok=$(grep -c '^not ok' $O/sql/bjj_technique_library.test-v9-$T.out) $(grep '^1\.\.' $O/sql/bjj_technique_library.test-v9-$T.out)"
echo "## 3b pgTAP skip trigger (170150, compute-tiers upsert)"; psql "$DB" -X -q -At -f supabase/tests/bjj_eligibility_skip_excluded.test.sql > $O/sql/bjj_eligibility_skip_excluded.test-v9-$T.out 2>&1; echo "ok=$(grep -c '^ok' $O/sql/bjj_eligibility_skip_excluded.test-v9-$T.out) notok=$(grep -c '^not ok' $O/sql/bjj_eligibility_skip_excluded.test-v9-$T.out) $(grep '^1\.\.' $O/sql/bjj_eligibility_skip_excluded.test-v9-$T.out)"
echo "## 4 RLS SQL";      psql "$DB" -X -q -At -f supabase/tests/bjj_technique_library_rls_test.sql 2>&1 | grep -E "PASSED|FAIL|ERROR"
echo "## 5 recompute A";  /workspace/bjj-e2e-local/prove-eligibility-v9.sh /workspace/bjj-technique-lib-20261214/supabase/migrations > $O/sql/eligibility/prove-eligibility-v9-$T.log 2>&1; echo "exit $?"; grep -E "IDENTICAL|md5_after_revert|^1[0-9][0-9]$|we_rows_any_user" $O/sql/eligibility/prove-eligibility-v9-$T.log | tr '\n' ' '; echo
echo "## 6 recompute B";  mkdir -p $O/sql/eligibility-B; PROVE_USER=B /workspace/bjj-e2e-local/prove-eligibility-v9.sh /workspace/bjj-technique-lib-20261214/supabase/migrations > $O/sql/eligibility-B/prove-eligibility-B-v9-$T.log 2>&1; echo "exit $?"; grep -E "IDENTICAL|md5_after_revert|^1[0-9][0-9]$|we_rows_any_user" $O/sql/eligibility-B/prove-eligibility-B-v9-$T.log | tr '\n' ' '; echo
echo "## 6b compute-tiers end to end (live v62 source under Deno, local trigger)"; mkdir -p $O/sql/compute-tiers; /workspace/bjj-e2e-local/prove-compute-tiers-v9.sh > $O/sql/compute-tiers/prove-compute-tiers-run-v9-$T.log 2>&1; echo "exit $?"; grep -E "^phase[12] rows|we_rows_any_user|direct_post http=[0-9]+" -o $O/sql/compute-tiers/prove-compute-tiers-run-v9-$T.log | tr '\n' ' '; grep -E "^phase[12] rows_total=[0-9]+ we_rows=[0-9]+" -o $O/sql/compute-tiers/prove-compute-tiers-run-v9-$T.log | tr '\n' ' '; echo
echo "## 7 erase";        /workspace/bjj-e2e-local/prove-erase.sh | grep -E "OK|ok lines|log:"
echo "## 8 re-seed";      /workspace/bjj-e2e-local/seed-local-users.sh
echo "## 9 Playwright (api, ui, flagoff)"
rm -f $O/logs/page-diag.log
npx playwright test --reporter=line > $O/logs/playwright-v9-$T.log 2>&1; echo "playwright exit $?"
grep -v WebServer $O/logs/playwright-v9-$T.log | grep -E "passed|failed|flaky|did not run|skipped"
echo "get_my_profile errors logged by the app in this run: $(grep -c 'get_my_profile error' $O/logs/playwright-v9-$T.log)"
echo "blocked prod requests: $( [ -f $O/logs/blocked-prod-requests.log ] && wc -l < $O/logs/blocked-prod-requests.log || echo 0 )"
echo "log: $O/logs/playwright-v9-$T.log"
} > $L 2>&1
echo "done" >> $L
echo $L
