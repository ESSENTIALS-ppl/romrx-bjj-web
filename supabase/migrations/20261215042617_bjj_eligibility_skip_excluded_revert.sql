-- 20261214170150_bjj_eligibility_skip_excluded_revert.sql
-- DRAFT. Removes the skip trigger and its function. No user data removed.
-- Reverse order: run AFTER 20261214170100 revert (and 20261214170200 revert) and BEFORE 20261214170000 revert.
-- The exclusion list is dropped here only if recompute_user_eligibility no longer uses it (170100 reverted);
-- otherwise it is kept so recompute keeps working.
-- Note: once this trigger is gone and 170000 is still applied, compute-tiers would write GREEN rows for WE1..WE7 again.
begin;

drop trigger if exists bjj_eligibility_skip_excluded on public.technique_eligibility;
drop function if exists public.bjj_eligibility_skip_excluded();

do $$
begin
  if to_regclass('public.technique_eligibility_exclusions') is not null
     and position('technique_eligibility_exclusions' in pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure)) = 0 then
    drop table public.technique_eligibility_exclusions;
  end if;
end $$;

commit;
