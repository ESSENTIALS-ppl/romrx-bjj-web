import { describe, expect, it, beforeEach, vi } from 'vitest'
import {
  BJJ_DAY_TYPE_META,
  BJJ_GAUGE_LEVELS,
  BJJ_SUGGESTIONS,
  buildBjjPrep,
  createLocalBjjReadinessAdapter,
  createSupabaseBjjReadinessAdapter,
  deriveBjjDayType,
  findLowestBjjDriver,
  gaugeLevelForScore,
  loadDailyChecklistTicks,
  migrateLocalBjjHistoryToSupabase,
  scoreBjjReadiness,
  selectDailySuggestions,
  shouldShowBjjCheckin,
  toggleDailyChecklistTick,
  validateSuggestionFile,
  type SuggestionEntry,
} from '../dailyReadiness'

const memStore = new Map<string, string>()
const fakeLocalStorage = {
  getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
  setItem: (k: string, v: string) => { memStore.set(k, String(v)) },
  removeItem: (k: string) => { memStore.delete(k) },
  clear: () => { memStore.clear() },
}
;(globalThis as unknown as { window: { localStorage: typeof fakeLocalStorage } }).window = { localStorage: fakeLocalStorage }

const USER = 'ebfe4f3d-0619-4460-a5f7-08217ea31909'

