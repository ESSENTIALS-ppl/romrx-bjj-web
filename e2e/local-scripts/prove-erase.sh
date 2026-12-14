#!/bin/bash
# LOCAL ONLY. Proof item 4a: P1-25 erase covers the 8 new tables. Applies the erase draft locally (idempotent: revert-if-present then apply), runs pgTAP in a rolled-back transaction.
cd /workspace/bjj-e2e-local
DB=$(grep "^LOCAL_DB_URL=" .e2e.env | cut -d= -f2-)
case "$DB" in *127.0.0.1*) ;; *) echo REFUSED; exit 2;; esac
A=$(grep "^E2E_USER_A_ID=" .e2e.env | cut -d= -f2-); B=$(grep "^E2E_USER_B_ID=" .e2e.env | cut -d= -f2-)
S=/workspace/bjj-erase-export-20261214/supabase
O=/workspace/process/bjj-technique-run-20261214/e2e/sql/erase; mkdir -p $O
L=$O/erase-$(date +%H%M%S).log
{ echo "stamp: $(date)"; sha256sum $S/migrations-unapplied/20261214170200_p1_25_erase_bjj_technique_tables*.sql $S/tests-local/bjj_erase_local.test.sql
  if psql "$DB" -XAtc "select pg_get_functiondef('public.p1_25_complete_account_deletion(uuid,text,jsonb)'::regprocedure)" | grep -q bjj_system_edges; then psql "$DB" -q -v ON_ERROR_STOP=1 -f $S/migrations-unapplied/20261214170200_p1_25_erase_bjj_technique_tables_revert.sql && echo REVERT_OK; fi
  psql "$DB" -q -v ON_ERROR_STOP=1 -f $S/migrations-unapplied/20261214170200_p1_25_erase_bjj_technique_tables.sql && echo APPLY_OK
  psql "$DB" -X -q -At -v ON_ERROR_STOP=1 -v A="$A" -v B="$B" -f $S/tests-local/bjj_erase_local.test.sql 2>&1 | grep -v "WARNING\|^$\|set_config\|^[0-9a-f-]*|[0-9a-f-]*$"
  echo "== revert round trip"; psql "$DB" -q -v ON_ERROR_STOP=1 -f $S/migrations-unapplied/20261214170200_p1_25_erase_bjj_technique_tables_revert.sql && echo REVERT_OK
  psql "$DB" -q -v ON_ERROR_STOP=1 -f $S/migrations-unapplied/20261214170200_p1_25_erase_bjj_technique_tables.sql && echo REAPPLY_OK
} 2>&1 | sed -E 's/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/<id>/g' > $L
grep -E "OK|^not ok|Looks like|^1\.\.|ERROR" $L; echo "ok lines: $(grep -c '^ok' $L)"; echo "log: $L"
