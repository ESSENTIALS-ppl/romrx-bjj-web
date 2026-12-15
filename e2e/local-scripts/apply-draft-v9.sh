#!/bin/bash
# Apply the draft +BJJ migration to the LOCAL stack only. Refuses any non-local DB URL.
cd /workspace/bjj-e2e-local
DB=$(grep "^DB_URL=" .local-env.raw | cut -d= -f2- | tr -d '"')
case "$DB" in *127.0.0.1*|*localhost*) ;; *) echo "REFUSED: DB URL is not local"; exit 2;; esac
SRC="$1"; [ -z "$SRC" ] && SRC=/workspace/bjj-technique-lib-20261214/supabase/migrations
M=$SRC/20261214170000_bjj_technique_library.sql; R=$SRC/20261214170000_bjj_technique_library_revert.sql
M15=$SRC/20261214170150_bjj_eligibility_skip_excluded.sql; R15=$SRC/20261214170150_bjj_eligibility_skip_excluded_revert.sql
M2=$SRC/20261214170100_bjj_escapes_excluded_from_eligibility.sql; R2=$SRC/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql
E3=/workspace/bjj-erase-export-20261214/supabase/migrations-unapplied; M3=$E3/20261214170200_p1_25_erase_bjj_technique_tables.sql; R3=$E3/20261214170200_p1_25_erase_bjj_technique_tables_revert.sql
L=/workspace/process/bjj-technique-run-20261214/e2e/logs/migration-apply-v9-$(date +%H%M%S).log
{ echo "stamp: $(date)"; sha256sum "$M" "$R" "$M15" "$R15" "$M2" "$R2" "$M3" "$R3" 2>/dev/null
  # LOCAL harness only: the prod schema copy has trigger "assessments" posting to the PROD compute-tiers URL (DNS fails in
  # the container, so nothing ever reached prod). Point it at the local compute-tiers runner instead (host port 8000).
  psql "$DB" -qAtc "select 1 from pg_proc where proname='tg_assessments_compute_tiers'" | grep -q 1 && psql "$DB" -q -v ON_ERROR_STOP=1 -c "do \$x\$ declare d text := pg_get_functiondef('public.tg_assessments_compute_tiers'::regproc); begin if position('cqzvqzwwevnflinxgnpp' in d) > 0 then execute replace(d, 'https://cqzvqzwwevnflinxgnpp.supabase.co/functions/v1/compute-tiers', 'http://172.23.0.1:8000/compute-tiers'); end if; end \$x\$;" && echo LOCAL_TRIGGER_URL_OK
  if [ -f "$R3" ] && psql "$DB" -XAtc "select pg_get_functiondef('public.p1_25_complete_account_deletion(uuid,text,jsonb)'::regprocedure)" | grep -q bjj_system_edges; then psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R3" && echo REVERT_ERASE_OK || echo REVERT_ERASE_FAIL; fi
  if [ -f "$M2" ] && psql "$DB" -tAc "select position('technique_eligibility_exclusions' in pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure))" | grep -qv '^0$'; then psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R2" && echo REVERT_COMPANION_OK || echo REVERT_COMPANION_FAIL; fi
  if psql "$DB" -tAc "select count(*) from pg_trigger where tgname='bjj_eligibility_skip_excluded'" | grep -q '^1$'; then psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R15" && echo REVERT_SKIP_OK || echo REVERT_SKIP_FAIL; fi
  psql "$DB" -qc "drop table if exists public.technique_eligibility_exclusions"   # local leftovers from older runs
  psql "$DB" -qc "delete from public.technique_eligibility e using public.techniques t where t.id=e.technique_id and t.code like 'WE_';" 2>/dev/null
  if psql "$DB" -tAc "select to_regclass('public.bjj_technique_diary_entries')" | grep -q bjj; then
    echo "== clear local test rows then revert existing (local)"; psql "$DB" -qc "delete from public.bjj_technique_diary_entries; delete from public.bjj_technique_notes; delete from public.bjj_technique_videos; delete from public.bjj_tags where user_id is not null; delete from public.bjj_systems where user_id is not null; delete from public.user_technique_competency c using public.techniques t where t.id=c.technique_id and t.code like 'WE_';"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R" && echo REVERT0_OK || echo REVERT0_FAIL
  fi
  echo "== apply 1"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M" && echo APPLY1_OK || echo APPLY1_FAIL
  echo "== revert (no user data)"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R" && echo REVERT2_OK || echo REVERT2_FAIL
  echo "== apply 2"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M" && echo APPLY2_OK || echo APPLY2_FAIL
  echo "== skip trigger apply (170150)"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M15" && echo APPLY_SKIP_OK || echo APPLY_SKIP_FAIL
  if [ -f "$M2" ]; then echo "== companion apply"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M2" && echo APPLY_COMPANION_OK || echo APPLY_COMPANION_FAIL; fi
  if [ -f "$M3" ]; then echo "== erase draft apply"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M3" && echo APPLY_ERASE_OK || echo APPLY_ERASE_FAIL; fi
  psql "$DB" -qc "notify pgrst, 'reload schema'"
  psql "$DB" -Atc "select 'tags='||(select count(*) from bjj_tags)||' links='||(select count(*) from bjj_technique_tags)||' systems='||(select count(*) from bjj_systems)||' nodes='||(select count(*) from bjj_system_nodes)||' edges='||(select count(*) from bjj_system_edges)||' WE='||(select count(*) from techniques where code like 'WE_')"
} > "$L" 2>&1
grep -E "OK|FAIL|ERROR|tags=|bjj_technique_library" "$L"; echo "log: $L"
