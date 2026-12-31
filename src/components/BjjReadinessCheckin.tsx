import { useEffect, useMemo, useState } from 'react'
import sportCopyData from '../data/readiness-sport-copy.json'
import {
  UNIFIED_QUESTIONS,
  UNIFIED_OPTION_SVGS,
  GAUGE_SUGGESTIONS,
  buildBjjPrepPlan,
  localDateKey,
  lookupMatrixResult,
  selectDailySuggestions,
  suggestionDisplayText,
  shouldShowDailyCheckin,
  loadDailyChecklistTicks,
  toggleDailyChecklistTick,
  type QuestionKey,
  type QuestionScore,
  type UnifiedAnswers,
  type UnifiedCheckinRecord,
  type UnifiedReadinessStorageAdapter,
} from '../lib/unifiedReadiness'
import { BjjOutlineIcon } from './BjjReadinessGaugeCard'
import type { BjjReadinessIconName } from '../lib/bjjReadinessIcons'

const SPORT_COPY = sportCopyData as { rows: Record<string, { dayFocus: string; summary: string }> }

interface BjjReadinessCheckinProps {
  userId?: string
  adapter: UnifiedReadinessStorageAdapter
  topLimitingJoint?: string | null
  readyTechniqueNames?: string[]
  developingTechniqueName?: string | null
  stuckCount?: number
  onSaved?: () => void
  onStartWarmup?: () => void
}

type FlowStep = 'checkin' | 'result' | 'prep' | 'done'

function prepBlockIcon(id: string): BjjReadinessIconName {
  if (id === 'bjj-lock-in') return 'focus-2'
  if (id === 'bjj-long-warmup') return 'bjj-body-2'
  if (id === 'bjj-base-primer') return 'bjj-body-3'
  if (id === 'bjj-easy-build') return 'fuel-1'
  if (id === 'bjj-agame') return 'grapple-comp'
  return 'grapple-hard'
}

