import type { SupabaseClient } from '@supabase/supabase-js'
import suggestionsData from '../data/gauge-suggestions.json'

export type BjjGas = 'empty' | 'low' | 'normal' | 'full'
export type BjjHead = 'elsewhere' | 'scattered' | 'locked_in'
export type BjjBody = 'beat_up' | 'stiff' | 'normal' | 'loose'
export type BjjDayIntent = 'flow_day' | 'normal_day' | 'hard_day' | 'comp_week'
export type BjjDayTypeSlug = 'pull_back' | 'steady' | 'full_send'
export type BjjDayTypeLabel = 'Pull back' | 'Steady' | 'Full send'
export type GaugeLevel = 1 | 2 | 3 | 4

export interface BjjAnswers {
  gas: BjjGas
  head: BjjHead
  body: BjjBody
  day: BjjDayIntent
}

export interface BjjReadinessRow {
  checkin_date: string
  answers: BjjAnswers
  day_type: BjjDayTypeSlug
  score: number
  saved_at: string
}

export interface ReadinessAveragesSummary {
  avg_7d: number | null
  avg_30d: number | null
  avg_all: number | null
  count_7d: number
  count_30d: number
  count_all: number
  last_checkin_date: string | null
}

export interface BjjReadinessStorageAdapter {
  getToday(userId: string, today?: string): Promise<BjjReadinessRow | null>
  saveToday(userId: string, answers: BjjAnswers, today?: string): Promise<BjjReadinessRow>
  getAverages(userId: string, today?: string): Promise<ReadinessAveragesSummary>
  getHistory(userId: string, days?: number, today?: string): Promise<BjjReadinessRow[]>
}

export interface SuggestionEntry {
  id: string
  level: GaugeLevel
  driver: 'sleep' | 'stress' | 'energy' | 'body' | 'load'
  text: string
  sportText: string | null
  citation: { source: string; url: string; note: string } | null
  active: boolean
}

export interface SuggestionFile {
  version: number
  app: 'bjj' | 'bb' | 'yoga'
  entries: SuggestionEntry[]
}

export const BJJ_SCALES = {
  gas: ['empty', 'low', 'normal', 'full'] as const,
  head: ['elsewhere', 'scattered', 'locked_in'] as const,
  body: ['beat_up', 'stiff', 'normal', 'loose'] as const,
} as const

export const BJJ_DAY_TYPE_META: Record<
  BjjDayTypeSlug,
  {
    label: BjjDayTypeLabel
    subhead: string
    line: string
    warmupLine: string
    techniqueLine: string
    roundsLine: string
    warmupChip: string
    techChip: string
    roundsChip: string
    focusIcon: 'focus-pull' | 'focus-steady' | 'focus-full'
    roundsIcon: 'grapple-flow' | 'grapple-normal' | 'grapple-hard'
  }
> = {
  pull_back: {
    label: 'Pull back',
    subhead: 'Flow and drill',
    line: 'Low tank day. Get your reps in, flow your rounds, and save the hard stuff for next time.',
    warmupLine: 'Full 5-minute Pre-Class Warm-Up on your top limiting joints from Base.',
    techniqueLine: 'Techniques you already have as Ready. No new chains today.',
    roundsLine: 'Flow rolls or positional starts from your best positions. Shorter session is fine.',
    warmupChip: '5 min warm-up',
    techChip: 'Ready techniques',
    roundsChip: 'Flow rounds',
    focusIcon: 'focus-pull',
    roundsIcon: 'grapple-flow',
  },
  steady: {
    label: 'Steady',
    subhead: 'Solid training day',
    line: "Normal day. Pay attention to the detail in today's technique and roll at a steady pace.",
    warmupLine: 'Standard 5-minute warm-up.',
    techniqueLine: 'One Developing technique from your Starter System. Put the reps in.',
    roundsLine: 'Normal rounds at a steady pace.',
    warmupChip: '5 min warm-up',
    techChip: '1 technique',
    roundsChip: 'Steady rounds',
    focusIcon: 'focus-steady',
    roundsIcon: 'grapple-normal',
  },
  full_send: {
    label: 'Full send',
    subhead: 'Hard rounds day',
    line: "You're ready. Push the pace, start from bad spots, and pressure test your A-game.",
    warmupLine: 'Quick version, 3 minutes, focused on your top limiting joint.',
    techniqueLine: 'Your A-game Ready techniques plus any Stuck in Sparring flags to test live.',
    roundsLine: 'Hard rounds, start from bad positions, take the tough partners.',
    warmupChip: '3 min warm-up',
    techChip: 'A-game + flags',
    roundsChip: 'Hard rounds',
    focusIcon: 'focus-full',
    roundsIcon: 'grapple-hard',
  },
}

