// Technique diary: dated entries, newest first, edit keeps the original date, delete with confirm.
import { useState } from 'react'
import { DIARY_MAX, charCount, formatEntryDate, isYmd, type DiaryEntry, type TechniqueRepo } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY, fill } from './copy'
import { isEdited, btn, btnDanger, btnGhost, btnPrimary, card, todayYmd } from './helpers'
import { EmptyBox } from './ui'

// Live character counter: always visible once typing, red with the limit message when over. Text is never cleared.
function Counter({ n, err }: { n: number; err: string | null }) {
  const over = n > DIARY_MAX
  return (
    <div className="flex items-start justify-between gap-2">
      <p role={over || err ? 'alert' : undefined} className={cn('text-xs', over || err ? 'font-semibold text-red-tier' : 'text-charcoal-light')} data-testid="diary-limit-msg">
        {over ? fill(COPY.DIARY_TOO_LONG, { max: DIARY_MAX.toLocaleString('en-US') }) : err ?? ''}
      </p>
      <p className={cn('text-xs shrink-0', over ? 'font-semibold text-red-tier' : 'text-charcoal-light')} data-testid="diary-counter" aria-live="off">{fill(COPY.DIARY_COUNTER, { n: n.toLocaleString('en-US'), max: DIARY_MAX.toLocaleString('en-US') })}</p>
    </div>
  )
}

