import { describe, expect, it } from 'vitest'
import fixture from './bjjTechniqueMinimums.fixture.json'
import {
  applyUnratedRule, effectiveTechniqueTier, requiredJoints, skippedRequiredJoints,
  isUnratedTier, UNRATED, type TechniqueMinimums,
} from '../techniqueUnrated'
import { tierLabel, tierColor } from '../utils'

// Snapshot of live public.techniques minimums, sport bjj, 132 rows (prod schema snapshot, Dec 14 2026).
// The 7 library-only escape rows WE1..WE7 added on Dec 14 have no ROM thresholds and are excluded from
// technique_eligibility by a DB trigger, so they never reach My Game.
type Row = TechniqueMinimums & { id: string; code: string; name: string }
const TECHNIQUES = fixture as unknown as Row[]
const minsById = new Map<string, TechniqueMinimums>(TECHNIQUES.map(t => [t.id, t]))

const FULL: Record<string, number> = {
  hip_er_l: 45, hip_er_r: 45, hip_ir_l: 40, hip_ir_r: 40, hip_abd_l: 45, hip_abd_r: 45,
  hip_flex_l: 80, hip_flex_r: 80, shoulder_er_l: 90, shoulder_er_r: 90, shoulder_flex_l: 170, shoulder_flex_r: 170,
  ankle_df_l: 12, ankle_df_r: 12, cervical_rot_l: 80, cervical_rot_r: 80, cervical_lat_l: 40, cervical_lat_r: 40,
  lumbar_flex: 60, lumbar_ext: 30, cervical_flex: 50, cervical_ext: 60, thoracic_rot_l: 50, thoracic_rot_r: 50,
}
const SIDE_COLS: Record<string, string[]> = {
  hip_er: ['hip_er_l', 'hip_er_r'], hip_ir: ['hip_ir_l', 'hip_ir_r'], hip_abd: ['hip_abd_l', 'hip_abd_r'],
  hip_flex: ['hip_flex_l', 'hip_flex_r'], shoulder_er: ['shoulder_er_l', 'shoulder_er_r'],
  shoulder_flex: ['shoulder_flex_l', 'shoulder_flex_r'], ankle_df: ['ankle_df_l', 'ankle_df_r'],
  cervical_rot: ['cervical_rot_l', 'cervical_rot_r'], cervical_lat: ['cervical_lat_l', 'cervical_lat_r'],
  lumbar_flex: ['lumbar_flex'], lumbar_ext: ['lumbar_ext'], cervical_flex: ['cervical_flex'], cervical_ext: ['cervical_ext'],
}
function without(joint: string): Record<string, number | null> {
  const a: Record<string, number | null> = { ...FULL }
  for (const c of SIDE_COLS[joint]) a[c] = null
  return a
}

// Stored rows as the live backend writes them today: Decision 8 ignores a skipped required joint when
// another required joint was measured, so a partial assessment can store GREEN.
function storedRows(tier: string) {
  return TECHNIQUES.map(t => ({ technique_id: t.id, technique_code: t.code, tier, limiting_joints: [] as string[] }))
}

const withRequired = TECHNIQUES.filter(t => requiredJoints(t).length > 0)
const noRequired = TECHNIQUES.filter(t => requiredJoints(t).length === 0)

