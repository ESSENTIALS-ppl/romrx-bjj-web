// MOCK data for the prod-backed draft preview only. Demo content, no real users.
// Techniques are the real seeded codes (catalog.json snapshot of live techniques, sport bjj, without seed notes).
// No third-party YouTube URLs are seeded.
import type { CompetencyLite, DiaryEntry, DrillLite, TechniqueNote } from './types'
import { LIVE_CATALOG } from './catalog'
import { NEW_ESCAPES } from './content'

export interface CatalogRow { code: string; name: string; category: string; belt: string | null; ruleset: 'gi' | 'nogi' | 'both' }
/** live snapshot (132) plus the 7 NEW escapes from the draft migration (preview only) */
export const CATALOG: CatalogRow[] = [
  ...LIVE_CATALOG,
  ...NEW_ESCAPES.map(e => ({ code: e.code, name: e.name, category: e.category, belt: e.belt, ruleset: e.ruleset })),
]

function nameOf(code: string): string {
  return CATALOG.find(c => c.code === code)?.name ?? code
}

function isoDaysAgo(now: Date, days: number, hour = 19): string {
  const d = new Date(now.getTime() - days * 86400000)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}
function ymdDaysAgo(now: Date, days: number): string {
  const d = new Date(now.getTime() - days * 86400000)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function mockDrills(now: Date): DrillLite[] {
  const plan: [string, number][] = [
    ['WS8', 1], ['WS8', 3], ['BG2', 3], ['BS18', 6], ['WS8', 9], ['BS17', 12],
    ['WX4', 2], ['WX3', 2], ['WX4', 8], ['BX4', 15],
    ['WC3', 5], ['WX5', 5],
  ]
  return plan.map(([code, d]) => ({ techniqueName: nameOf(code), category: CATALOG.find(c => c.code === code)?.category ?? '', drilledAt: isoDaysAgo(now, d) }))
}

export const MOCK_COMPETENCY: CompetencyLite[] = [
  { techniqueCode: 'WS8', state: 'learning' },
  { techniqueCode: 'BG2', state: 'learning' },
  { techniqueCode: 'BS18', state: 'learning' },
  { techniqueCode: 'WX4', state: 'drilled' },
  { techniqueCode: 'WX3', state: 'drilled' },
  { techniqueCode: 'WC3', state: 'rolling' },
]

export function mockDiary(now: Date): DiaryEntry[] {
  const e = (id: string, code: string, days: number, body: string, edited = false): DiaryEntry => ({
    id, techniqueCode: code, techniqueName: nameOf(code), entryDate: ymdDaysAgo(now, days), body,
    createdAt: isoDaysAgo(now, days, 20), updatedAt: edited ? isoDaysAgo(now, Math.max(0, days - 1), 9) : isoDaysAgo(now, days, 20),
  })
  return [
    e('mock-d1', 'WS8', 1, 'Got the underhook twice in rounds. Lost it when I stayed flat. Stay on my side.'),
    e('mock-d2', 'WS8', 3, 'Drilled 10 reps each side. Left side feels slower to come up.', true),
    e('mock-d3', 'WS8', 9, 'First time trying this live. Kept getting cross-faced.'),
    e('mock-d4', 'WX4', 2, 'Hips higher before swinging the leg over. Partner said grip was loose.'),
    e('mock-d5', 'BG2', 3, 'Getting under is fine. Need to hold the leg tighter before the roll.'),
  ]
}

export function mockNotes(now: Date): TechniqueNote[] {
  return [{ techniqueCode: 'WS8', body: 'Key details: knee shield first, win the underhook, head on their chest, come up on my side.', updatedAt: isoDaysAgo(now, 4) }]
}
