// Top areas to work on. Rules: computeTopAreas (lib). Card content: Quinn v2. Chrome: Kai.
import type { TopAreasResult } from '../../lib/bjjTechnique'
import { COPY, fill } from './copy'
import { btnGhost, card } from './helpers'

export function TopAreasCard({ result, onLogDrill }: { result: TopAreasResult | null; onLogDrill?: () => void }) {
  if (!result) return null
  return (
    <div className={card} data-testid="top-areas">
      <p className="text-sm font-semibold text-charcoal">{COPY.Q_TOP_TITLE}</p>
      <p className="text-xs text-charcoal-light mt-0.5">{COPY.Q_TOP_LINE}</p>
      {result.status !== 'ready' ? (
        <div className="mt-3 space-y-3" data-testid="top-areas-locked">
          {/* No logs = New user message. Some logs but below the minimum, or minimum met with no qualifying area = Not enough data message (Kai v1 section 6, Reid T-06/T-07). */}
          <p className="text-sm text-charcoal" data-testid={'top-areas-' + result.status}>{result.status === 'empty' ? COPY.Q_TOP_NEW_USER : COPY.Q_TOP_NOT_ENOUGH}</p>
          {onLogDrill && <button type="button" className={btnGhost} onClick={onLogDrill}>{COPY.LOG_A_DRILL}</button>}
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {result.areas.map(a => (
            <li key={a.key} className="text-sm text-charcoal bg-surface rounded-xl px-3 py-2">{fill(COPY.PLACEHOLDER_TOP_AREAS_ROW_JOIN, { area: a.label, line: a.line })}</li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-charcoal-light mt-3">{COPY.Q_TOP_SMALL_PRINT}</p>
    </div>
  )
}