export const BJJ_GAUGE_LEVELS: Record<GaugeLevel, { level: GaugeLevel; label: string; caption: string }> = {
  1: { level: 1, label: 'Running on fumes', caption: 'Your check-ins have been low lately. Time to reset the basics.' },
  2: { level: 2, label: 'Grinding', caption: "You're showing up, but the tank isn't full." },
  3: { level: 3, label: 'Training well', caption: 'Solid weeks. A couple of tweaks gets you dialed in.' },
  4: { level: 4, label: 'Dialed in', caption: "You're ready most days. Keep it rolling." },
}

export function localDateKey(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function scoreBjjReadiness(answers: Pick<BjjAnswers, 'gas' | 'head' | 'body'>): number {
  const entries = Object.entries(BJJ_SCALES) as [keyof typeof BJJ_SCALES, readonly string[]][]
  const total = entries.reduce((sum, [key, options]) => {
    const idx = options.indexOf(answers[key])
    if (idx < 0) throw new Error(`Invalid BJJ readiness answer for ${key}`)
    return sum + idx / (options.length - 1)
  }, 0)
  return Math.round((100 * total) / entries.length)
}

export function deriveBjjDayType(answers: BjjAnswers): BjjDayTypeSlug {
  const lowCount =
    (answers.gas === 'low' ? 1 : 0) +
    (answers.head === 'elsewhere' ? 1 : 0) +
    (answers.body === 'beat_up' ? 1 : 0) +
    (answers.day === 'flow_day' ? 1 : 0)

  if (answers.gas === 'empty' || lowCount >= 2) return 'pull_back'

  if (
    (answers.gas === 'full' || answers.gas === 'normal') &&
    answers.head === 'locked_in' &&
    (answers.body === 'normal' || answers.body === 'loose') &&
    (answers.day === 'hard_day' || answers.day === 'comp_week')
  ) {
    return 'full_send'
  }

  return 'steady'
}

export function gaugeLevelForScore(score: number): GaugeLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  if (clamped <= 24) return 1
  if (clamped <= 49) return 2
  if (clamped <= 74) return 3
  return 4
}

export function shouldShowBjjCheckin(
  userId: string | null | undefined,
  todayRow: BjjReadinessRow | null,
  skippedToday: boolean,
): boolean {
  return Boolean(userId) && todayRow === null && !skippedToday
}

// ---- Prep step engine (prep-dante-bjj.md) ----------------------------------
export interface BjjPrepBlock {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  title: string
  category: 'warm-up' | 'focus' | 'gas' | 'intensity' | 'comp week'
  minutes: number
  steps: string[]
}

export interface BjjPrepPlan {
  blocks: BjjPrepBlock[]
  totalMinutes: number
  note?: string
}

