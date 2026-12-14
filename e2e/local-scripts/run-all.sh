#!/bin/bash
# LOCAL ONLY. Runs the whole backend + UI proof on the local stack in order. Log: e2e/logs/run-all-<time>.log. Safe to re-run.
exec 9>/workspace/bjj-e2e-local/.run.lock; flock 9   # one run at a time on the shared local stack and ports
T=$(date +%H%M%S); O=/workspace/process/bjj-technique-run-20261214/e2e; L=$O/logs/run-all-$T.log
M=/workspace/bjj-technique-e2e-20261214/supabase/migrations
cd /workspace/bjj-technique-e2e-20261214
DB="$(grep '^LOCAL_DB_URL=' /workspace/bjj-e2e-local/.e2e.env | cut -d= -f2-)"
case "$DB" in *127.0.0.1*) ;; *) echo REFUSED; exit 2;; esac
{
echo "stamp: $(date)  head: $(git rev-parse --short HEAD)"
echo "## 1 apply-draft";  /workspace/bjj-e2e-local/apply-draft.sh $M | grep -E "OK|FAIL|tags="
echo "## 2 seed";        /workspace/bjj-e2e-local/seed-local-users.sh
echo "## 3 pgTAP library"; psql "$DB" -X -q -At -f supabase/tests/bjj_technique_library.test.sql > $O/sql/bjj_technique_library.test-all-$T.out 2>&1; echo "ok=$(grep -c '^ok' $O/sql/bjj_technique_library.test-all-$T.out) notok=$(grep -c '^not ok' $O/sql/bjj_technique_library.test-all-$T.out) $(grep '^1\.\.' $O/sql/bjj_technique_library.test-all-$T.out)"
echo "## 4 RLS SQL";      psql "$DB" -X -q -At -f supabase/tests/bjj_technique_library_rls_test.sql 2>&1 | grep -E "PASSED|FAIL|ERROR"
echo "## 5 recompute A";  /workspace/bjj-e2e-local/prove-eligibility.sh > $O/sql/eligibility/prove-eligibility-all-$T.log 2>&1; echo "exit $?"; grep -E "IDENTICAL|md5_after_revert|^1[0-9][0-9]$" $O/sql/eligibility/prove-eligibility-all-$T.log | tr '\n' ' '; echo
echo "## 6 recompute B";  mkdir -p $O/sql/eligibility-B; PROVE_USER=B /workspace/bjj-e2e-local/prove-eligibility.sh > $O/sql/eligibility-B/prove-eligibility-B-all-$T.log 2>&1; echo "exit $?"; grep -E "IDENTICAL|md5_after_revert|^1[0-9][0-9]$" $O/sql/eligibility-B/prove-eligibility-B-all-$T.log | tr '\n' ' '; echo
echo "## 7 erase";        /workspace/bjj-e2e-local/prove-erase.sh | grep -E "OK|ok lines|log:"
echo "## 8 re-seed";      /workspace/bjj-e2e-local/seed-local-users.sh
echo "## 9 Playwright (api, ui, flagoff)"
rm -f $O/logs/page-diag.log
npx playwright test --reporter=line > $O/logs/playwright-all-$T.log 2>&1; echo "playwright exit $?"
grep -v WebServer $O/logs/playwright-all-$T.log | grep -E "passed|failed|flaky|did not run|skipped"
echo "get_my_profile errors logged by the app in this run: $(grep -c 'get_my_profile error' $O/logs/playwright-all-$T.log)"
echo "blocked prod requests: $( [ -f $O/logs/blocked-prod-requests.log ] && wc -l < $O/logs/blocked-prod-requests.log || echo 0 )"
echo "log: $O/logs/playwright-all-$T.log"
} > $L 2>&1
echo "done" >> $L
echo $L
