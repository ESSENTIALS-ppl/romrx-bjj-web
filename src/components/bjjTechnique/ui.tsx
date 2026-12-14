// Small shared components for the +BJJ Technique Library UI.
import { COPY } from './copy'
import { noteTagFor } from '../../lib/bjjTechnique'

export function NewBadge() {
  return <span className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full bg-gold-light text-delay-tier">{COPY.Q_NEW_MARKER}</span>
}
export function LegLockNote({ code }: { code: string }) {
  const note = noteTagFor(code) // Quinn v2 Note tag column (rules-vary)
  if (!note) return null
  return <p className="text-xs text-delay-tier bg-gold-light/70 rounded-lg px-2.5 py-1.5 mt-2" data-testid="leg-lock-note">{note}</p>
}
export function EmptyBox({ headline, body, action }: { headline: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="text-center bg-surface rounded-2xl p-5">
      <p className="text-sm font-semibold text-charcoal">{headline}</p>
      <p className="text-xs text-charcoal-light mt-1">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
