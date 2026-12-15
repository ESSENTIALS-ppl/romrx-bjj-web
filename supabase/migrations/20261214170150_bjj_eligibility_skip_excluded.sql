-- 20261214170150_bjj_eligibility_skip_excluded.sql
-- DRAFT. NOT APPLIED. Apply right after 20261214170000_bjj_technique_library.sql and BEFORE 20261214170100, through MCP apply_migration only, after Jim's yes. Never db push.
-- Why: on prod, every new assessment fires trigger "assessments" (AFTER INSERT on public.assessments), which posts the row
-- to the edge function compute-tiers. compute-tiers reads EVERY technique with sport = 'bjj' and upserts one
-- technique_eligibility row per technique. The 7 new escape rows (WE1..WE7) have no ROM thresholds, so compute-tiers
-- would rate them GREEN and the live app would list 7 extra techniques in My Game. 20261214170100 only fixes the SQL
-- function recompute_user_eligibility, not compute-tiers (and the Settings belt change, which also calls compute-tiers).
-- What: the exclusion list (moved here from 170100, which now only adds rows if missing), and a BEFORE INSERT OR UPDATE
-- trigger on public.technique_eligibility that silently skips (RETURN NULL) any row whose technique is excluded.
-- An upsert (INSERT ... ON CONFLICT DO UPDATE) of an excluded row is skipped quietly: no error, no row, no update.
-- Every other row is written exactly as before. No edge function change, no app change.
begin;

do $$
begin
  if (select count(*) from public.techniques where sport = 'bjj' and code in ('WE1','WE2','WE3','WE4','WE5','WE6','WE7')) <> 7 then
    raise exception 'apply 20261214170000 first: the 7 escape rows are missing, nothing applied';
  end if;
end $$;

create table if not exists public.technique_eligibility_exclusions (
  technique_id uuid primary key references public.techniques(id) on delete cascade,
  reason       text not null check (char_length(reason) between 1 and 200),
  created_at   timestamptz not null default now()
);
alter table public.technique_eligibility_exclusions enable row level security;
revoke all on public.technique_eligibility_exclusions from anon, authenticated;
-- no policies: only SECURITY DEFINER functions (owner) read it

insert into public.technique_eligibility_exclusions (technique_id, reason)
select id, 'bjj library-only escape row, no ROM thresholds' from public.techniques
where sport = 'bjj' and code in ('WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7')
on conflict (technique_id) do nothing;

do $$
begin
  if (select count(*) from public.technique_eligibility_exclusions) <> 7 then raise exception 'expected 7 excluded escape rows'; end if;
end $$;

create or replace function public.bjj_eligibility_skip_excluded() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- if the exclusion list is ever dropped, write every row as before (never block eligibility writes)
  if to_regclass('public.technique_eligibility_exclusions') is null then
    return new;
  end if;
  if exists (select 1 from public.technique_eligibility_exclusions x where x.technique_id = new.technique_id) then
    return null;  -- skip this row quietly
  end if;
  return new;
end $$;
revoke all on function public.bjj_eligibility_skip_excluded() from public, anon, authenticated;

drop trigger if exists bjj_eligibility_skip_excluded on public.technique_eligibility;
create trigger bjj_eligibility_skip_excluded
  before insert or update on public.technique_eligibility
  for each row execute function public.bjj_eligibility_skip_excluded();

do $$
begin
  if exists (select 1 from public.technique_eligibility e join public.technique_eligibility_exclusions x on x.technique_id = e.technique_id) then
    raise exception 'excluded techniques already have eligibility rows: stop and check, nothing applied';
  end if;
end $$;

commit;