export function buildBjjPrep(answers: BjjAnswers): BjjPrepPlan {
  const isLongWarmup = answers.body === 'beat_up' || answers.body === 'stiff'
  let warmup: BjjPrepBlock = isLongWarmup
    ? {
        id: 'B',
        title: 'Long Warm-Up',
        category: 'warm-up',
        minutes: 7,
        steps: [
          'Run the warm-up on your top 3 limiting joints, about 2 minutes each, slow reps and full range.',
          'Spend extra time on your more uneven side when the drill shows left and right.',
          'Finish with 5 slow shrimps each way and 3 technical stand-ups each side.',
        ],
      }
    : {
        id: 'A',
        title: 'Base Primer',
        category: 'warm-up',
        minutes: 3,
        steps: [
          'Run the warm-up on your top 3 limiting joints from Base, about 1 minute each.',
          'Finish with 5 slow hip escapes (shrimps) up and down your spot on the mat.',
        ],
      }

  let lockIn: BjjPrepBlock | null =
    answers.head === 'elsewhere'
      ? {
          id: 'C',
          title: 'Lock In',
          category: 'focus',
          minutes: 2,
          steps: [
            'Sit or kneel on the mat edge. Phone face down.',
            'Slow breaths for 1 minute: in through the nose for 4, out for 6.',
            'Pick one detail from last class or your Developing technique and say it in one sentence to yourself.',
            'Picture your first grip or first move in your first round.',
          ],
        }
      : answers.head === 'scattered'
        ? {
            id: 'C',
            title: 'Lock In',
            category: 'focus',
            minutes: 1,
            steps: [
              'Slow breaths. In through the nose for 4, out for 6.',
              'Pick one detail from last class or your Developing technique and say it in one sentence to yourself.',
            ],
          }
        : null

  let easyBuild: BjjPrepBlock | null =
    answers.gas === 'empty' || answers.gas === 'low'
      ? {
          id: 'D',
          title: 'Easy Build',
          category: 'gas',
          minutes: 2,
          steps: [
            'Walk the mat edge, arm circles and loose shoulder rolls for 30 seconds.',
            '3 rounds of 20 seconds light movement (shrimps, technical stand-ups, sprawls at half speed) with 20 seconds easy walking.',
            'Nothing hard. The goal is to get warm without spending the tank.',
          ],
        }
      : null

  // Rule 4: Easy Build beats Sharpen Up
  let intensity: BjjPrepBlock | null = null
  let note: string | undefined
  if (answers.day === 'hard_day' && !easyBuild) {
    const halfSpeed = answers.body === 'beat_up'
    if (halfSpeed) {
      note = 'Get moving first. Push the pace once your body warms up.'
    }
    intensity = {
      id: 'E',
      title: 'Sharpen Up',
      category: 'intensity',
      minutes: 2,
      steps: halfSpeed
        ? [
            '3 rounds of 20 seconds movement at half speed: penetration steps or level changes, sprawls, and quick shrimps.',
            '20 seconds easy between rounds.',
            'Build pace only once your body warms up.',
          ]
        : [
            '3 rounds of 20 seconds crisp movement: penetration steps or level changes, sprawls, and quick shrimps.',
            '20 seconds easy between rounds.',
            'Last rep, full speed and full commitment, like the first exchange of a round.',
          ],
    }
  } else if (answers.day === 'comp_week') {
    intensity = {
      id: 'F',
      title: 'A-Game Run-Through',
      category: 'comp week',
      minutes: 2,
      steps: [
        'Pick your best start (your guard or your takedown).',
        'Shadow it 3 times in slow motion: the entry, the first grip, the finish or the pass.',
        'Say your plan in one line: "I grip ___, I get to ___, I finish with ___."',
      ],
    }
  }

  // "All good" default note
  if (
    !lockIn &&
    !easyBuild &&
    !intensity &&
    warmup.id === 'A'
  ) {
    note = "You're good to go. Quick primer on your tight spots, then get on the mat."
  }

  const total = () => (lockIn?.minutes ?? 0) + warmup.minutes + (easyBuild?.minutes ?? 0) + (intensity?.minutes ?? 0)

  // 10-minute cap trim order:
  // 1. Shorten B from 7 to 6 min
  if (total() > 10 && warmup.id === 'B' && warmup.minutes === 7) {
    warmup = { ...warmup, minutes: 6 }
  }
  // 2. Run C as 1 min version (steps 2 and 3 only)
  if (total() > 10 && lockIn && lockIn.minutes === 2) {
    lockIn = {
      ...lockIn,
      minutes: 1,
      steps: [
        'Slow breaths. In through the nose for 4, out for 6.',
        'Pick one detail from last class or your Developing technique and say it in one sentence to yourself.',
      ],
    }
  }
  // 3. Shorten D, E, or F to 1 min
  if (total() > 10 && easyBuild && easyBuild.minutes === 2) {
    easyBuild = {
      ...easyBuild,
      minutes: 1,
      steps: [
        'Walk the mat edge, arm circles and loose shoulder rolls for 20 seconds.',
        '2 rounds of 20 seconds light movement (shrimps, technical stand-ups, sprawls at half speed).',
      ],
    }
  }
  if (total() > 10 && intensity && intensity.minutes === 2) {
    intensity = {
      ...intensity,
      minutes: 1,
      steps:
        intensity.id === 'F'
          ? [
              'Pick your best start (your guard or your takedown).',
              'Shadow it 2 times in slow motion: the entry, the first grip, the finish or the pass.',
            ]
          : [
              '2 rounds of 20 seconds crisp movement: penetration steps, sprawls, and quick shrimps.',
              '20 seconds easy between rounds.',
            ],
    }
  }

  // Fixed order: C -> A/B -> D -> E/F
  const blocks = [lockIn, warmup, easyBuild, intensity].filter((b): b is BjjPrepBlock => b !== null)
  return {
    blocks,
    totalMinutes: blocks.reduce((acc, b) => acc + b.minutes, 0),
    note,
  }
}

