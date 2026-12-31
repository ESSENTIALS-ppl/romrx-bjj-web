import { useEffect, useMemo, useState } from 'react'
import {
  BJJ_DAY_TYPE_META,
  buildBjjPrep,
  deriveBjjDayType,
  localDateKey,
  shouldShowBjjCheckin,
  type BjjAnswers,
  type BjjBody,
  type BjjDayIntent,
  type BjjDayTypeSlug,
  type BjjGas,
  type BjjHead,
  type BjjPrepBlock,
  type BjjReadinessRow,
  type BjjReadinessStorageAdapter,
} from '../lib/dailyReadiness'
import { BjjOutlineIcon } from './BjjReadinessGaugeCard'
import type { BjjReadinessIconName } from '../lib/bjjReadinessIcons'

const GAS_OPTS: readonly { value: BjjGas; label: string; icon: BjjReadinessIconName }[] = [
  { value: 'empty', label: 'Empty', icon: 'fuel-0' },
  { value: 'low', label: 'Low', icon: 'fuel-1' },
  { value: 'normal', label: 'Normal', icon: 'fuel-2' },
  { value: 'full', label: 'Full', icon: 'fuel-3' },
]

const HEAD_OPTS: readonly { value: BjjHead; label: string; icon: BjjReadinessIconName }[] = [
  { value: 'elsewhere', label: 'Elsewhere', icon: 'focus-0' },
  { value: 'scattered', label: 'Scattered', icon: 'focus-1' },
  { value: 'locked_in', label: 'Locked in', icon: 'focus-2' },
]

const BODY_OPTS: readonly { value: BjjBody; label: string; icon: BjjReadinessIconName }[] = [
  { value: 'beat_up', label: 'Beat up', icon: 'bjj-body-0' },
  { value: 'stiff', label: 'Stiff', icon: 'bjj-body-1' },
  { value: 'normal', label: 'Normal', icon: 'bjj-body-2' },
  { value: 'loose', label: 'Loose', icon: 'bjj-body-3' },
]

const DAY_OPTS: readonly { value: BjjDayIntent; label: string; icon: BjjReadinessIconName }[] = [
  { value: 'flow_day', label: 'Flow day', icon: 'grapple-flow' },
  { value: 'normal_day', label: 'Normal day', icon: 'grapple-normal' },
  { value: 'hard_day', label: 'Hard day', icon: 'grapple-hard' },
  { value: 'comp_week', label: 'Comp week', icon: 'grapple-comp' },
]

const PREP_BLOCK_ICON: Record<BjjPrepBlock['id'], BjjReadinessIconName> = {
  C: 'focus-2',
  A: 'bjj-body-2',
  B: 'bjj-body-3',
  D: 'fuel-1',
  E: 'grapple-hard',
  F: 'grapple-comp',
}

type Step = 'checkin' | 'result' | 'prep' | 'plan'

interface BjjReadinessCheckinProps {
  userId: string
  adapter: BjjReadinessStorageAdapter
  topLimitingJoint?: string | null
  readyTechniqueNames?: string[]
  developingTechniqueName?: string | null
  stuckCount?: number
  onSaved?: () => void
  onStartWarmup?: () => void
}