describe('ROMRx +BJJ readiness check-in v2', () => {
  beforeEach(() => {
    memStore.clear()
  })

  it('scores answers 0 to 100 and derives exact day types', () => {
    expect(scoreBjjReadiness({ gas: 'empty', head: 'elsewhere', body: 'beat_up' })).toBe(0)
    expect(scoreBjjReadiness({ gas: 'full', head: 'locked_in', body: 'loose' })).toBe(100)
    expect(deriveBjjDayType({ gas: 'empty', head: 'locked_in', body: 'loose', day: 'hard_day' })).toBe('pull_back')
    expect(deriveBjjDayType({ gas: 'low', head: 'elsewhere', body: 'normal', day: 'normal_day' })).toBe('pull_back')
    expect(deriveBjjDayType({ gas: 'normal', head: 'scattered', body: 'normal', day: 'normal_day' })).toBe('steady')
    expect(deriveBjjDayType({ gas: 'full', head: 'locked_in', body: 'loose', day: 'hard_day' })).toBe('full_send')
    expect(BJJ_DAY_TYPE_META.pull_back.label).toBe('Pull back')
    expect(BJJ_DAY_TYPE_META.steady.label).toBe('Steady')
    expect(BJJ_DAY_TYPE_META.full_send.label).toBe('Full send')
  })

  it('gates once a day signed in only and skip writes nothing', async () => {
    const adapter = createLocalBjjReadinessAdapter()
    expect(shouldShowBjjCheckin(null, null, false)).toBe(false)
    expect(shouldShowBjjCheckin(USER, null, false)).toBe(true)
    expect(shouldShowBjjCheckin(USER, null, true)).toBe(false)
    expect(await adapter.getToday(USER, '2026-12-31')).toBeNull()

    const saved = await adapter.saveToday(USER, { gas: 'normal', head: 'scattered', body: 'normal', day: 'normal_day' }, '2026-12-31')
    expect(saved.day_type).toBe('steady')
    expect(shouldShowBjjCheckin(USER, saved, false)).toBe(false)
  })

  it('builds BJJ prep stacks per Dante spec rules, order, and 10 min cap', () => {
    // Example 1: Low gas, Elsewhere, Stiff, Flow day -> C(2) + B(6 trimmed) + D(2) = 10
    const ex1 = buildBjjPrep({ gas: 'low', head: 'elsewhere', body: 'stiff', day: 'flow_day' })
    expect(ex1.totalMinutes).toBe(10)
    expect(ex1.blocks.map((b) => b.id)).toEqual(['C', 'B', 'D'])

    // Example 2: Normal, Scattered, Normal, Normal day -> C(1) + A(3) = 4
    const ex2 = buildBjjPrep({ gas: 'normal', head: 'scattered', body: 'normal', day: 'normal_day' })
    expect(ex2.totalMinutes).toBe(4)
    expect(ex2.blocks.map((b) => b.id)).toEqual(['C', 'A'])
    expect(ex2.blocks[0].steps[0]).toBe('Slow breaths. In through the nose for 4, out for 6.')

    // Example 3: Full, Locked in, Loose, Hard day -> A(3) + E(2) = 5
    const ex3 = buildBjjPrep({ gas: 'full', head: 'locked_in', body: 'loose', day: 'hard_day' })
    expect(ex3.totalMinutes).toBe(5)
    expect(ex3.blocks.map((b) => b.id)).toEqual(['A', 'E'])

    // Rule 4: Easy Build beats Sharpen Up when Low gas + Hard day
    const r4 = buildBjjPrep({ gas: 'low', head: 'locked_in', body: 'normal', day: 'hard_day' })
    expect(r4.blocks.map((b) => b.id)).toEqual(['A', 'D'])

    // Rule 6: Beat up + Hard day keeps B and E at half speed with exact note
    const r6 = buildBjjPrep({ gas: 'full', head: 'locked_in', body: 'beat_up', day: 'hard_day' })
    expect(r6.blocks.map((b) => b.id)).toEqual(['B', 'E'])
    expect(r6.note).toBe('Get moving first. Push the pace once your body warms up.')
  })

  it('validates gauge-suggestions.json, 4 gauge levels, and rotation without repeats', () => {
    expect(validateSuggestionFile(BJJ_SUGGESTIONS)).toBe(true)
    expect(BJJ_SUGGESTIONS.entries).toHaveLength(57)
    const lowest = findLowestBjjDriver([
      { checkin_date: '2026-12-31', answers: { gas: 'full', head: 'locked_in', body: 'beat_up', day: 'normal_day' }, day_type: 'steady', score: 67, saved_at: '2026-12-31T10:00:00Z' },
    ])
    expect(lowest).toBe('body')
    const picked = selectDailySuggestions(BJJ_SUGGESTIONS.entries, 1, USER, '2026-12-31', 3, 'body')
    expect(picked).toHaveLength(3)
    expect(picked.slice(0, 2).every((e) => e.driver === 'body')).toBe(true)
    expect(['sleep', 'energy']).toContain(picked[2].driver)
    expect(BJJ_GAUGE_LEVELS[1].label).toBe('Running on fumes')
    expect(BJJ_GAUGE_LEVELS[4].label).toBe('Dialed in')
    expect(gaugeLevelForScore(24)).toBe(1)
    expect(gaugeLevelForScore(25)).toBe(2)
    expect(gaugeLevelForScore(50)).toBe(3)
    expect(gaugeLevelForScore(75)).toBe(4)

    const pool: SuggestionEntry[] = Array.from({ length: 6 }, (_, i) => ({
      id: `bjj-l1-00${i + 1}`,
      level: 1,
      driver: 'sleep',
      text: `Habit ${i + 1}`,
      sportText: null,
      citation: null,
      active: true,
    }))
    const d1 = selectDailySuggestions(pool, 1, USER, '2026-12-29', 3)
    const d1b = selectDailySuggestions(pool, 1, USER, '2026-12-29', 3)
    const d2 = selectDailySuggestions(pool, 1, USER, '2026-12-30', 3)
    expect(d1.map((x) => x.id)).toEqual(d1b.map((x) => x.id))
    expect(new Set([...d1.map((x) => x.id), ...d2.map((x) => x.id)]).size).toBe(6)

    expect(toggleDailyChecklistTick(USER, 'bjj-l1-001', '2026-12-31')).toEqual(['bjj-l1-001'])
    expect(loadDailyChecklistTicks(USER, '2027-01-01')).toEqual([])
  })

  it('calls Supabase RPCs and falls back cleanly to localStorage', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ avg_7d: 68, avg_30d: 65, avg_all: 64, count_7d: 4, count_30d: 10, count_all: 12, last_checkin_date: '2026-12-31' }], error: null })
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null })
    const eq2 = vi.fn().mockReturnValue({ maybeSingle })
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 })
    const select = vi.fn().mockReturnValue({ eq: eq1 })
    const from = vi.fn().mockReturnValue({ select })
    const auth = { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER } }, error: null }) }
    const mockClient = { rpc, from, auth } as unknown as Parameters<typeof createSupabaseBjjReadinessAdapter>[0]

    const adapter = createSupabaseBjjReadinessAdapter(mockClient)
    await adapter.saveToday(USER, { gas: 'full', head: 'locked_in', body: 'loose', day: 'hard_day' }, '2026-12-31')
    expect(rpc).toHaveBeenCalledWith('upsert_readiness_checkin', {
      p_app: 'bjj',
      p_checkin_date: '2026-12-31',
      p_answers: { gas: 'full', head: 'locked_in', body: 'loose', day: 'hard_day' },
      p_day_type: 'full_send',
      p_score: 100,
    })
    const avg = await adapter.getAverages(USER, '2026-12-31')
    expect(avg.count_7d).toBe(4)

    const mig = await migrateLocalBjjHistoryToSupabase(mockClient, USER)
    expect(mig.migrated).toBe(1)

    rpc.mockRejectedValueOnce(new Error('staged only'))
    const fb = await adapter.getAverages(USER, '2026-12-31')
    expect(fb.count_7d).toBe(1)
  })
})
