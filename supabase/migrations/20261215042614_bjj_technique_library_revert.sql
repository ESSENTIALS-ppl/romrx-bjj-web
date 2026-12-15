-- 20261214170000_bjj_technique_library_revert.sql
-- DRAFT. Reverts 20261214170000_bjj_technique_library.sql exactly.
-- SAFETY: refuses to run if ANY user has saved a note, diary entry, video link, private tag or own System,
-- because dropping the tables would delete their data. Jim decides that case separately.
begin;

do $$
begin
  if exists (select 1 from public.bjj_technique_diary_entries)
     or exists (select 1 from public.bjj_technique_notes)
     or exists (select 1 from public.bjj_technique_videos)
     or exists (select 1 from public.bjj_tags where user_id is not null)
     or exists (select 1 from public.bjj_systems where user_id is not null) then
    raise exception 'user data exists in +BJJ technique tables: revert refused, nothing changed';
  end if;
  if exists (select 1 from public.user_technique_competency c join public.techniques t on t.id = c.technique_id
             where t.code in ('WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7')) then
    raise exception 'competency rows reference the new escape techniques: revert refused, nothing changed';
  end if;
end $$;

drop table public.bjj_system_edges;
drop table public.bjj_system_nodes;
drop table public.bjj_systems;
drop table public.bjj_technique_videos;
drop table public.bjj_technique_diary_entries;
drop table public.bjj_technique_notes;
drop table public.bjj_technique_tags;
drop table public.bjj_tags;
drop function public.bjj_diary_keep_identity();
drop function public.bjj_touch_updated_at();
delete from public.techniques where code in ('WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7') and sport = 'bjj';

commit;
