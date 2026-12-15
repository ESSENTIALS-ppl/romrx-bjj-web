// Share sheet: three toggles (notes, diary, videos), all OFF on every open (freshShareOptions).
// Web Share API first, copy as the fallback. Text built by the lib (buildSharePayload + composeShareText).
import { useEffect, useRef, useState } from 'react'
import { buildSharePayload, composeShareText, copyLink, formatEntryDate, freshShareOptions, publicTechniqueUrl, shareBlocked, shareTechnique, shareTitle,
  type BjjSystem, type DiaryEntry, type ShareOptions, type ShareResult, type Tag, type TechniqueNote, type TechniqueSummary, type VideoLink } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY } from './copy'
import { btnGhost, btnPrimary } from './helpers'

export function ShareSheet(props: { technique: TechniqueSummary; tags: Tag[]; systems: BjjSystem[]; note: TechniqueNote | null; diary: DiaryEntry[]; videos: VideoLink[]; onClose: () => void }) {
  // Mounted fresh on every open, so options always start from freshShareOptions() (all OFF).
  const [options, setOptions] = useState<ShareOptions>(() => freshShareOptions())
  const [result, setResult] = useState<ShareResult | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  const url = publicTechniqueUrl(props.technique.code)
  const payload = buildSharePayload({ technique: props.technique, tags: props.tags, systems: props.systems, options, note: props.note, diary: props.diary, videos: props.videos })
  const text = composeShareText(payload, url, { tags: COPY.SHARE_TEXT_TAGS_LABEL, from: 'From:', leadsTo: 'Leads to:', notes: COPY.SHARE_TEXT_NOTES_LABEL, diary: COPY.SHARE_TEXT_DIARY_LABEL, videos: COPY.SHARE_TEXT_VIDEOS_LABEL })
  const blocked = shareBlocked(options)
  // Turning the diary toggle on or off always starts with NONE picked (Jim 4:22 ADD: never shared unless the user picks).
  const set = (k: 'includeNotes' | 'includeDiary' | 'includeVideos', v: boolean) => { setOptions(o => ({ ...o, [k]: v, ...(k === 'includeDiary' ? { pickedDiaryEntryIds: [] } : {}) })); setResult(null) }
  const pick = (id: string, on: boolean) => { setOptions(o => ({ ...o, pickedDiaryEntryIds: on ? [...o.pickedDiaryEntryIds, id] : o.pickedDiaryEntryIds.filter(x => x !== id) })); setResult(null) }
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={props.onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={COPY.SHARE_SHEET_TITLE} onClick={e => e.stopPropagation()}
        className="bg-white w-full max-w-[480px] min-w-0 rounded-t-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto overflow-x-hidden outline-none" data-testid="share-sheet">
        <p className="font-display font-bold text-lg text-charcoal">{COPY.SHARE_SHEET_TITLE}</p>
        <p className="text-sm text-charcoal wrap-anywhere">{props.technique.name}</p>
        <Toggle k="includeNotes" on={options.includeNotes} set={set} label={COPY.SHARE_INCLUDE_NOTES} helper={props.note?.body ? COPY.SHARE_NOTES_HELPER : COPY.SHARE_NOTES_EMPTY_HINT} disabled={!props.note?.body} />
        <Toggle k="includeDiary" on={options.includeDiary} set={set} label={COPY.SHARE_INCLUDE_DIARY} helper={props.diary.length ? COPY.SHARE_DIARY_HELPER : COPY.SHARE_DIARY_EMPTY_HINT} disabled={!props.diary.length} />
        {options.includeDiary && props.diary.length > 0 && (
          <fieldset className="border border-teal-light rounded-xl p-3 space-y-2" data-testid="diary-picker">
            <legend className="text-sm font-semibold text-charcoal px-1">{COPY.SHARE_DIARY_PICK_HEADING}</legend>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-charcoal-light">{COPY.SHARE_DIARY_PICK_LINE}</p>
              <div className="flex gap-3 shrink-0">
                <button type="button" className="text-xs font-semibold text-teal min-h-[44px] min-w-[44px]" onClick={() => { setOptions(o => ({ ...o, pickedDiaryEntryIds: props.diary.map(d => d.id) })); setResult(null) }}>{COPY.SHARE_DIARY_PICK_SELECT_ALL}</button>
                <button type="button" className="text-xs font-semibold text-teal min-h-[44px] min-w-[44px]" onClick={() => { setOptions(o => ({ ...o, pickedDiaryEntryIds: [] })); setResult(null) }}>{COPY.SHARE_DIARY_PICK_CLEAR_ALL}</button>
              </div>
            </div>
            <ul className="space-y-1.5 max-h-56 overflow-y-auto">
              {props.diary.map(d => (
                <li key={d.id}>
                  <label className="flex items-start gap-2 text-sm min-h-[44px] py-1">
                    <input type="checkbox" className="mt-1 w-5 h-5 accent-teal shrink-0" checked={options.pickedDiaryEntryIds.includes(d.id)} onChange={e => pick(d.id, e.target.checked)} data-testid={'pick-' + d.id} />
                    <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-charcoal-light">{formatEntryDate(d.entryDate)}</span><span className="block text-charcoal line-clamp-2 wrap-anywhere">{d.body}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            {blocked && <p role="status" className="text-xs font-semibold text-red-tier" data-testid="diary-pick-none">{COPY.SHARE_DIARY_PICK_NONE_HINT}</p>}
          </fieldset>
        )}
        <Toggle k="includeVideos" on={options.includeVideos} set={set} label={COPY.SHARE_INCLUDE_VIDEOS} helper={props.videos.length ? COPY.SHARE_VIDEOS_HELPER : COPY.SHARE_VIDEOS_EMPTY_HINT} disabled={!props.videos.length} />
        <div className="flex gap-2 pt-1">
          <button type="button" disabled={blocked} className={cn(btnPrimary, 'flex-1')} onClick={async () => setResult(await shareTechnique(shareTitle(props.technique.name), text, url))}>{COPY.SHARE}</button>
          <button type="button" disabled={blocked} className={cn(btnGhost, 'flex-1')} onClick={async () => setResult(await copyLink(text))}>{COPY.SHARE_COPY_LINK}</button>
        </div>
        {result === 'copied' && <p role="status" className="text-sm font-semibold text-green-tier bg-green-tier-bg rounded-lg px-3 py-2">{COPY.SHARE_LINK_COPIED}</p>}
        {result === 'failed' && <div role="status" className="text-xs bg-surface rounded-lg px-3 py-2"><p>{COPY.PLACEHOLDER_SHARE_FAILED}</p><p className="font-mono break-all mt-1">{url}</p></div>}
        <button type="button" className={cn(btnGhost, 'w-full')} onClick={props.onClose}>{COPY.SHARE_DONE}</button>
      </div>
    </div>
  )
}

function Toggle({ k, on, set, label, helper, disabled }: { k: 'includeNotes' | 'includeDiary' | 'includeVideos'; on: boolean; set: (k: 'includeNotes' | 'includeDiary' | 'includeVideos', v: boolean) => void; label: string; helper?: string; disabled?: boolean }) {
  return (
    <label className={cn('flex items-start justify-between gap-3 border border-teal-light rounded-xl p-3 min-h-[44px]', disabled && 'opacity-50')}>
      <span><span className="block text-sm font-semibold text-charcoal">{label}</span>{helper && <span className="block text-xs text-charcoal-light mt-0.5">{helper}</span>}</span>
      <input type="checkbox" role="switch" aria-checked={on} className="mt-1 w-5 h-5 accent-teal shrink-0" checked={on} disabled={disabled}
        onChange={e => set(k, e.target.checked)} data-testid={'toggle-' + k} />
    </label>
  )
}
