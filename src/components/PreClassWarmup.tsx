import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import {
  buildPreClassWarmup,
  formatTimerMMSS,
  nextWarmupStepIndex,
  prevWarmupStepIndex,
  TOTAL_WARMUP_SECONDS,
} from '../lib/preClassWarmup';
import { cn } from '../lib/utils';

const MOBILE_STEP_LABELS: Record<string, string> = {
  hip_ir: 'Internal Rot.',
  hip_er: 'External Rot.',
  hip_abd: 'Abduction',
  shoulder_er: 'External Rot.',
  shoulder_flex: 'Flexion',
  ankle_df: 'Dorsiflexion',
  thoracic_rot: 'Rotation',
  cervical_rot: 'Rotation',
};

interface PreClassWarmupProps {
  assessment: Record<string, unknown> | null | undefined;
}

export function PreClassWarmup({ assessment }: PreClassWarmupProps) {
  const steps = useMemo(() => buildPreClassWarmup(assessment, TOTAL_WARMUP_SECONDS), [assessment]);
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(steps[0]?.durationSec ?? 100);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);

  const current = steps[stepIdx] ?? steps[0];

  const startWarmup = () => {
    setStepIdx(0);
    setSecondsLeft(steps[0]?.durationSec ?? 100);
    setCompleted(false);
    setRunning(true);
    setOpen(true);
  };

  const closeWarmup = () => {
    setRunning(false);
    setOpen(false);
  };

  const goToStep = (nextIdx: number) => {
    const safeIdx = Math.max(0, Math.min(steps.length - 1, nextIdx));
    setStepIdx(safeIdx);
    setSecondsLeft(steps[safeIdx]?.durationSec ?? 100);
    setCompleted(false);
  };

  useEffect(() => {
    if (!open || !running || completed) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (stepIdx < steps.length - 1) {
          const next = stepIdx + 1;
          setStepIdx(next);
          return steps[next]?.durationSec ?? 100;
        }
        setRunning(false);
        setCompleted(true);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, running, completed, stepIdx, steps]);

  const totalRemaining = useMemo(() => {
    if (completed) return 0;
    const future = steps.slice(stepIdx + 1).reduce((sum, s) => sum + s.durationSec, 0);
    return secondsLeft + future;
  }, [completed, secondsLeft, stepIdx, steps]);

  const overallPct = Math.min(
    100,
    Math.max(0, Math.round(((TOTAL_WARMUP_SECONDS - totalRemaining) / TOTAL_WARMUP_SECONDS) * 100)),
  );

  return (
    <>
      <section
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm"
        data-testid="pre-class-warmup-card"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-teal-dark">
              <Timer size={16} aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wide">Mat-Side Warm-Up</span>
            </div>
            <h3 className="font-display font-bold text-lg text-charcoal tracking-tight">
              5-Minute Pre-Class Warm-Up
            </h3>
            <p className="text-sm text-charcoal-light leading-relaxed">
              Targets your stiffest, most uneven joints before you step on the mat:{' '}
              <span className="font-medium text-charcoal">
                {steps.map((s) => s.jointLabel).join(', ')}
              </span>.
            </p>
          </div>
          <button
            type="button"
            onClick={startWarmup}
            data-testid="start-warmup-btn"
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-teal text-white font-semibold text-sm hover:bg-teal-dark transition-colors shadow-sm"
          >
            <Play size={16} aria-hidden="true" />
            Start 5-Min Warm-Up
          </button>
        </div>
      </section>

      {open && current && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="5-Minute Pre-Class Warm-Up"
          data-testid="warmup-modal"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            {/* Top bar */}
            <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">
                  Stiffest Joints · Step {stepIdx + 1} of {steps.length}
                </p>
                <p className="text-xs text-charcoal-light mt-0.5">
                  Total left: {formatTimerMMSS(totalRemaining)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeWarmup}
                aria-label="Close warm-up"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-charcoal-light hover:bg-surface hover:text-charcoal transition-colors"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            {/* Step progress bar */}
            <div className="h-1.5 bg-slate-100 w-full">
              <div
                className="h-full bg-teal transition-all duration-300"
                style={{ width: `${overallPct}%` }}
              />
            </div>

            {/* Body */}
            <div className="p-6 sm:p-7 space-y-6">
              {completed ? (
                <div className="text-center py-6 space-y-4">
                  <div className="w-14 h-14 rounded-full bg-teal/10 text-teal flex items-center justify-center mx-auto">
                    <Check size={28} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-2xl text-charcoal">Ready for the Mat</h3>
                    <p className="text-sm text-charcoal-light mt-1.5 max-w-sm mx-auto">
                      You completed all {steps.length} movement prep drills for your stiffest joints.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStepIdx(0);
                        setSecondsLeft(steps[0]?.durationSec ?? 100);
                        setCompleted(false);
                        setRunning(true);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl border border-slate-200 text-sm font-semibold text-charcoal hover:bg-surface transition-colors"
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      Run Again
                    </button>
                    <button
                      type="button"
                      onClick={closeWarmup}
                      className="flex-1 inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Step dots */}
                  <div className="grid grid-cols-3 gap-2">
                    {steps.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => goToStep(idx)}
                        className={cn(
                          'text-left rounded-xl px-2 sm:px-3 py-2 border transition-colors min-h-[44px] min-w-0',
                          idx === stepIdx
                            ? 'border-teal bg-teal/5'
                            : idx < stepIdx
                              ? 'border-slate-200 bg-surface text-charcoal-light'
                              : 'border-slate-200 bg-white text-charcoal-light hover:border-slate-300',
                        )}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal-light">
                          {idx + 1}. {s.jointLabel.split(' ')[0]}
                        </p>
                        <p className="text-xs font-semibold text-charcoal truncate mt-0.5">
                          <span className="sm:hidden">{MOBILE_STEP_LABELS[s.jointKey] ?? s.jointLabel}</span>
                          <span className="hidden sm:inline">{s.jointLabel}</span>
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* Large readable countdown */}
                  <div className="text-center py-2">
                    <p
                      className="font-display font-bold text-6xl sm:text-7xl tracking-tight text-charcoal tabular-nums"
                      data-testid="warmup-timer"
                    >
                      {formatTimerMMSS(secondsLeft)}
                    </p>
                    <p className="text-xs text-charcoal-light mt-2">
                      {current.jointLabel} · {current.summaryValue}
                    </p>
                  </div>

                  {/* Drill details */}
                  <div className="bg-surface rounded-2xl p-4 sm:p-5 space-y-2 border border-slate-200/80">
                    <h4 className="font-display font-bold text-base text-charcoal">{current.drillName}</h4>
                    <p className="text-sm text-charcoal leading-relaxed">{current.matCue}</p>
                    <p className="text-xs text-charcoal-light pt-1">{current.bjjCarryover}</p>
                  </div>

                  {/* Large thumb-friendly controls */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => goToStep(prevWarmupStepIndex(stepIdx))}
                      disabled={stepIdx === 0}
                      className="min-h-[52px] inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 text-sm font-semibold text-charcoal hover:bg-surface disabled:opacity-40 transition-colors"
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setRunning((r) => !r)}
                      className="min-h-[52px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors shadow-sm"
                    >
                      {running ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                      {running ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (stepIdx < steps.length - 1) {
                          goToStep(nextWarmupStepIndex(stepIdx, steps.length));
                        } else {
                          setRunning(false);
                          setCompleted(true);
                        }
                      }}
                      className="min-h-[52px] inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 text-sm font-semibold text-charcoal hover:bg-surface transition-colors"
                    >
                      {stepIdx < steps.length - 1 ? 'Next' : 'Finish'}
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={closeWarmup}
                    className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-charcoal-light hover:text-charcoal hover:bg-surface transition-colors"
                  >
                    Done
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
