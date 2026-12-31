import appResultCopy from '../data/readiness-sport-copy.json'
import { ReadinessTipText } from './ReadinessTipText'
import { ReadinessTipIcon } from './ReadinessTipIcon'
import { useEffect, useState } from 'react'
import {
  GAUGE_SUGGESTIONS,
  gaugeStateFromSummary,
  localDateKey,
  selectGaugeSuggestions,
  type UnifiedCheckinRecord,
  type GaugeLevel,
  type ReadinessAveragesSummary,
  type UnifiedReadinessStorageAdapter,
} from '../lib/unifiedReadiness'
import { BJJ_READINESS_ICONS, type BjjReadinessIconName } from '../lib/bjjReadinessIcons'

function halfDialPoint(v: number, r = 80, cx = 100, cy = 100) {
  const a = Math.PI * (1 - Math.max(0, Math.min(100, v)) / 100)
  return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) }
}

const BJJ_DIAL_STOPS: readonly (readonly [number, string])[] = [
  [0, '#64748B'],
  [0.5, '#0D9488'],
  [1, '#008080'],
]
const DIAL_TICKS = Array.from({ length: 11 }, (_, i) => i * 10)
const LEVEL_NAMES: Record<GaugeLevel, string> = appResultCopy.levelNames

export function BjjOutlineIcon({ name, size = 24, className = '' }: { name: BjjReadinessIconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      dangerouslySetInnerHTML={{ __html: BJJ_READINESS_ICONS[name] }}
    />
  )
}

export function BjjReadinessGaugeCard({
  userId,
  adapter,
  refreshKey = 0,
}: {
  userId?: string
  adapter: UnifiedReadinessStorageAdapter
  refreshKey?: number
}) {
  const today = localDateKey()
  const [summary, setSummary] = useState<ReadinessAveragesSummary | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [todayRow, setTodayRow] = useState<UnifiedCheckinRecord | null>(null)
  const [tipsKey, setTipsKey] = useState<string | null>(null)
  const requestKey = JSON.stringify([userId, today, refreshKey])

  useEffect(() => {
    if (!userId) return
    let active = true
    const averages = adapter.getAverages(userId, today)
    Promise.all([averages, adapter.getToday(userId, today).then(
      (row) => ({ ok: true as const, row }),
      () => ({ ok: false as const, row: null }),
    )]).then(([res, current]) => {
      if (!active) return
      setSummary(res)
      setTodayRow(current.row)
      setTipsKey(current.ok ? requestKey : null)
      setLoaded(true)
    })
    return () => { active = false }
  }, [userId, adapter, today, refreshKey, requestKey])

  if (!userId) return null
  const state = loaded ? gaugeStateFromSummary(summary, '7d') : { empty: true as const }
  const tips = !state.empty && tipsKey === requestKey
    ? selectGaugeSuggestions(GAUGE_SUGGESTIONS.entries, state.level, userId, today, todayRow, 3, state.driver)
    : []

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      data-testid="bjj-readiness-gauge"
      aria-label="How you've been feeling on the mat"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-xs font-bold uppercase tracking-wider text-teal-700">7-day check-in average</span>
        <span className="text-[11px] text-slate-500">This won't change your position readiness.</span>
      </div>

      {!state.empty ? (
        <div className="space-y-4">
          <div className="text-center space-y-1">
            <svg viewBox="0 0 200 112" className="w-full max-w-[230px] mx-auto" role="img" aria-label={`7-day level: ${LEVEL_NAMES[state.level]}`}>
              <defs>
                <linearGradient id="bjj-readiness-grad" x1="0" x2="1">
                  {BJJ_DIAL_STOPS.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
                </linearGradient>
              </defs>
              <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#E2E8F0" strokeWidth="14" strokeLinecap="round" />
              {state.dialScore > 0 && (() => {
                const end = halfDialPoint(state.dialScore, 80)
                return <path d={`M20 100 A80 80 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`} fill="none" stroke="url(#bjj-readiness-grad)" strokeWidth="14" strokeLinecap="round" />
              })()}
              {DIAL_TICKS.map((t) => {
                const o = halfDialPoint(t, 70)
                const i = halfDialPoint(t, 63)
                return <line key={t} x1={o.x.toFixed(1)} y1={o.y.toFixed(1)} x2={i.x.toFixed(1)} y2={i.y.toFixed(1)} stroke="#CBD5E1" strokeWidth="1.5" />
              })}
              {(() => {
                const tip = halfDialPoint(state.dialScore, 66)
                return <line x1="100" y1="100" x2={tip.x.toFixed(2)} y2={tip.y.toFixed(2)} stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
              })()}
              <circle cx="100" cy="100" r="6" fill="#0F172A" />
            </svg>
            <p className="text-xl font-bold text-slate-900">{LEVEL_NAMES[state.level]}</p>
            <p className="text-xs text-slate-500">Last 7 days · {summary?.count_7d ?? 0} check-ins</p>
          </div>

          {tips.length > 0 && (
            <div className="border-t border-slate-100 pt-3 space-y-2" data-testid="bjj-readiness-suggestions">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tips for today</p>
              <ul className="space-y-2">
                {tips.map((tip) => {
                  return (
                    <li key={tip.id}>
                      <div className="flex items-start gap-2.5 text-sm text-slate-700">
<ReadinessTipIcon entry={tip} />
<span className="min-w-0"><ReadinessTipText entry={tip} /></span>
</div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-teal-200 bg-teal-50/50 p-4 text-center" data-testid="bjj-readiness-empty">
          <p className="text-sm font-semibold text-slate-800">Check in on 3 days to see how your week is going.</p>
          <p className="text-xs text-slate-500 mt-1">Checking in here won't change your position readiness.</p>
        </div>
      )}
    </section>
  )
}