export function BjjReadinessCheckin({
  userId,
  adapter,
  topLimitingJoint,
  onSaved,
  onStartWarmup,
}: BjjReadinessCheckinProps) {
  const today = useMemo(() => localDateKey(), [])
  const [loaded, setLoaded] = useState(false)
  const [todayRow, setTodayRow] = useState<UnifiedCheckinRecord | null>(null)
  const [skippedToday, setSkippedToday] = useState(false)
  const [step, setStep] = useState<FlowStep>('checkin')
  const [answers, setAnswers] = useState<Partial<UnifiedAnswers>>({})
  const [saving, setSaving] = useState(false)
  const [ticks, setTicks] = useState<string[]>([])

  useEffect(() => {
    if (!userId) {
      setLoaded(true)
      return
    }
    let active = true
    adapter.getToday(userId, today).then((row) => {
      if (!active) return
      setTodayRow(row)
      setTicks(loadDailyChecklistTicks('bjj', userId, today))
      setLoaded(true)
    })
    return () => { active = false }
  }, [adapter, userId, today])

  if (!loaded || !userId || step === 'done') return null
  if (step === 'checkin' && !shouldShowDailyCheckin(userId, todayRow, skippedToday)) return null

  const allAnswered =
    answers.body != null && answers.energy != null && answers.sleep != null && answers.focus != null

  const handleSelect = (key: QuestionKey, score: QuestionScore) => {
    setAnswers((prev) => ({ ...prev, [key]: score }))
  }

  const handleSubmit = async () => {
    if (!allAnswered || saving) return
    setSaving(true)
    try {
      const rec = await adapter.saveToday(userId, answers as UnifiedAnswers, {}, today)
      setTodayRow(rec)
      onSaved?.()
      setStep('result')
    } finally {
      setSaving(false)
    }
  }

  const handleSkip = () => {
    setSkippedToday(true)
    setStep('done')
  }

  const handleTick = (id: string) => {
    setTicks(toggleDailyChecklistTick('bjj', userId, id, today))
  }

  if (step === 'checkin') {
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5"
        data-testid="bjj-readiness-checkin"
        aria-label="Daily check-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Before you hit the mat</p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">Daily check-in</h2>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="text-xs font-medium text-slate-500 hover:text-slate-700 underline underline-offset-2 min-h-[36px] px-1"
            data-testid="bjj-readiness-skip"
          >
            Skip to training
          </button>
        </div>

        <div className="space-y-4">
          {UNIFIED_QUESTIONS.map((q) => (
            <div key={q.key} className="space-y-2" role="radiogroup" aria-label={q.prompt}>
              <p className="text-sm font-semibold text-slate-800">{q.prompt}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {q.options.map((label, idx) => {
                  const score = (idx + 1) as QuestionScore
                  const selected = answers[q.key] === score
                  return (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelect(q.key, score)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center transition min-h-[76px] ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-800 ring-1 ring-teal-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-7 h-7 flex items-center justify-center"
                        dangerouslySetInnerHTML={{ __html: UNIFIED_OPTION_SVGS[q.key][idx] }}
                      />
                      <span className="text-xs font-medium leading-tight">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            disabled={!allAnswered || saving}
            onClick={handleSubmit}
            data-testid="bjj-readiness-submit"
            className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'See your result'}
          </button>
          <p className="text-xs text-slate-500 sm:ml-auto">Your coach's plan comes first.</p>
        </div>
      </section>
    )
  }

  if (!todayRow) return null
  const entry = lookupMatrixResult(todayRow.overall_level, todayRow.driver)
  const copy = SPORT_COPY.rows[entry.resultId]
  const prepPlan = buildBjjPrepPlan({
    body: todayRow.body_score,
    energy: todayRow.energy_score,
    sleep: todayRow.sleep_score,
    focus: todayRow.focus_score,
  })
  const tips = selectDailySuggestions(
    GAUGE_SUGGESTIONS.entries,
    todayRow.overall_level,
    userId,
    today,
    3,
    todayRow.driver,
  )

  if (step === 'result') {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5" data-testid="bjj-readiness-result">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{copy?.dayFocus ?? entry.levelName}</p>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{entry.levelName}</span>
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">{entry.headline}</h2>
          <p className="text-sm text-slate-600">{entry.caption}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Get ready to roll</h3>
            <span className="text-xs font-semibold text-teal-700">{prepPlan.totalMinutes} min</span>
          </div>
          <p className="text-xs text-slate-600">{copy?.summary ?? entry.trainingAdjustment}</p>
          {topLimitingJoint && (
            <p className="text-xs text-slate-500">Top limiting joint: {topLimitingJoint}</p>
          )}
        </div>

        {tips.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Tips for today</h3>
            <ul className="space-y-2">
              {tips.map((tip) => {
                const checked = ticks.includes(tip.id)
                return (
                  <li key={tip.id}>
                    <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleTick(tip.id)}
                        className="mt-1 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      <span className={checked ? 'line-through text-slate-400' : ''}>{suggestionDisplayText(tip)}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={() => setStep('prep')}
            data-testid="bjj-readiness-to-prep"
            className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Get ready to roll ({prepPlan.totalMinutes} min)
          </button>
          <button
            type="button"
            onClick={() => setStep('done')}
            className="text-xs text-slate-500 hover:text-slate-700 underline underline-offset-2 sm:ml-auto"
          >
            Skip to training
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4" data-testid="bjj-readiness-prep">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Get ready to roll</p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">Your pre-class sequence</h2>
        </div>
        <span className="text-xs font-semibold text-teal-700">{prepPlan.totalMinutes} min</span>
      </div>

      <div className="space-y-2.5">
        {prepPlan.blocks.map((block) => (
          <div key={block.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
              <BjjOutlineIcon name={prepBlockIcon(block.id)} size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{block.title}</h3>
                <span className="text-xs font-semibold text-slate-600">{block.minutes} min</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">{block.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            onStartWarmup?.()
            setStep('done')
          }}
          className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Start Pre-Class Warm-Up
        </button>
        <p className="text-xs text-slate-500 sm:ml-auto">Your coach's plan comes first.</p>
      </div>
    </section>
  )
}
