import { ReadinessPlanIcon, ReadinessArrow } from './ReadinessPlanIcon'
import { ReadinessPrepIcon } from './ReadinessPrepIcon'
import { ReadinessTipText } from './ReadinessTipText'
import { useEffect, useMemo, useState } from 'react'
import sportCopyData from '../data/readiness-sport-copy.json'
import {
  UNIFIED_QUESTIONS,
  mapConfiguredAnswers,
  GAUGE_SUGGESTIONS,
  buildBjjPrepPlan,
  localDateKey,
  lookupMatrixResult,
  selectDailySuggestions,
  shouldShowDailyCheckin,
  type QuestionScore,
  type UnifiedCheckinRecord,
  type UnifiedReadinessStorageAdapter,
} from '../lib/unifiedReadiness'
import { BjjOutlineIcon } from './BjjReadinessGaugeCard'
import type { BjjReadinessIconName } from '../lib/bjjReadinessIcons'
import { BJJ_TIGHTEST_LINES } from '../lib/preClassWarmup'

const SPORT_COPY = sportCopyData as {
  rows: Record<string, {
    dayFocus: string; headline: string; caption: string; levelName: string;
    displayTraining: string; getReady?: string; standardDay?: {
      dayFocus?: string; headline: string; caption: string; levelName?: string;
      displayTraining: string; getReady: string
    }
  }>
  prepBlocks: Record<string, { title: string; detail: string; extraLightDetail?: string }>
  dayLabels?: Record<string, string>
}

