import { useMemo, useState } from 'react';
import { Calendar, Clock, Trash2 } from 'lucide-react';
import {
  computeMatLogStats,
  todayLocalYMD,
  type MatRuleset,
  type MatSessionEntry,
} from '../lib/matLog';
import { cn } from '../lib/utils';

interface MatLogTabProps {
  entries: MatSessionEntry[];
  loading?: boolean;
  onAdd: (input: { sessionDate: string; durationMinutes: number; ruleset: MatRuleset; notes?: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const DURATION_CHIPS = [60, 90, 120] as const;

export function MatLogTab({ entries, loading, onAdd, onDelete }: MatLogTabProps) {
  const [sessionDate, setSessionDate] = useState(() => todayLocalYMD());
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [customMinutes, setCustomMinutes] = useState('');
  const [ruleset, setRuleset] = useState<MatRuleset>('gi');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => computeMatLogStats(entries), [entries]);

  const effectiveMinutes = customMinutes.trim()
    ? Math.max(1, Math.min(600, Number(customMinutes) || 60))
    : durationMinutes;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onAdd({
        sessionDate,
        durationMinutes: effectiveMinutes,
        ruleset,
        notes,
      });
      setNotes('');
      setCustomMinutes('');
    } finally {
      setSaving(false);
    }
  };

  const rulesetLabel = (r: MatRuleset) => (r === 'gi' ? 'Gi' : r === 'nogi' ? 'No-Gi' : 'Gi + No-Gi');

  return (
    <div className="space-y-5" data-testid="mat-log-tab">
      {/* Clean summary strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-charcoal-light font-medium">Total Mat Time</p>
          <p className="font-display font-bold text-2xl text-charcoal mt-1 tabular-nums">
            {stats.totalHours}h
          </p>
          <p className="text-xs text-charcoal-light mt-0.5">
            {stats.totalSessions} {stats.totalSessions === 1 ? 'class' : 'classes'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-charcoal-light font-medium">Gi / No-Gi Split</p>
          <p className="font-display font-bold text-2xl text-charcoal mt-1 tabular-nums">
            {stats.totalMinutes > 0 ? `${stats.giPct}/${stats.nogiPct}` : '0/0'}
          </p>
          <p className="text-xs text-charcoal-light mt-0.5">
            {stats.totalMinutes > 0 ? '% Gi / % No-Gi' : 'Log a class'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs text-charcoal-light font-medium">Weekly Streak</p>
          <p className="font-display font-bold text-2xl text-charcoal mt-1 tabular-nums">
            {stats.weeklyStreak}w
          </p>
          <p className="text-xs text-charcoal-light mt-0.5">
            {stats.sessionsThisWeek} this week
          </p>
        </div>
      </div>

      {/* Fast 2-tap mat log form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs"
      >
        <div>
          <h2 className="font-display font-bold text-lg text-charcoal tracking-tight">Log Mat Time</h2>
          <p className="text-sm text-charcoal-light mt-0.5">
            Pick duration and ruleset, then tap Log Class.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Duration chips + custom */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-charcoal">Duration</label>
            <div className="flex items-center gap-2">
              {DURATION_CHIPS.map((mins) => {
                const active = !customMinutes.trim() && durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(mins);
                      setCustomMinutes('');
                    }}
                    className={cn(
                      'flex-1 min-h-[44px] rounded-xl text-sm font-semibold border transition-colors',
                      active
                        ? 'bg-teal text-white border-teal'
                        : 'bg-surface text-charcoal border-slate-200 hover:border-teal/50',
                    )}
                  >
                    {mins}m
                  </button>
                );
              })}
              <input
                type="number"
                min={5}
                max={600}
                inputMode="numeric"
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                placeholder="Min"
                aria-label="Custom minutes"
                className="w-20 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-charcoal bg-white focus:outline-none focus:border-teal"
              />
            </div>
          </div>

          {/* Ruleset toggle */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-charcoal">Format</label>
            <div className="grid grid-cols-3 gap-2">
              {([['gi', 'Gi'], ['nogi', 'No-Gi'], ['both', 'Both']] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRuleset(val)}
                  className={cn(
                    'min-h-[44px] rounded-xl text-sm font-semibold border transition-colors',
                    ruleset === val
                      ? 'bg-teal text-white border-teal'
                      : 'bg-surface text-charcoal border-slate-200 hover:border-teal/50',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="mat-log-date" className="block text-xs font-semibold text-charcoal">Date</label>
            <input
              id="mat-log-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-charcoal bg-white focus:outline-none focus:border-teal"
            />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label htmlFor="mat-log-note" className="block text-xs font-semibold text-charcoal">
              Short note (optional)
            </label>
            <input
              id="mat-log-note"
              type="text"
              maxLength={240}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Half guard drilling + 4 rounds"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm text-charcoal bg-white focus:outline-none focus:border-teal"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          data-testid="submit-mat-log-btn"
          className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal text-white text-sm font-semibold hover:bg-teal-dark transition-colors disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Log Class'}
        </button>
      </form>

      {/* Recent sessions */}
      <section className="space-y-2.5">
        <h3 className="font-display font-bold text-base text-charcoal">Recent Classes</h3>
        {loading ? (
          <p className="text-sm text-charcoal-light py-4">Loading mat log...</p>
        ) : entries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
            <p className="text-sm font-semibold text-charcoal">No classes logged yet</p>
            <p className="text-xs text-charcoal-light mt-1">
              Log your first session above to track mat hours, Gi/No-Gi split, and weekly consistency.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {entries.slice(0, 20).map((entry) => (
              <div key={entry.id} className="px-4 py-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-charcoal">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={13} className="text-teal-dark" aria-hidden="true" />
                      {entry.sessionDate}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} className="text-teal-dark" aria-hidden="true" />
                      {entry.durationMinutes}m
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-surface text-charcoal-light border border-slate-200">
                      {rulesetLabel(entry.ruleset)}
                    </span>
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-charcoal-light leading-relaxed wrap-anywhere">{entry.notes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  aria-label="Delete session"
                  className="shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-charcoal-light hover:text-red-tier hover:bg-red-tier-bg/40 transition-colors"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