// ---- Rotating suggestion library + daily checklist -------------------------
function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items]
  let s = seed || 1
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function dayIndexFromIso(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number)
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000)
}


export type SuggestionDriver = 'sleep' | 'stress' | 'energy' | 'body' | 'load'
const VALID_DRIVERS = new Set<SuggestionDriver>(['sleep', 'stress', 'energy', 'body', 'load'])

// Sable driver tag mapping:
// "Sleep" -> "sleep", "Stress / headspace" -> "stress", "Energy / fuel" -> "energy",
// "Body / recovery" -> "body", "Training load" -> "load"

export function selectDailySuggestions(
  entries: readonly SuggestionEntry[],
  level: GaugeLevel,
  userId: string,
  dateKey: string,
  maxItems = 3,
  lowestDriver: SuggestionDriver | null = null,
): SuggestionEntry[] {
  const levelPool = entries.filter((e) => e.active && e.level === level)
  if (levelPool.length === 0) return []

  const pickFromPool = (pool: readonly SuggestionEntry[], salt: string, count: number): SuggestionEntry[] => {
    if (pool.length === 0 || count <= 0) return []
    if (pool.length <= count) {
      return seededShuffle(pool, hashSeed(`${userId}:${level}:${salt}:${dateKey}`))
    }
    const slotsPerCycle = Math.ceil(pool.length / count)
    const dayIdx = dayIndexFromIso(dateKey)
    const cycleNumber = Math.floor(dayIdx / slotsPerCycle)
    const slotInCycle = ((dayIdx % slotsPerCycle) + slotsPerCycle) % slotsPerCycle
    const ordered = seededShuffle(pool, hashSeed(`${userId}:${level}:${salt}:cycle:${cycleNumber}`))
    const start = slotInCycle * count
    return ordered.slice(start, start + count)
  }

  if (!lowestDriver) {
    return pickFromPool(levelPool, 'all', maxItems)
  }

  const primaryPool = levelPool.filter((e) => e.driver === lowestDriver)
  const picked = pickFromPool(primaryPool, `driver:${lowestDriver}`, maxItems)
  if (picked.length >= maxItems) return picked

  // Backfill from sleep or energy in the same level when body or load runs out
  const pickedIds = new Set(picked.map((e) => e.id))
  const backfillPool = levelPool.filter(
    (e) => !pickedIds.has(e.id) && (e.driver === 'sleep' || e.driver === 'energy'),
  )
  const extra = pickFromPool(backfillPool, `backfill:${lowestDriver}`, maxItems - picked.length)
  return [...picked, ...extra]
}

export function suggestionDisplayText(entry: SuggestionEntry): string {
  return entry.sportText ?? entry.text
}

export function validateSuggestionFile(data: unknown): data is SuggestionFile {
  if (!data || typeof data !== 'object') return false
  const f = data as Record<string, unknown>
  if (f.version !== 1 || f.app !== 'bjj' || !Array.isArray(f.entries)) return false
  return f.entries.every((e) => {
    if (!e || typeof e !== 'object') return false
    const row = e as Record<string, unknown>
    return (
      typeof row.id === 'string' &&
      row.id.length > 0 &&
      (row.level === 1 || row.level === 2 || row.level === 3 || row.level === 4) &&
      typeof row.driver === 'string' &&
      VALID_DRIVERS.has(row.driver as SuggestionDriver) &&
      typeof row.text === 'string' &&
      row.text.length > 0 &&
      (row.sportText === null || typeof row.sportText === 'string') &&
      (row.citation === null || typeof row.citation === 'object') &&
      typeof row.active === 'boolean'
    )
  })
}