export function BjjReadinessCheckin({
  userId,
  adapter,
  topLimitingJoint,
  readyTechniqueNames = [],
  developingTechniqueName,
  stuckCount = 0,
  onSaved,
  onStartWarmup,
}: BjjReadinessCheckinProps) {
  const today = localDateKey()
  const [loading, setLoading] = useState(true)
  const [todayRow, setTodayRow] = useState<BjjReadinessRow | null>(null)
  const [skippedToday, setSkippedToday] = useState(false)
  const [step, setStep] = useState<Step>('checkin')

  const [gas, setGas] = useState<BjjGas>('normal')
  const [head, setHead] = useState<BjjHead>('scattered')
  const [body, setBody] = useState<BjjBody>('normal')
  const [day, setDay] = useState<BjjDayIntent>('normal_day')

  useEffect(() => {
    let active = true
    adapter.getToday(userId, today).then((row) => {
      if (!active) return
      setTodayRow(row)
      if (row) {
        setGas(row.answers.gas)
        setHead(row.answers.head)
        setBody(row.answers.body)
        setDay(row.answers.day)
        setStep('plan')
      } else {
        setStep('checkin')
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [userId, adapter, today])

  const activeAnswers: BjjAnswers = useMemo(() => ({ gas, head, body, day }), [gas, head, body, day])
  const dayType: BjjDayTypeSlug = skippedToday
    ? 'steady'
    : todayRow?.day_type ?? deriveBjjDayType(activeAnswers)
  const meta = BJJ_DAY_TYPE_META[dayType]
  const isCompWeek = !skippedToday && day === 'comp_week'
  const prepPlan = useMemo(() => buildBjjPrep(activeAnswers), [activeAnswers])

  if (loading) return null

  const handleSubmit = async () => {
    const saved = await adapter.saveToday(userId, activeAnswers, today)
    setTodayRow(saved)
    setSkippedToday(false)
    setStep('result')
    onSaved?.()
  }

  // Skip writes NOTHING to localStorage or RPC and gives the standard Steady plan.
  const handleSkip = () => {
    setSkippedToday(true)
    setStep('plan')
  }

  const showCheckin = shouldShowBjjCheckin(userId, todayRow, skippedToday)

  // Step 1: Check-in (bjj-1)
  if (showCheckin && step === 'checkin') {
    return (
      <section
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
        aria-labelledby="bjj-checkin-h"
        data-testid="bjj-readiness-checkin"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="bjj-checkin-h" className="font-display font-bold text-xl text-charcoal">
              Before class
            </h2>
            <p className="text-xs text-charcoal-light">My Game</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-charcoal-light">
            <BjjOutlineIcon name="calendar-days" size={16} />
            Once a day
          </span>
        </div>

        <div className="space-y-4">
          <QuestionRow label="How's your gas tank?" options={GAS_OPTS} value={gas} onChange={setGas} cols={4} />
          <QuestionRow label="Where's your head at?" options={HEAD_OPTS} value={head} onChange={setHead} cols={3} />
          <QuestionRow label="How does your body feel?" options={BODY_OPTS} value={body} onChange={setBody} cols={4} />
          <QuestionRow label="What kind of day is it?" options={DAY_OPTS} value={day} onChange={setDay} cols={4} />
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleSubmit}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-4 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
            data-testid="bjj-checkin-submit"
          >
            <span>See today&apos;s training</span>
            <BjjOutlineIcon name="arrow-right" size={18} />
          </button>
          <div className="text-center">
            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[40px] text-xs font-medium text-teal-dark underline underline-offset-4"
              data-testid="bjj-checkin-skip"
            >
              Skip and use the standard plan
            </button>
          </div>
        </div>
      </section>
    )
  }

  // Step 2: Focus reveal (bjj-2)
  if (step === 'result') {
    const subhead = isCompWeek ? 'Sharpen the A-game' : meta.subhead
    const line = isCompWeek
      ? "Comp coming up. Tighten what already works. This isn't the week for new stuff."
      : meta.line

    return (
      <section
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
        aria-labelledby="bjj-result-h"
        data-testid="bjj-readiness-result"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="bjj-result-h" className="font-display font-bold text-lg text-charcoal">
            My Game
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-charcoal-light">
            <BjjOutlineIcon name="calendar-days" size={16} />
            Once a day
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl bg-[#F5F1E8] p-4 text-center">
          <img
            src="/readiness/bjj-stance-v2.png"
            alt="Grappling stance"
            className="mx-auto h-44 w-44 object-contain"
          />
        </div>

        <div className="space-y-1.5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">Training Day Focus</p>
          <h3 className="font-display text-2xl font-bold text-teal" data-testid="bjj-day-type-heading">
            {meta.label}
          </h3>
          <p className="text-sm font-semibold text-charcoal">{subhead}</p>
          <p className="mx-auto max-w-md text-sm text-charcoal-light">{line}</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl border border-slate-200 bg-surface/60 p-3 space-y-1">
            <div className="mx-auto flex h-7 w-7 items-center justify-center text-teal">
              <BjjOutlineIcon name="timer" size={20} />
            </div>
            <p className="text-xs font-medium text-charcoal">{meta.warmupChip}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-surface/60 p-3 space-y-1">
            <div className="mx-auto flex h-7 w-7 items-center justify-center text-teal">
              <BjjOutlineIcon name="technique-card" size={20} />
            </div>
            <p className="text-xs font-medium text-charcoal">{meta.techChip}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-surface/60 p-3 space-y-1">
            <div className="mx-auto flex h-7 w-7 items-center justify-center text-teal">
              <BjjOutlineIcon name={meta.roundsIcon} size={20} />
            </div>
            <p className="text-xs font-medium text-charcoal">{meta.roundsChip}</p>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setStep('prep')}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-4 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
            data-testid="bjj-see-training-btn"
          >
            <span>See today&apos;s training</span>
            <BjjOutlineIcon name="arrow-right" size={18} />
          </button>
          <p className="text-center text-xs text-charcoal-light">Your coach&apos;s plan comes first.</p>
        </div>
      </section>
    )
  }

  // Step 3: Get ready prep step (prep-dante-bjj.md + review-prep-gauge-dante.md)
  if (step === 'prep') {
    return (
      <section
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
        aria-labelledby="bjj-prep-h"
        data-testid="bjj-readiness-prep"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="bjj-prep-h" className="font-display font-bold text-xl text-charcoal">
              Get ready
            </h2>
            <p className="text-xs text-charcoal-light">Before you step on the mat</p>
          </div>
          <span className="rounded-full bg-teal-light px-3 py-1 text-xs font-semibold text-teal-dark">
            {prepPlan.totalMinutes} min
          </span>
        </div>

        {prepPlan.note && (
          <p className="rounded-xl bg-surface px-3.5 py-2.5 text-sm text-charcoal">{prepPlan.note}</p>
        )}

        <ol className="space-y-3">
          {prepPlan.blocks.map((block) => (
            <li key={block.id} className="rounded-xl border border-slate-200 bg-surface/50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-light text-teal-dark">
                    <BjjOutlineIcon name={PREP_BLOCK_ICON[block.id]} size={20} />
                  </span>
                  <h3 className="font-display text-base font-bold text-charcoal">{block.title}</h3>
                </div>
                <span className="text-xs font-semibold text-teal-dark">{block.minutes} min</span>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-charcoal">
                {block.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => setStep('plan')}
            className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-4 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
            data-testid="bjj-prep-continue"
          >
            <span>See today&apos;s training</span>
            <BjjOutlineIcon name="arrow-right" size={18} />
          </button>
          <button
            type="button"
            onClick={() => setStep('plan')}
            className="min-h-[48px] rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-charcoal hover:border-teal"
            data-testid="bjj-prep-skip"
          >
            Skip prep
          </button>
        </div>
        <p className="text-center text-xs text-charcoal-light">Your coach&apos;s plan comes first.</p>
      </section>
    )
  }

  // Step 4: Adjusted plan (bjj-3)
  const techniqueText = isCompWeek
    ? 'Only your A-game Ready techniques and the chains between them.'
    : meta.techniqueLine
  const roundsText = isCompWeek
    ? dayType === 'full_send'
      ? 'Competition-pace rounds.'
      : dayType === 'pull_back'
        ? 'Light situational sparring and drilling your entries.'
        : meta.roundsLine
    : meta.roundsLine

  return (
    <section
      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      aria-labelledby="bjj-plan-h"
      data-testid="bjj-readiness-plan"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-dark">
            <BjjOutlineIcon name={meta.focusIcon} size={16} />
            <span data-testid="bjj-plan-day-type">
              {meta.label} · {isCompWeek ? 'Sharpen the A-game' : meta.subhead}
            </span>
          </p>
          <h2 id="bjj-plan-h" className="font-display font-bold text-xl text-charcoal">
            Today&apos;s training
          </h2>
        </div>
        {!skippedToday && (
          <button
            type="button"
            onClick={() => setStep('prep')}
            className="text-xs font-semibold text-teal-dark underline underline-offset-4"
          >
            Get ready ({prepPlan.totalMinutes} min)
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-surface/50 p-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-light text-teal-dark">
          <BjjOutlineIcon name="timer" size={20} />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-charcoal">Warm-up</p>
          <p className="text-sm text-charcoal-light">{meta.warmupLine}</p>
          {topLimitingJoint && (
            <p className="text-xs font-medium text-teal-dark">Top limiting joint from Base: {topLimitingJoint}</p>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="bg-[#F5F1E8] p-4 text-center">
          <img
            src="/readiness/bjj-guard-v2.png"
            alt="Seated open guard"
            className="mx-auto h-40 w-40 object-contain"
          />
        </div>
        <div className="p-4 space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-dark">
            <BjjOutlineIcon name="technique-card" size={16} />
            <span>Technique focus</span>
          </p>
          <p className="text-sm font-semibold text-charcoal">{techniqueText}</p>
          {dayType === 'steady' && developingTechniqueName && (
            <p className="text-xs text-teal-dark">Suggested Developing technique: {developingTechniqueName}</p>
          )}
          {dayType === 'pull_back' && readyTechniqueNames.length > 0 && (
            <p className="text-xs text-teal-dark">Ready techniques: {readyTechniqueNames.slice(0, 3).join(', ')}</p>
          )}
          {dayType === 'full_send' && stuckCount > 0 && (
            <p className="text-xs text-teal-dark">Stuck in Sparring flags to test live: {stuckCount}</p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-surface/50 p-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-light text-teal-dark">
          <BjjOutlineIcon name={meta.roundsIcon} size={20} />
        </span>
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-charcoal">Rounds</p>
          <p className="text-sm text-charcoal-light">{roundsText}</p>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={() => onStartWarmup?.()}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal px-4 py-3 text-sm font-semibold text-white hover:bg-teal-dark transition-colors"
          data-testid="bjj-start-warmup"
        >
          <span>Start warm-up</span>
          <BjjOutlineIcon name="play" size={16} />
        </button>
        <p className="text-center text-xs text-charcoal-light">Your coach&apos;s plan comes first.</p>
      </div>
    </section>
  )
}

function QuestionRow<T extends string>({
  label,
  options,
  value,
  onChange,
  cols,
}: {
  label: string
  options: readonly { value: T; label: string; icon: BjjReadinessIconName }[]
  value: T
  onChange: (next: T) => void
  cols: 3 | 4
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-charcoal">{label}</legend>
      <div className={cols === 3 ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-4 gap-2'}>
        {options.map((opt) => {
          const selected = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(opt.value)}
              className={
                selected
                  ? 'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border border-teal bg-teal px-2 py-2.5 text-center text-xs font-semibold text-white shadow-sm transition-colors'
                  : 'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-surface/50 px-2 py-2.5 text-center text-xs font-medium text-charcoal transition-colors hover:border-teal'
              }
            >
              <BjjOutlineIcon name={opt.icon} size={22} />
              <span className="leading-tight">{opt.label}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