export function DiarySection({ repo, code, entries, reload }: { repo: TechniqueRepo; code: string; entries: DiaryEntry[] | null; reload: () => void }) {
  const [adding, setAdding] = useState(false)
  const [date, setDate] = useState(todayYmd())
  const [text, setText] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const flash = () => { setSaved(true); window.setTimeout(() => setSaved(false), 2000) }
  const add = async () => {
    if (!text.trim() || !isYmd(date) || charCount(text.trim()) > DIARY_MAX) return
    try {
      await repo.addDiaryEntry(code, { entryDate: date, body: text })
    } catch { setErr(COPY.DIARY_SAVE_FAILED); return } // keep the draft text
    setErr(null); setText(''); setAdding(false); setDate(todayYmd()); reload(); flash()
  }
  const saveEdit = async (id: string) => {
    if (!editText.trim() || charCount(editText.trim()) > DIARY_MAX) return
    try {
      await repo.updateDiaryEntry(id, editText)
    } catch { setErr(COPY.DIARY_SAVE_FAILED); return }
    setErr(null); setEditId(null); reload(); flash()
  }
  const del = async (id: string) => { await repo.deleteDiaryEntry(id); setConfirmId(null); reload() }
  return (
    <div className={card} data-testid="diary">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-charcoal">{COPY.DIARY_TITLE}</p>
          <p className="text-xs text-charcoal-light mt-0.5">{COPY.DIARY_PRIVACY}</p>
        </div>
        {!adding && entries && entries.length > 0 && <button type="button" className={cn(btnGhost, 'px-3 min-h-[44px] min-w-[44px] text-xs shrink-0')} onClick={() => setAdding(true)}>{COPY.DIARY_ADD}</button>}
      </div>
      {saved && <p role="status" className="text-xs font-semibold text-green-tier bg-green-tier-bg rounded-lg px-2.5 py-1.5 mt-2">{COPY.DIARY_SAVED}</p>}
      {adding && (
        <div className="mt-3 space-y-2 bg-surface rounded-xl p-3" data-testid="diary-add">
          <label className="text-xs font-semibold text-charcoal block">{COPY.PLACEHOLDER_DIARY_DATE_LABEL}
            <input type="date" value={date} max={todayYmd()} onChange={e => setDate(e.target.value)} className="mt-1 block w-full rounded-lg border border-teal-light px-3 py-2 text-sm min-h-[44px] bg-white" /></label>
          <textarea value={text} onChange={e => { setText(e.target.value); setErr(null) }} placeholder={COPY.DIARY_INPUT_PLACEHOLDER} rows={4} aria-label={COPY.DIARY_INPUT_PLACEHOLDER} aria-invalid={charCount(text.trim()) > DIARY_MAX}
            className={cn('w-full rounded-lg border px-3 py-2 text-sm bg-white', charCount(text.trim()) > DIARY_MAX ? 'border-red-tier' : 'border-teal-light')} />
          <Counter n={charCount(text.trim())} err={err} />
          <div className="flex gap-2">
            <button type="button" className={btnPrimary} disabled={!text.trim() || charCount(text.trim()) > DIARY_MAX} onClick={add}>{COPY.DIARY_SAVE}</button>
            <button type="button" className={btnGhost} onClick={() => { setAdding(false); setText('') }}>{COPY.CANCEL}</button>
          </div>
        </div>
      )}
      {entries && entries.length === 0 && !adding && (
        <div className="mt-3"><EmptyBox headline={COPY.DIARY_EMPTY_HEADLINE} body={COPY.DIARY_EMPTY_BODY} action={<button type="button" className={btnGhost} onClick={() => setAdding(true)}>{COPY.DIARY_ADD}</button>} /></div>
      )}
      <ol className="mt-3 space-y-2">
        {(entries ?? []).map(e => (
          <li key={e.id} className="border border-teal-light rounded-xl p-3" data-testid="diary-entry">
            <p className="text-[11px] font-semibold text-teal">{formatEntryDate(e.entryDate)}{isEdited(e) && <span className="ml-2 font-normal text-charcoal-light" data-testid="edited">{COPY.PLACEHOLDER_EDITED}</span>}</p>
            {editId === e.id ? (
              <div className="space-y-2 mt-1">
                <textarea value={editText} onChange={ev => { setEditText(ev.target.value); setErr(null) }} rows={3} aria-label={COPY.DIARY_EDIT} aria-invalid={charCount(editText.trim()) > DIARY_MAX} className={cn('w-full rounded-lg border px-3 py-2 text-sm', charCount(editText.trim()) > DIARY_MAX ? 'border-red-tier' : 'border-teal-light')} />
                <Counter n={charCount(editText.trim())} err={err} />
                <div className="flex gap-2">
                  <button type="button" className={btnPrimary} disabled={!editText.trim() || charCount(editText.trim()) > DIARY_MAX} onClick={() => saveEdit(e.id)}>{COPY.DIARY_SAVE}</button>
                  <button type="button" className={btnGhost} onClick={() => setEditId(null)}>{COPY.CANCEL}</button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-charcoal mt-1 whitespace-pre-wrap">{e.body}</p>
            )}
            {confirmId === e.id ? (
              <div role="alertdialog" aria-label={COPY.DIARY_DELETE_CONFIRM} className="mt-2 bg-red-tier-bg rounded-lg p-2.5">
                <p className="text-sm font-semibold text-red-tier">{COPY.DIARY_DELETE_CONFIRM}</p>
                <div className="flex gap-2 mt-2">
                  <button type="button" className={btnDanger} onClick={() => del(e.id)}>{COPY.DIARY_DELETE_YES}</button>
                  <button type="button" className={btnGhost} onClick={() => setConfirmId(null)}>{COPY.DIARY_DELETE_NO}</button>
                </div>
              </div>
            ) : editId !== e.id && (
              <div className="flex gap-4 mt-2">
                <button type="button" className={cn(btn, 'min-h-[44px] min-w-[44px] px-0 py-1 text-xs text-teal')} onClick={() => { setEditId(e.id); setEditText(e.body); setConfirmId(null) }}>{COPY.DIARY_EDIT}</button>
                <button type="button" className={cn(btn, 'min-h-[44px] min-w-[44px] px-0 py-1 text-xs text-charcoal-light')} onClick={() => { setConfirmId(e.id); setEditId(null) }}>{COPY.DIARY_DELETE}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
