import { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { TechniqueEligibility } from '../hooks/useProfile';
import { rankStarterSystems, type RankedStarterSystem } from '../lib/starterSystems';
import { cn } from '../lib/utils';

interface StarterSystemsSectionProps {
  eligibility: TechniqueEligibility[];
  savedPlanNames: string[];
  onAddStarterSystem: (system: RankedStarterSystem) => Promise<void> | void;
}

export function StarterSystemsSection({
  eligibility,
  savedPlanNames,
  onAddStarterSystem,
}: StarterSystemsSectionProps) {
  const systems = useMemo(() => rankStarterSystems(eligibility), [eligibility]);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<string[]>([]);

  if (systems.length === 0) return null;

  const savedSet = new Set(savedPlanNames.map((n) => n.trim().toLowerCase()));

  const handleAdd = async (sys: RankedStarterSystem) => {
    setAddingId(sys.id);
    try {
      await onAddStarterSystem(sys);
      setAddedIds((prev) => (prev.includes(sys.id) ? prev : [...prev, sys.id]));
    } finally {
      setAddingId(null);
    }
  };

  return (
    <section className="space-y-3" data-testid="starter-systems-section">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">
        <div>
          <h2 className="font-display font-bold text-lg text-charcoal tracking-tight">
            Built for Your Current Mobility
          </h2>
          <p className="text-sm text-charcoal-light">
            Starter A-game systems ranked by your live Ready percentage from Base ROM.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {systems.map((sys) => {
          const isSaved = addedIds.includes(sys.id) || savedSet.has(sys.name.trim().toLowerCase());
          const isBusy = addingId === sys.id;
          return (
            <div
              key={sys.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-dark">
                      {sys.bucket === 'play_today' ? 'Play Today' : 'Build Next'}
                    </p>
                    <h3 className="font-display font-bold text-base text-charcoal leading-snug mt-0.5">
                      {sys.name}
                    </h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-lg font-bold text-charcoal leading-none tabular-nums">
                      {sys.readyPct}%
                    </p>
                    <p className="text-[11px] text-charcoal-light mt-1">Ready</p>
                  </div>
                </div>

                <p className="text-xs text-charcoal-light leading-relaxed">{sys.tagline}</p>

                {/* Clean progress bar */}
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      sys.readyPct >= 60 ? 'bg-teal' : 'bg-amber-500',
                    )}
                    style={{ width: `${sys.readyPct}%` }}
                  />
                </div>

                <p className="text-xs text-charcoal-light">
                  {sys.readyCount} of {sys.totalCount} Ready
                  {sys.developingCount > 0 ? ` · ${sys.developingCount} Developing` : ''}
                  {sys.unratedCount > 0 ? ` · ${sys.unratedCount} Unrated` : ''}
                </p>
              </div>

              <button
                type="button"
                disabled={isSaved || isBusy}
                onClick={() => handleAdd(sys)}
                data-testid={`add-starter-${sys.id}`}
                className={cn(
                  'w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors',
                  isSaved
                    ? 'bg-teal/10 text-teal-dark border border-teal/20 cursor-default'
                    : 'bg-surface text-charcoal border border-slate-200 hover:border-teal hover:text-teal-dark',
                )}
              >
                {isSaved ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                {isSaved ? 'Added to My Game' : isBusy ? 'Adding...' : 'Add to My Game'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
