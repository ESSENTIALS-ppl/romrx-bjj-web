import { useEffect, useState } from 'react'
import {
  BJJ_GAUGE_LEVELS,
  BJJ_SUGGESTIONS,
  findLowestBjjDriver,
  gaugeLevelForScore,
  loadDailyChecklistTicks,
  localDateKey,
  selectDailySuggestions,
  suggestionDisplayText,
  toggleDailyChecklistTick,
  type BjjReadinessStorageAdapter,
  type ReadinessAveragesSummary,
} from '../lib/dailyReadiness'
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

function BjjHalfDial({ value, label }: { value: number; label: string }) {
  const end = halfDialPoint(value, 80)
  const tip = halfDialPoint(value, 66)
  return (
    <svg
      viewBox="0 0 200 112"
      className="mx-auto w-full max-w-[216px]"
      role="img"
      aria-label={label}
      data-testid="bjj-readiness-dial"
    >
      <defs>
        <linearGradient id="bjj-readiness-grad" x1="0" x2="1">
          {BJJ_DIAL_STOPS.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#E2E8F0" strokeWidth="14" strokeLinecap="round" />
      {value > 0 && (
        <path
          d={`M20 100 A80 80 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`}
          fill="none"
          stroke="url(#bjj-readiness-grad)"
          strokeWidth="14"
          strokeLinecap="round"
        />
      )}
      {DIAL_TICKS.map((t) => {
        const o = halfDialPoint(t, 70)
        const i = halfDialPoint(t, 63)
        return (
          <line
            key={t}
            x1={o.x.toFixed(1)}
            y1={o.y.toFixed(1)}
            x2={i.x.toFixed(1)}
            y2={i.y.toFixed(1)}
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
        )
      })}
      <line x1="100" y1="100" x2={tip.x.toFixed(2)} y2={tip.y.toFixed(2)} stroke="#36454F" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="100" r="6" fill="#36454F" />
    </svg>
  )
}

export function BjjReadinessGaugeCard({
  userId,
  adapter,
  refreshKey = 0,
}: {
  userId: string
  adapter: BjjReadinessStorageAdapter
  refreshKey?: number
}) {
  const [summary, setSummary] = useState<ReadinessAveragesSummary | null>(null)
  const [lowestDriver, setLowestDriver] = useState<ReturnType<typeof findLowestBjjDriver>>(null)
  const today = localDateKey()
  const [ticks, setTicks] = useState<string[]>(() => loadDailyChecklistTicks(userId, today))

  useEffect(() => {
    let active = true
    Promise.all([adapter.getAverages(userId, today), adapter.getHistory(userId, 7, today)]).then(([res, hist]) => {
      if (!active) return
      setSummary(res)
      setLowestDriver(findLowestBjjDriver(hist))
    })
    return () => {
      active = false
    }
  }, [userId, adapter, today, refreshKey])

  const hasEnough = Boolean(summary && summary.count_7d >= 3 && summary.avg_7d !== null)
  const level = hasEnough ? gaugeLevelForScore(summary!.avg_7d!) : null
  const levelMeta = level ? BJJ_GAUGE_LEVELS[level] : null
  const suggestions = level ? selectDailySuggestions(BJJ_SUGGESTIONS.entries, level, userId, today, 3, lowestDriver) : []

  return (
    <section
      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      aria-labelledby="bjj-gauge-h"
      data-testid="bjj-readiness-gauge-card"
    >
      <div className="space-y-0.5">
        <h2 id="bjj-gauge-h" className="font-display font-bold text-lg text-charcoal">
          Mat Readiness
        </h2>
        <p className="text-xs text-charcoal-light">Based on your recent check-ins</p>
      </div>

      {hasEnough && levelMeta ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-surface px-4 py-3 text-center space-y-1">
            <BjjHalfDial value={summary!.avg_7d!} label={`Mat Readiness: ${levelMeta.label}`} />
            <div className="flex items-center justify-between text-[11px] font-medium text-charcoal-light max-w-[216px] mx-auto -mt-1">
              <span>Fumes</span>
              <span>Dialed in</span>
            </div>
            <p className="font-display text-lg font-bold text-charcoal pt-1" data-testid="bjj-gauge-level">
              {levelMeta.label}
            </p>
            <p className="mx-auto max-w-md text-xs text-charcoal-light">{levelMeta.caption}</p>
          </div>

          <ul className="space-y-2" data-testid="bjj-habit-checklist" data-level={levelMeta.level}>
            {suggestions.map((entry) => {
              const checked = ticks.includes(entry.id)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => setTicks(toggleDailyChecklistTick(userId, entry.id, today))}
                    className={
                      checked
                        ? 'flex w-full min-h-[44px] items-center gap-3 rounded-xl border border-teal/40 bg-teal-light/60 px-3.5 py-2 text-left text-sm text-charcoal transition-colors'
                        : 'flex w-full min-h-[44px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-left text-sm text-charcoal transition-colors hover:border-teal'
                    }
                  >
                    <span
                      className={
                        checked
                          ? 'flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal text-white text-xs'
                          : 'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-surface'
                      }
                      aria-hidden="true"
                    >
                      {checked ? '✓' : ''}
                    </span>
                    <span className={checked ? 'line-through text-charcoal-light' : ''}>
                      {suggestionDisplayText(entry)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <div
          className="rounded-xl border border-dashed border-slate-200 bg-surface/60 px-4 py-5 text-center space-y-1.5"
          data-testid="bjj-gauge-empty"
        >
          <p className="text-sm font-semibold text-charcoal">Check in before a few sessions</p>
          <p className="text-xs text-charcoal-light">Your trend shows up here after 3 check-ins in the last 7 days.</p>
        </div>
      )}
    </section>
  )
}