export function findLowestBjjDriver(rows: readonly BjjReadinessRow[]): SuggestionDriver | null {
  if (rows.length === 0) return null
  const sums: Record<'energy' | 'stress' | 'body', number> = { energy: 0, stress: 0, body: 0 }
  for (const r of rows) {
    sums.energy += (BJJ_SCALES.gas.indexOf(r.answers.gas) / 3) * 100
    sums.stress += (BJJ_SCALES.head.indexOf(r.answers.head) / 2) * 100
    sums.body += (BJJ_SCALES.body.indexOf(r.answers.body) / 3) * 100
  }
  const avgs = (Object.entries(sums) as ['energy' | 'stress' | 'body', number][]).map(([k, v]) => [k, v / rows.length] as const)
  avgs.sort((a, b) => a[1] - b[1])
  if (avgs[0][1] === avgs[avgs.length - 1][1]) return null
  return avgs[0][0]
}

export const BJJ_SUGGESTIONS: SuggestionFile = suggestionsData as SuggestionFile

const TICKS_PREFIX = 'romrx_readiness_ticks_v1:bjj'

export function loadDailyChecklistTicks(userId: string, dateKey: string = localDateKey()): string[] {
  if (!userId || typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(`${TICKS_PREFIX}:${userId}:${dateKey}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function toggleDailyChecklistTick(userId: string, entryId: string, dateKey: string = localDateKey()): string[] {
  if (!userId || typeof window === 'undefined') return []
  const current = new Set(loadDailyChecklistTicks(userId, dateKey))
  if (current.has(entryId)) current.delete(entryId)
  else current.add(entryId)
  const next = [...current]
  try {
    window.localStorage.setItem(`${TICKS_PREFIX}:${userId}:${dateKey}`, JSON.stringify(next))
  } catch {
    // storage blocked
  }
  return next
}

// ---- Storage Adapter (Supabase RPC + localStorage fallback + migration) ----
const LOCAL_PREFIX = 'romrx_readiness_v1:bjj'
const MIGRATED_PREFIX = 'romrx_readiness_migrated_v1:bjj'

function readLocalMap(userId: string): Record<string, BjjReadinessRow> {
  if (!userId || typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PREFIX}:${userId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BjjReadinessRow>) : {}
  } catch {
    return {}
  }
}

function writeLocalMap(userId: string, map: Record<string, BjjReadinessRow>): void {
  if (!userId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${LOCAL_PREFIX}:${userId}`, JSON.stringify(map))
  } catch {
    // storage blocked
  }
}

function daysBetween(dateA: string, dateB: string): number {
  return dayIndexFromIso(dateB) - dayIndexFromIso(dateA)
}

export function computeAveragesFromHistory(
  rows: readonly BjjReadinessRow[],
  today: string = localDateKey(),
): ReadinessAveragesSummary {
  const valid = rows.filter((r) => typeof r.score === 'number' && r.checkin_date <= today)
  const w7 = valid.filter((r) => daysBetween(r.checkin_date, today) >= 0 && daysBetween(r.checkin_date, today) < 7)
  const w30 = valid.filter((r) => daysBetween(r.checkin_date, today) >= 0 && daysBetween(r.checkin_date, today) < 30)
  const avg = (list: readonly BjjReadinessRow[]) =>
    list.length === 0 ? null : Math.round((list.reduce((s, r) => s + r.score, 0) / list.length) * 100) / 100
  const sortedDates = valid.map((r) => r.checkin_date).sort()
  return {
    avg_7d: avg(w7),
    avg_30d: avg(w30),
    avg_all: avg(valid),
    count_7d: w7.length,
    count_30d: w30.length,
    count_all: valid.length,
    last_checkin_date: sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null,
  }
}

export function createLocalBjjReadinessAdapter(): BjjReadinessStorageAdapter {
  return {
    async getToday(userId, today = localDateKey()) {
      return readLocalMap(userId)[today] ?? null
    },
    async saveToday(userId, answers, today = localDateKey()) {
      const row: BjjReadinessRow = {
        checkin_date: today,
        answers,
        day_type: deriveBjjDayType(answers),
        score: scoreBjjReadiness(answers),
        saved_at: new Date().toISOString(),
      }
      const map = readLocalMap(userId)
      map[today] = row
      writeLocalMap(userId, map)
      return row
    },
    async getAverages(userId, today = localDateKey()) {
      return computeAveragesFromHistory(Object.values(readLocalMap(userId)), today)
    },
    async getHistory(userId, days = 30, today = localDateKey()) {
      return Object.values(readLocalMap(userId))
        .filter((r) => daysBetween(r.checkin_date, today) >= 0 && daysBetween(r.checkin_date, today) < days)
        .sort((a, b) => a.checkin_date.localeCompare(b.checkin_date))
    },
  }
}

