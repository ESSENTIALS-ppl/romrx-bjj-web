// Build or edit my own System: an ordered chain of 2+ techniques (repo.createSystem / repo.updateSystem, owner-only).
import { useState } from 'react'
import type { BjjSystem, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnGhost, btnPrimary, card } from './helpers'

export function MySystemBuilder({ repo, techniques, onDone, editing }: { repo: TechniqueRepo; techniques: TechniqueSummary[]; onDone: (createdId?: string) => void; editing?: BjjSystem }) {
  const [name, setName] = useState(editing?.name ?? '')
  const [desc, setDesc] = useState(editing?.description ?? '')
  const [chain, setChain] = useState<string[]>(editing ? editing.nodes.map(n => n.techniqueCode).filter((c): c is string => !!c) : [])
  const [pick, setPick] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const nameOf = (code: string) => techniques.find(t => t.code === code)?.name ?? code
  const save = async () => {
    if (chain.length < 2) { setErr(COPY.PLACEHOLDER_NEED_TWO); return }
    if (!name.trim()) return
    const input = { name, description: desc || null, nodes: chain.map(c => ({ techniqueCode: c, label: nameOf(c) })) }
    const s = editing ? await repo.updateSystem(editing.id, input) : await repo.createSystem(input)
    onDone(s.id)
  }
  return (
    <div className={card} data-testid="system-builder">
      <p className="text-sm font-semibold text-charcoal">{editing ? COPY.PLACEHOLDER_EDIT_SYSTEM : COPY.PLACEHOLDER_NEW_SYSTEM}</p>
      <input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder={COPY.PLACEHOLDER_SYSTEM_NAME} aria-label={COPY.PLACEHOLDER_SYSTEM_NAME}
        className="mt-2 w-full rounded-xl border border-teal-light px-3 py-2.5 text-sm min-h-[44px]" />
      <input value={desc} onChange={e => setDesc(e.target.value)} placeholder={COPY.PLACEHOLDER_SYSTEM_DESC} aria-label={COPY.PLACEHOLDER_SYSTEM_DESC}
        className="mt-2 w-full rounded-xl border border-teal-light px-3 py-2.5 text-sm min-h-[44px]" />
      <ol className="mt-3 space-y-1.5">
        {chain.map((code, i) => (
          <li key={i} className="flex items-center justify-between gap-2 bg-surface rounded-lg px-3 py-2 text-sm">
            <span>{i + 1}. {nameOf(code)}</span>
            <button type="button" className="text-xs text-charcoal-light underline min-h-[44px] min-w-[44px]" onClick={() => setChain(c => c.filter((_, j) => j !== i))}>{COPY.PLACEHOLDER_REMOVE_STEP}</button>
          </li>
        ))}
      </ol>
      <div className="flex gap-2 mt-2">
        <select value={pick} onChange={e => setPick(e.target.value)} aria-label={COPY.PLACEHOLDER_PICK_TECHNIQUE} className="flex-1 min-w-0 rounded-xl border border-teal-light px-2 py-2 text-sm min-h-[44px] bg-white">
          <option value="">{COPY.PLACEHOLDER_PICK_TECHNIQUE}</option>
          {techniques.map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
        </select>
        <button type="button" className={btnGhost} disabled={!pick} onClick={() => { setChain(c => [...c, pick]); setPick(''); setErr(null) }}>{COPY.PLACEHOLDER_ADD_STEP}</button>
      </div>
      {err && <p role="alert" className="text-xs font-semibold text-red-tier mt-2">{err}</p>}
      <div className="flex gap-2 mt-3">
        <button type="button" className={btnPrimary} disabled={!name.trim()} onClick={save}>{COPY.PLACEHOLDER_SAVE_SYSTEM}</button>
        <button type="button" className={btnGhost} onClick={() => onDone()}>{COPY.CANCEL}</button>
      </div>
    </div>
  )
}
