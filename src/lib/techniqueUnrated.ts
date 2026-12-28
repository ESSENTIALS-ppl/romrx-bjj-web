// Decision 2 (Jim approved, Dec 27 2026, 9:49 PM ET): partial assessments.
// Any +BJJ technique whose required joints were skipped renders as Unrated, never GREEN / Ready.
//
// Tier contract (front end):
//   technique_eligibility.tier is one of 'GREEN' | 'YELLOW' | 'RED' | 'UNRATED'.
//   The client also treats null, undefined, '' and any case of 'unrated' as Unrated.
//   Display label: "Unrated" (neutral slate badge).
//
// Client rule (same required-joint definition as compute-tiers classify):
//   A required joint is a techniques.<joint>_min column that is non-null and not 0, and whose joint
//   compute-tiers evaluates (hip_er, hip_ir, hip_abd, hip_flex, shoulder_er, shoulder_flex, ankle_df,
//   cervical_rot, cervical_lat, lumbar_flex, lumbar_ext, cervical_flex, cervical_ext).
//   A bilateral joint counts as measured when at least one side has a number (compute-tiers athleteValue
//   takes the lower measured side). A single joint counts as measured when it has a number.
//   If ANY required joint is not measured, the technique is UNRATED, whatever tier is stored.
//   A technique with no required joints has nothing to skip, so its stored tier is kept.
//   When the minimums could not be loaded, only the stored tier decides (backend 'UNRATED' still shows Unrated).
//
// Pure module (no imports) so tests can load it directly.

export const UNRATED = 'UNRATED'
export const UNRATED_LABEL = 'Unrated'

const BILATERAL: Record<string, [string, string]> = {
  hip_er:        ['hip_er_l', 'hip_er_r'],
  hip_ir:        ['hip_ir_l', 'hip_ir_r'],
  hip_abd:       ['hip_abd_l', 'hip_abd_r'],
  hip_flex:      ['hip_flex_l', 'hip_flex_r'],
  shoulder_er:   ['shoulder_er_l', 'shoulder_er_r'],
  shoulder_flex: ['shoulder_flex_l', 'shoulder_flex_r'],
  ankle_df:      ['ankle_df_l', 'ankle_df_r'],
  cervical_rot:  ['cervical_rot_l', 'cervical_rot_r'],
  cervical_lat:  ['cervical_lat_l', 'cervical_lat_r'],
}
const SINGLE: Record<string, string> = {
  lumbar_flex:   'lumbar_flex',
  lumbar_ext:    'lumbar_ext',
  cervical_flex: 'cervical_flex',
  cervical_ext:  'cervical_ext',
}

/** Columns to read from public.techniques (public read) to know each technique's required joints. */
export const TECHNIQUE_MIN_COLUMNS: readonly string[] = [
  'id', 'code',
  ...Object.keys(BILATERAL).map(j => j + '_min'),
  ...Object.keys(SINGLE).map(j => j + '_min'),
]

export type TechniqueMinimums = Record<string, unknown> & { id?: string; code?: string }

function toNum(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

/** Required joints of one technique, same rule as compute-tiers classify. */
export function requiredJoints(mins: TechniqueMinimums): string[] {
  const out: string[] = []
  for (const [col, val] of Object.entries(mins)) {
    if (!col.endsWith('_min')) continue
    const thresh = toNum(val)
    if (thresh == null || thresh === 0) continue
    const joint = col.slice(0, -4)
    if (!(joint in BILATERAL) && !(joint in SINGLE)) continue
    out.push(joint)
  }
  return out
}

/** Measured value for a joint, or null when it was skipped. Mirrors compute-tiers athleteValue. */
export function measuredValue(a: Record<string, unknown>, joint: string): number | null {
  if (joint in BILATERAL) {
    const [l, r] = BILATERAL[joint]
    const vs = [toNum(a[l]), toNum(a[r])].filter((x): x is number => x != null)
    return vs.length ? Math.min(...vs) : null
  }
  if (joint in SINGLE) return toNum(a[SINGLE[joint]])
  return null
}

/** Required joints of this technique that the assessment did not measure. */
export function skippedRequiredJoints(a: Record<string, unknown> | null | undefined, mins: TechniqueMinimums | null | undefined): string[] {
  if (!a || !mins) return []
  return requiredJoints(mins).filter(j => measuredValue(a, j) == null)
}

/** true when the stored tier itself says unrated (backend 'UNRATED', any case, or null / empty). */
export function isUnratedTier(tier: string | null | undefined): boolean {
  if (tier == null) return true
  const t = String(tier).trim()
  return t === '' || t.toUpperCase() === UNRATED
}

export interface EligibilityLike {
  technique_id: string
  technique_code?: string | null
  tier: string | null
  limiting_joints?: string[] | null
}

/**
 * Tier the UI should use for one technique.
 * Unrated when the stored tier is unrated / missing, when the stored limiting joints say a required
 * joint was not measured, or when the assessment skipped any required joint of the technique.
 */
export function effectiveTechniqueTier(
  row: EligibilityLike,
  assessment: Record<string, unknown> | null | undefined,
  minsByTechniqueId: ReadonlyMap<string, TechniqueMinimums> | null | undefined,
): string | null {
  if (isUnratedTier(row.tier)) return UNRATED
  if ((row.limiting_joints ?? []).some(j => typeof j === 'string' && j.includes(':not_measured'))) return UNRATED
  const mins = minsByTechniqueId?.get(row.technique_id)
  if (mins && skippedRequiredJoints(assessment, mins).length > 0) return UNRATED
  return row.tier
}

/** Apply effectiveTechniqueTier to every row. Rows that do not change are returned as they are. */
export function applyUnratedRule<T extends EligibilityLike>(
  rows: T[],
  assessment: Record<string, unknown> | null | undefined,
  minsByTechniqueId: ReadonlyMap<string, TechniqueMinimums> | null | undefined,
): T[] {
  return rows.map(r => {
    const t = effectiveTechniqueTier(r, assessment, minsByTechniqueId)
    return t === r.tier ? r : { ...r, tier: t as string }
  })
}

/** Count only techniques that actually have a rating. */
export function countTechniqueRatings(rows: ReadonlyArray<{ tier: string | null | undefined }>): { rated: number; unrated: number } {
  let unrated = 0
  for (const row of rows) if (isUnratedTier(row.tier)) unrated++
  return { rated: rows.length - unrated, unrated }
}

export function formatTechniqueRatingCounts(rows: ReadonlyArray<{ tier: string | null | undefined }>): string {
  const { rated, unrated } = countTechniqueRatings(rows)
  if (unrated > 0) return rated + ' rated, ' + unrated + ' unrated'
  return rated + (rated === 1 ? ' technique rated' : ' techniques rated')
}