describe('Decision 2: partial assessment, skipped required joints render Unrated', () => {
  it('covers the +BJJ catalog', () => {
    expect(TECHNIQUES.length).toBe(132)
    expect(withRequired.length + noRequired.length).toBe(132)
  })

  for (const joint of Object.keys(SIDE_COLS)) {
    it('skipping ' + joint + ': every technique that requires it is Unrated, never GREEN', () => {
      const a = without(joint)
      const affected = TECHNIQUES.filter(t => requiredJoints(t).includes(joint))
      const out = applyUnratedRule(storedRows('GREEN'), a, minsById)
      for (const t of affected) {
        const row = out.find(r => r.technique_id === t.id)!
        expect(row.tier, t.code).toBe(UNRATED)
      }
      // techniques that do not require the skipped joint keep their stored tier
      for (const t of TECHNIQUES.filter(t => !requiredJoints(t).includes(joint))) {
        const row = out.find(r => r.technique_id === t.id)!
        expect(row.tier, t.code).toBe('GREEN')
      }
    })
  }

  it('every technique with required joints is Unrated when all joints are skipped, even if stored GREEN or YELLOW', () => {
    const none: Record<string, null> = Object.fromEntries(Object.keys(FULL).map(k => [k, null]))
    for (const stored of ['GREEN', 'YELLOW', 'RED']) {
      const out = applyUnratedRule(storedRows(stored), none, minsById)
      for (const t of withRequired) expect(out.find(r => r.technique_id === t.id)!.tier, t.code).toBe(UNRATED)
    }
  })

  it('a stored YELLOW or RED on a technique with a skipped required joint is Unrated too', () => {
    const a = without('hip_er')
    for (const stored of ['YELLOW', 'RED']) {
      const out = applyUnratedRule(storedRows(stored), a, minsById)
      for (const t of TECHNIQUES.filter(t => requiredJoints(t).includes('hip_er'))) {
        expect(out.find(r => r.technique_id === t.id)!.tier).toBe(UNRATED)
      }
    }
  })

  it('backend tier UNRATED (any case), null or empty renders Unrated even without minimums', () => {
    for (const tier of ['UNRATED', 'unrated', 'Unrated', null, '']) {
      expect(isUnratedTier(tier)).toBe(true)
      expect(effectiveTechniqueTier({ technique_id: 'x', tier }, FULL, null)).toBe(UNRATED)
    }
    expect(isUnratedTier('GREEN')).toBe(false)
  })

  it('stored limiting joints that say not_measured render Unrated', () => {
    const row = { technique_id: 'x', tier: 'YELLOW', limiting_joints: ['hip_er:not_measured(min 29)'] }
    expect(effectiveTechniqueTier(row, FULL, null)).toBe(UNRATED)
  })

  it('one measured side of a bilateral joint counts as measured (same as compute-tiers)', () => {
    const a: Record<string, number | null> = { ...FULL, hip_er_l: null }
    const t = TECHNIQUES.find(t => requiredJoints(t).includes('hip_er'))!
    expect(skippedRequiredJoints(a, t)).toEqual([])
  })

  it('minimums not loaded: stored tier decides, backend UNRATED still Unrated', () => {
    const a = without('hip_er')
    const out = applyUnratedRule(storedRows('GREEN'), a, null)
    expect(out.every(r => r.tier === 'GREEN')).toBe(true)
    const out2 = applyUnratedRule(storedRows('UNRATED'), a, null)
    expect(out2.every(r => r.tier === UNRATED)).toBe(true)
  })
})

describe('Decision 2: full assessment, zero regressions', () => {
  it('all required joints measured: GREEN, YELLOW and RED stay exactly as stored for all 132 techniques', () => {
    for (const stored of ['GREEN', 'YELLOW', 'RED']) {
      const rows = storedRows(stored)
      const out = applyUnratedRule(rows, FULL, minsById)
      expect(out.map(r => r.tier)).toEqual(rows.map(r => r.tier))
      out.forEach((r, i) => expect(r).toBe(rows[i]))
    }
  })

  it('labels and colors of GREEN, YELLOW, RED and DELAY are unchanged', () => {
    expect(tierLabel('GREEN', null)).toBe('GREEN')
    expect(tierLabel('YELLOW', null)).toBe('YELLOW')
    expect(tierLabel('RED', null)).toBe('RED')
    expect(tierLabel('GREEN', 'DELAY_TECHNIQUE')).toBe('RED')
    expect(tierColor('GREEN')).toBe('tier-green')
    expect(tierColor('YELLOW')).toBe('tier-yellow')
    expect(tierColor('RED')).toBe('tier-red')
  })
})

describe('Decision 2: Unrated display', () => {
  it('label is Unrated, never a dash, and the badge colors are slate', () => {
    expect(tierLabel('UNRATED', null)).toBe('Unrated')
    expect(tierLabel(null, null)).toBe('Unrated')
    expect(tierLabel('UNRATED', 'DELAY_TECHNIQUE')).toBe('Unrated')
    expect(tierColor('UNRATED')).toBe('bg-slate-100 text-slate-700')
  })
})
