// One pinned note per technique (separate store from the diary, DATA-CONTRACT-v1).
import { useState } from 'react'
import type { TechniqueRepo } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnDanger, btnGhost, btnPrimary, card, useLoad } from './helpers'

export function NoteSection({ repo, code }: { repo: TechniqueRepo; code: string }) {
  const [note, reload] = useLoad(() => repo.getNote(code), [code])
  const [draft, setDraft] = useState<string | null>(null)
  const body = draft ?? note?.body ?? ''
  const setBody = (v: string) => setDraft(v)
  const [saved, setSaved] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const clear = async () => { await repo.deleteNote(code); setDraft(null); setConfirm(false); reload() }
  const save = async () => { if (!body.trim()) return; await repo.saveNote(code, body); setDraft(null); reload(); setSaved(true); window.setTimeout(() => setSaved(false), 2000) }
  return (
    <div className={card}>
      <p className="text-sm font-semibold text-charcoal">{COPY.PLACEHOLDER_NOTE_TITLE}</p>
      <textarea value={body} onChange={e => setBody(e.target.value)} rows={3} placeholder={COPY.PLACEHOLDER_NOTE_INPUT} aria-label={COPY.PLACEHOLDER_NOTE_TITLE}
        className="mt-2 w-full rounded-lg border border-teal-light px-3 py-2 text-sm" />
      <div className="flex items-center gap-3 mt-2">
        <button type="button" className={btnPrimary} disabled={!body.trim() || body === (note?.body ?? '')} onClick={save}>{COPY.PLACEHOLDER_NOTE_SAVE}</button>
        {saved && <span role="status" className="text-xs font-semibold text-green-tier">{COPY.PLACEHOLDER_NOTE_SAVED}</span>}
        {note?.body && !confirm && <button type="button" className="text-xs font-semibold text-charcoal-light underline min-h-[44px] min-w-[44px]" onClick={() => setConfirm(true)} data-testid="clear-note">{COPY.PLACEHOLDER_NOTE_CLEAR}</button>}
      </div>
      {confirm && (
        <div role="alertdialog" aria-label={COPY.PLACEHOLDER_NOTE_CLEAR_CONFIRM} className="mt-2 bg-red-tier-bg rounded-lg p-2.5">
          <p className="text-sm font-semibold text-red-tier">{COPY.PLACEHOLDER_NOTE_CLEAR_CONFIRM}</p>
          <div className="flex gap-2 mt-2">
            <button type="button" className={btnDanger} onClick={clear} data-testid="clear-note-yes">{COPY.DIARY_DELETE_YES}</button>
            <button type="button" className={btnGhost} onClick={() => setConfirm(false)}>{COPY.DIARY_DELETE_NO}</button>
          </div>
        </div>
      )}
    </div>
  )
}
