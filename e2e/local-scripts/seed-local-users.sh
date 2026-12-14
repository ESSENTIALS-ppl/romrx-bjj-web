#!/bin/bash
# LOCAL ONLY: give the 2 local test users (A, B) Base active + a bjj entitlement so the dashboard opens. Never prod.
cd /workspace/bjj-e2e-local
DB=$(grep "^LOCAL_DB_URL=" .e2e.env | cut -d= -f2-)
case "$DB" in *127.0.0.1*|*localhost*) ;; *) echo REFUSED; exit 2;; esac
A=$(grep "^E2E_USER_A_ID=" .e2e.env | cut -d= -f2-); B=$(grep "^E2E_USER_B_ID=" .e2e.env | cut -d= -f2-)
psql "$DB" -q -v ON_ERROR_STOP=1 <<SQL
update public.users set base_status='active' where id in ('$A','$B');
insert into public.sport_entitlements (user_id, sport, status, granted_at) select u, 'bjj', 'active', now() from unnest(array['$A','$B']::uuid[]) u where not exists (select 1 from public.sport_entitlements e where e.user_id=u and e.sport='bjj');
insert into public.assessments (user_id, sport, check_kind, hip_er_l) select u, 'bjj', 'full', 45 from unnest(array['$A','$B']::uuid[]) u where not exists (select 1 from public.assessments a where a.user_id = u);
insert into public.technique_eligibility (user_id, assessment_id, technique_id, technique_code, tier, sport, computed_at)
select u, (select a.id from public.assessments a where a.user_id = u order by a.created_at limit 1), t.id, t.code, 'GREEN', 'bjj', now() from unnest(array['$A','$B']::uuid[]) u cross join public.techniques t
where t.sport = 'bjj' and t.code !~ '^WE[0-9] (select 1 from public.technique_eligibility e where e.user_id = u and e.technique_id = t.id);
SQL
psql "$DB" -Atc "select count(*) from public.sport_entitlements where user_id in ('$A','$B')"
 and not exists (select 1 from public.technique_eligibility e where e.user_id = u and e.technique_id = t.id);
SQL
psql "$DB" -Atc "select count(*) from public.sport_entitlements where user_id in ('$A','$B')"
