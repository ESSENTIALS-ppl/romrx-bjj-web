// Top areas to work on. Rules: computeTopAreas (lib). Card content: Quinn v2. Chrome: Kai.
import { useState } from 'react'
import { X } from 'lucide-react'
import type { TopAreasResult } from '../../lib/bjjTechnique'
import { COPY, fill } from './copy'
import { card } from './helpers'

export function TopAreasCard({ result, onLogDrill }: { result: TopAreasResult | null; onLogDrill?: () => void }) {
  const [dismissed, setDismissed] = useState(false)
  if (!result) return null
  if (result.status !== 'ready') {
    if (dismissed) return null
    return (
      <div className="flex items-center gap-2 min-h-[44px] max-h-[56px] rounded-xl bg-white/70 pl-3 pr-0 border border-slate-200 text-xs text-charcoal-light" data-testid="top-areas">
        <p className="flex-1 min-w-0 truncate" data-testid={'top-areas-' + result.status} title={result.status === 'empty' ? COPY.Q_TOP_NEW_USER : COPY.Q_TOP_NOT_ENOUGH}>
          {result.status === 'empty' ? 'Log drills to see what to work on.' : 'Keep logging to see your top areas.'}
        </p>
        {onLogDrill && <button type="button" className="shrink-0 min-h-[44px] px-1 text-xs font-semibold text-teal-dark underline underline-offset-2" onClick={onLogDrill}>{COPY.LOG_A_DRILL}</button>}
        <button type="button" aria-label="Dismiss drill prompt" className="shrink-0 w-11 h-11 inline-flex items-center justify-center text-charcoal-light hover:text-charcoal" onClick={() => setDismissed(true)}><X size={15} aria-hidden="true" /></button>
      </div>
    )
  }
  return (
    <div className={card} data-testid="top-areas">
      <p className="text-sm font-semibold text-charcoal">{COPY.Q_TOP_TITLE}</p>
      <p className="text-xs text-charcoal-light mt-0.5">{COPY.Q_TOP_LINE}</p>
      <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {result.areas.map(a => (
          <li key={a.key} className="text-sm text-charcoal bg-surface rounded-xl px-3 py-2">{fill(COPY.PLACEHOLDER_TOP_AREAS_ROW_JOIN, { area: a.label, line: a.line })}</li>
        ))}
      </ul>
      <p className="text-[11px] text-charcoal-light mt-3">{COPY.Q_TOP_SMALL_PRINT}</p>
    </div>
  )
}
