-- 20261214170100_bjj_escapes_excluded_from_eligibility.sql
-- DRAFT. NOT APPLIED. Companion to 20261214170000_bjj_technique_library.sql; apply right after it, through MCP apply_migration only, after Jim's yes.
-- Why: the 7 new escape rows (WE1..WE7) have no ROM thresholds. public.recompute_user_eligibility classifies a
-- technique with zero requirements as GREEN, so without this file every recompute would ADD 7 GREEN eligibility rows
-- per +BJJ user (local proof: 132 -> 139 rows, existing 132 identical). Library-only rows must not change eligibility.
-- What: a small exclusion list, and the live function with ONE added predicate in its two "t.sport = v_sport" filters.
-- Guard: refuses to run unless the live function body is exactly the one this file was written against
-- (md5 of pg_get_functiondef = 71283967d1891f2e704bdb41829a55ce, read-only from prod Dec 14, 2026).
begin;

do $$
begin
  if md5(pg_get_functiondef('public.recompute_user_eligibility(uuid)'::regprocedure)) <> '71283967d1891f2e704bdb41829a55ce' then
    raise exception 'recompute_user_eligibility changed since this draft was written: nothing applied';
  end if;
end $$;

create table if not exists public.technique_eligibility_exclusions (  -- v9: normally created by 20261214170150, applied first
  technique_id uuid primary key references public.techniques(id) on delete cascade,
  reason       text not null check (char_length(reason) between 1 and 200),
  created_at   timestamptz not null default now()
);
alter table public.technique_eligibility_exclusions enable row level security;
revoke all on public.technique_eligibility_exclusions from anon, authenticated;
-- no policies: only the SECURITY DEFINER function (owner) reads it

insert into public.technique_eligibility_exclusions (technique_id, reason)
select id, 'bjj library-only escape row, no ROM thresholds' from public.techniques
where sport = 'bjj' and code in ('WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7')
on conflict (technique_id) do nothing;

do $$
begin
  if (select count(*) from public.technique_eligibility_exclusions) <> 7 then raise exception 'expected 7 excluded escape rows'; end if;
end $$;

