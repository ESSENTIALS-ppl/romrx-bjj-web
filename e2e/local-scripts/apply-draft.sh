#!/bin/bash
# Apply the draft +BJJ migration to the LOCAL stack only. Refuses any non-local DB URL.
cd /workspace/bjj-e2e-local
DB=$(grep "^DB_URL=" .local-env.raw | cut -d= -f2- | tr -d '"')
case "$DB" in *127.0.0.1*|*localhost*) ;; *) echo "REFUSED: DB URL is not local"; exit 2;; esac
SRC="$1"; [ -z "$SRC" ] && SRC=/workspace/bjj-technique-lib-20261214/supabase/migrations
M=$SRC/20261214170000_bjj_technique_library.sql; R=$SRC/20261214170000_bjj_technique_library_revert.sql
M2=$SRC/20261214170100_bjj_escapes_excluded_from_eligibility.sql; R2=$SRC/20261214170100_bjj_escapes_excluded_from_eligibility_revert.sql
E3=/workspace/bjj-erase-export-20261214/supabase/migrations-unapplied; M3=$E3/20261214170200_p1_25_erase_bjj_technique_tables.sql; R3=$E3/20261214170200_p1_25_erase_bjj_technique_tables_revert.sql
L=/workspace/process/bjj-technique-run-20261214/e2e/logs/migration-apply-$(date +%H%M%S).log
{ echo "stamp: $(date)"; sha256sum "$M" "$R" "$M2" "$R2" "$M3" "$R3" 2>/dev/null
  if [ -f "$R3" ] && psql "$DB" -XAtc "select pg_get_functiondef('public.p1_25_complete_account_deletion(uuid,text,jsonb)'::regprocedure)" | grep -q bjj_system_edges; then psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R3" && echo REVERT_ERASE_OK || echo REVERT_ERASE_FAIL; fi
  if [ -f "$M2" ] && psql "$DB" -tAc "select to_regclass('public.technique_eligibility_exclusions')" | grep -q excl; then psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R2" && echo REVERT_COMPANION_OK || echo REVERT_COMPANION_FAIL; fi
  psql "$DB" -qc "delete from public.technique_eligibility e using public.techniques t where t.id=e.technique_id and t.code like 'WE_';" 2>/dev/null
  if psql "$DB" -tAc "select to_regclass('public.bjj_technique_diary_entries')" | grep -q bjj; then
    echo "== clear local test rows then revert existing (local)"; psql "$DB" -qc "delete from public.bjj_technique_diary_entries; delete from public.bjj_technique_notes; delete from public.bjj_technique_videos; delete from public.bjj_tags where user_id is not null; delete from public.bjj_systems where user_id is not null; delete from public.user_technique_competency c using public.techniques t where t.id=c.technique_id and t.code like 'WE_';"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R" && echo REVERT0_OK || echo REVERT0_FAIL
  fi
  echo "== apply 1"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M" && echo APPLY1_OK || echo APPLY1_FAIL
  echo "== revert (no user data)"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$R" && echo REVERT2_OK || echo REVERT2_FAIL
  echo "== apply 2"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M" && echo APPLY2_OK || echo APPLY2_FAIL
  if [ -f "$M2" ]; then echo "== companion apply"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M2" && echo APPLY_COMPANION_OK || echo APPLY_COMPANION_FAIL; fi
  if [ -f "$M3" ]; then echo "== erase draft apply"; psql "$DB" -v ON_ERROR_STOP=1 -q -f "$M3" && echo APPLY_ERASE_OK || echo APPLY_ERASE_FAIL; fi
  psql "$DB" -qc "notify pgrst, 'reload schema'"
  psql "$DB" -Atc "select 'tags='||(select count(*) from bjj_tags)||' links='||(select count(*) from bjj_technique_tags)||' systems='||(select count(*) from bjj_systems)||' nodes='||(select count(*) from bjj_system_nodes)||' edges='||(select count(*) from bjj_system_edges)||' WE='||(select count(*) from techniques where code like 'WE_')"
} > "$L" 2>&1
grep -E "OK|FAIL|ERROR|tags=|bjj_technique_library" "$L"; echo "log: $L"
