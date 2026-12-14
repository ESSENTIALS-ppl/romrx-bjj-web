// My tags: private, owner-only tags on a technique (repo.createTag / repo.setMyTechniqueTags).
// Never in a share or on the public page (share.ts keeps system tags only).
import { useState } from 'react'
import type { Tag, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY } from './copy'
import { btnDanger, btnGhost, card, chip } from './helpers'

export function MyTagsSection({ repo, technique: t, tags, onChanged }: { repo: TechniqueRepo; technique: TechniqueSummary; tags: Tag[]; onChanged: () => void }) {
  const mine = tags.filter(x => !x.isSystem)
  const [on, setOn] = useState<string[]>(t.tagIds.filter(id => mine.some(m => m.id === id)))
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const apply = async (ids: string[]) => { setOn(ids); await repo.setMyTechniqueTags(t.code, ids); onChanged() }
  const add = async () => {
    const clean = label.trim(); if (!clean || busy) return
    setBusy(true)
    try { const tag = await repo.createTag(clean); setLabel(''); await apply([...new Set([...on, tag.id])]) } finally { setBusy(false) }
  }
  return (
    <div className={card} data-testid="my-tags">
      <p className="text-sm font-semibold text-charcoal">{COPY.PLACEHOLDER_MY_TAGS}</p>
      <p className="text-xs text-charcoal-light mt-0.5">{COPY.PLACEHOLDER_MY_TAGS_PRIVATE}</p>
      {mine.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {mine.map(m => { const sel = on.includes(m.id); return (
            <span key={m.id} className="inline-flex items-center gap-0.5 max-w-full min-w-0">
              <button type="button" aria-pressed={sel} className={cn(chip(sel), 'max-w-full wrap-anywhere text-left')}>{m.label}</button>
              <button type="button" aria-label={COPY.PLACEHOLDER_DELETE_TAG + ': ' + m.label} title={COPY.PLACEHOLDER_DELETE_TAG} className="text-charcoal-light text-base leading-none w-11 h-11 min-h-[44px] rounded-full hover:bg-surface" data-testid={'delete-tag-' + m.id}
                onClick={() => setConfirmId(m.id)}>×</button>
            </span>
          ) })}
        </div>
      )}
      {confirmId && (
        <div role="alertdialog" aria-label={COPY.PLACEHOLDER_DELETE_TAG_CONFIRM} className="mt-2 bg-red-tier-bg rounded-lg p-2.5">
          <p className="text-sm font-semibold text-red-tier">{COPY.PLACEHOLDER_DELETE_TAG_CONFIRM}</p>
          <div className="flex gap-2 mt-2">
            <button type="button" className={btnDanger} data-testid="delete-tag-yes" onClick={async () => { await repo.deleteTag(confirmId); setOn(o => o.filter(x => x !== confirmId)); setConfirmId(null); onChanged() }}>{COPY.DIARY_DELETE_YES}</button>
            <button type="button" className={btnGhost} onClick={() => setConfirmId(null)}>{COPY.DIARY_DELETE_NO}</button>
          </div>
        </div>
      )}
      <form className="flex gap-2 mt-2" onSubmit={e => { e.preventDefault(); add() }}>
        <input value={label} onChange={e => setLabel(e.target.value)} maxLength={40} placeholder={COPY.PLACEHOLDER_ADD_TAG_INPUT} aria-label={COPY.PLACEHOLDER_ADD_TAG_INPUT}
          className="flex-1 min-w-0 rounded-xl border border-teal-light px-3 py-2.5 text-sm min-h-[44px]" data-testid="add-tag-input" />
        <button type="submit" className={btnGhost} disabled={!label.trim() || busy} data-testid="add-tag">{COPY.PLACEHOLDER_ADD_TAG}</button>
      </form>
    </div>
  )
}