interface BjjReadinessCheckinProps {
  userId?: string
  adapter: UnifiedReadinessStorageAdapter
  /** Joint key of the top warm-up joint, or null when there are no Base measurements. */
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
  const [answers, setAnswers] = useState<Partial<Record<string, QuestionScore>>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!userId) return
    let active = true
    adapter.getToday(userId, today).then((row) => {
      if (!active) return
      setTodayRow(row)
      setLoaded(true)
    })
    return () => { active = false }
  }, [adapter, userId, today])

  if (!loaded || !userId || step === 'done') return null
  if (step === 'checkin' && !shouldShowDailyCheckin(userId, todayRow, skippedToday)) return null

  const mappedAnswers = mapConfiguredAnswers(answers)
  const allAnswered = mappedAnswers !== null

  const handleSelect = (key: string, score: QuestionScore) => {
    setAnswers((prev) => ({ ...prev, [key]: score }))
  }

  const handleSubmit = async () => {
    if (!mappedAnswers || saving) return
    setSaving(true)
    try {
      const rec = await adapter.saveToday(userId, mappedAnswers, {}, today)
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


  if (step === 'checkin') {
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 space-y-5"
        data-testid="bjj-readiness-checkin"
        aria-label="Daily check-in"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-teal-700">Before you hit the mat</p>
            <h2 className="text-[26px] leading-tight font-bold text-[#36454F] mt-1">Daily check-in</h2>
          </div>
        </div>

        <div className="space-y-4">
          {UNIFIED_QUESTIONS.map((q) => (
            <div key={q.id} className="space-y-2" role="radiogroup" aria-label={q.prompt}>
              <p className="text-sm font-semibold text-slate-800">{q.prompt}</p>
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {q.choices.map(({ label, icon, score }) => {
                  
                  const selected = answers[q.id] === score
                  return (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelect(q.id, score)}
                      className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-3 sm:p-3 min-w-0 text-center transition min-h-[76px] ${
                        selected
                          ? 'border-teal-700 bg-teal-700 text-white ring-1 ring-teal-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={'w-[34px] h-[34px] shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full ' + (selected ? 'text-white' : 'text-teal-700')}
                        dangerouslySetInnerHTML={{ __html: icon }}
                      />
                      <span className="text-xs font-medium leading-tight">{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled={!allAnswered || saving}
            onClick={handleSubmit}
            data-testid="bjj-readiness-submit"
            className="w-full rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            {saving ? 'Saving...' : 'See my results'}
          <ReadinessArrow />
          </button>
          <button
            type="button"
            onClick={handleSkip}
            className="self-center text-xs text-teal-700 hover:text-slate-700 underline underline-offset-2 min-h-[36px] px-1 text-center font-semibold"
            data-testid="bjj-readiness-skip"
          >
            Skip to training
          </button>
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
      <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 space-y-5" data-testid="bjj-readiness-result">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[26px] leading-tight font-bold text-[#36454F]">Your results</p>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">{copy.levelName}</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
          <h2 data-result-part="headline" className="text-[29px] leading-[1.1] font-bold text-teal-700 [text-wrap:balance]">{copy.headline}</h2>
          <p className="text-sm text-slate-600" data-result-part="caption">{copy.caption}</p>
        </div>

        <div className="rounded-xl border border-transparent bg-teal-50 p-4 space-y-3" data-result-part="prep">
          <div className="flex items-center gap-3" data-result-part="plan-row">
            <ReadinessPlanIcon name={'bjj-prep-mat'} />
            <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">{prepPlan.blocks.find((block) => block.kind === 'warmup')?.title ?? prepPlan.blocks[0]?.title}</h3>
            <span className="text-xs font-semibold text-teal-700">{prepPlan.totalMinutes} min</span>
          </div>
          {entry.resultId === 'l2-sleep' && prepPlan.blocks.some((block) => block.id === 'bjj-base-primer') && (
            <p className="text-xs text-slate-600" data-result-part="prep-detail">Start at an easy pace.</p>
          )}
          {entry.resultId === 'l4-none' && (
            <p className="text-xs text-slate-600" data-result-part="prep-detail">Then optional Sharpen Up (2 min).</p>
          )}
          {topLimitingJoint && BJJ_TIGHTEST_LINES[topLimitingJoint] && (
            <p className="text-xs text-slate-500" data-testid="bjj-readiness-tightest">{BJJ_TIGHTEST_LINES[topLimitingJoint]}</p>
          )}

          </div>
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-1" data-result-part="training-row">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Today's training</span>
            <h3 className="text-base font-bold text-slate-900">{copy.dayFocus}</h3>
          </div>
          <p className="text-xs text-slate-600" data-result-part="training">{copy.displayTraining}</p>
        </div>
        </div>

        {tips.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-base font-bold text-[#36454F]">Tips for today</h3>
            <ul className="rounded-xl border border-slate-200 divide-y divide-slate-200 bg-white">
              {tips.map((tip) => {
                return (
                  <li key={tip.id} className="px-3.5 py-2.5">
                    <div className="text-sm text-slate-700"><ReadinessTipText entry={tip} /></div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setStep('prep')}
            data-testid="bjj-readiness-to-prep"
            className="w-full rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 inline-flex items-center justify-center gap-2"
          >
            Get ready to roll
          <ReadinessArrow />
          </button>
          <div className="flex items-center justify-center gap-1 whitespace-nowrap text-xs text-slate-500" data-testid="bjj-readiness-result-skip">
            <button
              type="button"
              onClick={() => setStep('done')}
              className="text-teal-700 font-semibold hover:text-slate-700 underline underline-offset-2 text-center"
            >
              Skip
            </button>
            <span>· Your coach's plan comes first.</span>
          </div>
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
              {['bjj-base-primer', 'bjj-long-warmup', 'bjj-lock-in', 'bjj-agame', 'bjj-sharpen-up'].includes(block.id)
                ? <ReadinessPrepIcon id={block.id} />
                : <BjjOutlineIcon name={prepBlockIcon(block.id)} size={22} />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{SPORT_COPY.prepBlocks[block.id].title}</h3>
                <span className="text-xs font-semibold text-slate-600">{block.minutes} min</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">{block.id === 'bb-ramp-up' && todayRow.sleep_score === 1 ? SPORT_COPY.prepBlocks[block.id].extraLightDetail : SPORT_COPY.prepBlocks[block.id].detail}</p>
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