export function createSupabaseBjjReadinessAdapter(
  client: Pick<SupabaseClient, 'rpc' | 'from' | 'auth'>,
): BjjReadinessStorageAdapter {
  const fallback = createLocalBjjReadinessAdapter()
  return {
    async getToday(userId, today = localDateKey()) {
      try {
        const { data, error } = await client
          .from('readiness_checkins')
          .select('checkin_date, answers, day_type, score, updated_at')
          .eq('app', 'bjj')
          .eq('checkin_date', today)
          .maybeSingle()
        if (!error && data) {
          return {
            checkin_date: String(data.checkin_date),
            answers: data.answers as BjjAnswers,
            day_type: data.day_type as BjjDayTypeSlug,
            score: Number(data.score),
            saved_at: String(data.updated_at ?? new Date().toISOString()),
          }
        }
      } catch {
        // fallback
      }
      return fallback.getToday(userId, today)
    },
    async saveToday(userId, answers, today = localDateKey()) {
      const localRow = await fallback.saveToday(userId, answers, today)
      try {
        await client.rpc('upsert_readiness_checkin', {
          p_app: 'bjj',
          p_checkin_date: today,
          p_answers: answers,
          p_day_type: localRow.day_type,
          p_score: localRow.score,
        })
      } catch {
        // staged RPC not yet applied
      }
      return localRow
    },
    async getAverages(userId, today = localDateKey()) {
      try {
        const { data, error } = await client.rpc('get_readiness_averages', {
          p_app: 'bjj',
          p_today: today,
        })
        if (!error && Array.isArray(data) && data[0]) {
          const s = data[0] as Record<string, unknown>
          return {
            avg_7d: s.avg_7d == null ? null : Number(s.avg_7d),
            avg_30d: s.avg_30d == null ? null : Number(s.avg_30d),
            avg_all: s.avg_all == null ? null : Number(s.avg_all),
            count_7d: Number(s.count_7d ?? 0),
            count_30d: Number(s.count_30d ?? 0),
            count_all: Number(s.count_all ?? 0),
            last_checkin_date: s.last_checkin_date ? String(s.last_checkin_date) : null,
          }
        }
      } catch {
        // fallback
      }
      return fallback.getAverages(userId, today)
    },
    async getHistory(userId, days = 30, today = localDateKey()) {
      try {
        const { data, error } = await client.rpc('get_readiness_history', {
          p_app: 'bjj',
          p_days: days,
          p_today: today,
        })
        if (!error && Array.isArray(data)) {
          return data.map((r: Record<string, unknown>) => ({
            checkin_date: String(r.checkin_date),
            answers: r.answers as BjjAnswers,
            day_type: r.day_type as BjjDayTypeSlug,
            score: Number(r.score),
            saved_at: String(r.updated_at ?? ''),
          }))
        }
      } catch {
        // fallback
      }
      return fallback.getHistory(userId, days, today)
    },
  }
}

export async function migrateLocalBjjHistoryToSupabase(
  client: Pick<SupabaseClient, 'rpc' | 'auth'>,
  userId: string,
): Promise<{ migrated: number; skipped: boolean }> {
  if (!userId || typeof window === 'undefined') return { migrated: 0, skipped: true }
  if (window.localStorage.getItem(`${MIGRATED_PREFIX}:${userId}`) === '1') return { migrated: 0, skipped: true }
  const { data: auth, error: authErr } = await client.auth.getUser()
  if (authErr || auth.user?.id !== userId) return { migrated: 0, skipped: true }
  const rows = Object.values(readLocalMap(userId)).sort((a, b) => a.checkin_date.localeCompare(b.checkin_date))
  let migrated = 0
  for (const row of rows) {
    const { error } = await client.rpc('upsert_readiness_checkin', {
      p_app: 'bjj',
      p_checkin_date: row.checkin_date,
      p_answers: row.answers,
      p_day_type: row.day_type,
      p_score: row.score,
    })
    if (error) return { migrated, skipped: false }
    migrated++
  }
  window.localStorage.setItem(`${MIGRATED_PREFIX}:${userId}`, '1')
  return { migrated, skipped: false }
}