CREATE OR REPLACE FUNCTION public.recompute_user_eligibility(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_assessment   assessments%ROWTYPE;
  v_sports       text[];
  v_sport        text;
  v_now          timestamptz := now();
  v_result       jsonb := '{}'::jsonb;
  v_written      int;
BEGIN
  SELECT array_remove(COALESCE(sports_enabled, ARRAY['general']::text[]), 'general')
    INTO v_sports
    FROM users WHERE id = p_user_id;

  IF v_sports IS NULL OR array_length(v_sports, 1) IS NULL THEN
    RETURN jsonb_build_object('user_id', p_user_id, 'status', 'no_owned_sports');
  END IF;

  SELECT * INTO v_assessment
    FROM assessments
   WHERE user_id = p_user_id
   ORDER BY assessed_at DESC NULLS LAST, created_at DESC NULLS LAST
   LIMIT 1;

  IF v_assessment.id IS NULL THEN
    RETURN jsonb_build_object('user_id', p_user_id, 'status', 'no_assessment');
  END IF;

  BEGIN
    PERFORM public.compute_joint_scores(v_assessment.id);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  FOREACH v_sport IN ARRAY v_sports LOOP
    IF v_sport NOT IN ('bjj', 'bodybuilding') THEN
      v_result := v_result || jsonb_build_object(v_sport, 'skipped_no_catalog');
      CONTINUE;
    END IF;

    WITH
    av AS (
      SELECT
        LEAST(v_assessment.hip_er_l,        v_assessment.hip_er_r)        AS hip_er,
        LEAST(v_assessment.hip_ir_l,        v_assessment.hip_ir_r)        AS hip_ir,
        LEAST(v_assessment.hip_abd_l,       v_assessment.hip_abd_r)       AS hip_abd,
        LEAST(v_assessment.hip_flex_l,      v_assessment.hip_flex_r)      AS hip_flex,
        LEAST(v_assessment.shoulder_er_l,   v_assessment.shoulder_er_r)   AS shoulder_er,
        LEAST(v_assessment.shoulder_flex_l, v_assessment.shoulder_flex_r) AS shoulder_flex,
        LEAST(v_assessment.ankle_df_l,      v_assessment.ankle_df_r)      AS ankle_df,
        LEAST(v_assessment.cervical_rot_l,  v_assessment.cervical_rot_r)  AS cervical_rot,
        LEAST(v_assessment.cervical_lat_l,  v_assessment.cervical_lat_r)  AS cervical_lat,
        v_assessment.lumbar_flex   AS lumbar_flex,
        v_assessment.lumbar_ext    AS lumbar_ext,
        v_assessment.cervical_flex AS cervical_flex,
        v_assessment.cervical_ext  AS cervical_ext
    ),
    reqs AS (
      SELECT t.id AS technique_id, t.code AS technique_code,
             j.joint, j.thresh, j.aval
      FROM techniques t
      CROSS JOIN LATERAL (
        VALUES
          ('hip_er',        t.hip_er_min,        (SELECT hip_er FROM av)),
          ('hip_ir',        t.hip_ir_min,        (SELECT hip_ir FROM av)),
          ('hip_abd',       t.hip_abd_min,       (SELECT hip_abd FROM av)),
          ('hip_flex',      t.hip_flex_min,      (SELECT hip_flex FROM av)),
          ('shoulder_er',   t.shoulder_er_min,   (SELECT shoulder_er FROM av)),
          ('shoulder_flex', t.shoulder_flex_min, (SELECT shoulder_flex FROM av)),
          ('ankle_df',      t.ankle_df_min,      (SELECT ankle_df FROM av)),
          ('cervical_rot',  t.cervical_rot_min,  (SELECT cervical_rot FROM av)),
          ('cervical_lat',  t.cervical_lat_min,  (SELECT cervical_lat FROM av)),
          ('lumbar_flex',   t.lumbar_flex_min,   (SELECT lumbar_flex FROM av)),
          ('lumbar_ext',    t.lumbar_ext_min,    (SELECT lumbar_ext FROM av)),
          ('cervical_flex', t.cervical_flex_min, (SELECT cervical_flex FROM av)),
          ('cervical_ext',  t.cervical_ext_min,  (SELECT cervical_ext FROM av))
      ) AS j(joint, thresh, aval)
      WHERE t.sport = v_sport
        AND NOT EXISTS (SELECT 1 FROM public.technique_eligibility_exclusions x WHERE x.technique_id = t.id)
        AND j.thresh IS NOT NULL AND j.thresh <> 0
    ),
    per_tech AS (
      SELECT
        t.id AS technique_id, t.code AS technique_code,
        MIN(CASE WHEN r.aval IS NOT NULL THEN r.aval / r.thresh END) AS worst_ratio,
        BOOL_OR(r.aval IS NULL) AS any_missing,
        COUNT(r.joint) AS req_count,
        ARRAY_REMOVE(ARRAY_AGG(
          CASE WHEN r.aval IS NOT NULL AND r.aval / r.thresh < 0.90
               THEN r.joint || ':' || fmt_num(r.aval) || ' vs min ' || fmt_num(r.thresh) END
        ), NULL) AS below_band,
        ARRAY_REMOVE(ARRAY_AGG(
          CASE WHEN r.aval IS NOT NULL AND r.aval / r.thresh >= 0.90 AND r.aval / r.thresh < 1.0
               THEN r.joint || ':' || fmt_num(r.aval) || ' vs min ' || fmt_num(r.thresh) END
        ), NULL) AS band,
        ARRAY_REMOVE(ARRAY_AGG(
          CASE WHEN r.aval IS NULL
               THEN r.joint || ':not_measured(min ' || fmt_num(r.thresh) || ')' END
        ), NULL) AS missing
      FROM techniques t
      LEFT JOIN reqs r ON r.technique_id = t.id
      WHERE t.sport = v_sport
        AND NOT EXISTS (SELECT 1 FROM public.technique_eligibility_exclusions x WHERE x.technique_id = t.id)
      GROUP BY t.id, t.code
    ),
    classified AS (
      SELECT
        technique_id, technique_code,
        CASE
          WHEN req_count = 0 THEN 'GREEN'
          WHEN worst_ratio IS NOT NULL AND worst_ratio < 0.90 THEN 'RED'
          WHEN any_missing OR (worst_ratio IS NOT NULL AND worst_ratio < 1.0) THEN 'YELLOW'
          ELSE 'GREEN'
        END AS tier,
        CASE
          WHEN req_count = 0 THEN ARRAY[]::text[]
          WHEN worst_ratio IS NOT NULL AND worst_ratio < 0.90
               THEN COALESCE(below_band, ARRAY[]::text[])
          WHEN any_missing OR (worst_ratio IS NOT NULL AND worst_ratio < 1.0)
               THEN COALESCE(band, ARRAY[]::text[]) || COALESCE(missing, ARRAY[]::text[])
          ELSE ARRAY[]::text[]
        END AS limiting_joints
      FROM per_tech
    )
    INSERT INTO technique_eligibility
      (user_id, athlete_id, assessment_id, technique_id, technique_code, sport, tier, limiting_joints, computed_at)
    SELECT
      p_user_id, v_assessment.athlete_id, v_assessment.id, c.technique_id, c.technique_code,
      v_sport, c.tier, c.limiting_joints, v_now
    FROM classified c
    ON CONFLICT (user_id, assessment_id, technique_id)
    DO UPDATE SET
      tier = EXCLUDED.tier,
      limiting_joints = EXCLUDED.limiting_joints,
      technique_code = EXCLUDED.technique_code,
      sport = EXCLUDED.sport,
      athlete_id = EXCLUDED.athlete_id,
      computed_at = EXCLUDED.computed_at;

    GET DIAGNOSTICS v_written = ROW_COUNT;
    v_result := v_result || jsonb_build_object(v_sport, v_written);
  END LOOP;

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'assessment_id', v_assessment.id,
    'status', 'ok',
    'written', v_result
  );
END;
$function$;

commit;
