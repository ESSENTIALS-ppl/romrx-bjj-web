// Share sheet: three toggles (notes, diary, videos), all OFF on every open (freshShareOptions).
// Web Share API first, copy as the fallback. Text built by the lib (buildSharePayload + composeShareText).
import { useEffect, useRef, useState } from 'react'
import { buildSharePayload, composeShareText, copyLink, freshShareOptions, publicTechniqueUrl, shareTechnique, shareTitle,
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
  const text = composeShareText(payload, url)
  const set = (k: keyof ShareOptions, v: boolean) => { setOptions(o => ({ ...o, [k]: v })); setResult(null) }
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={props.onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={COPY.SHARE_SHEET_TITLE} onClick={e => e.stopPropagation()}
        className="bg-white w-full max-w-[480px] rounded-t-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto outline-none" data-testid="share-sheet">
        <p className="font-display font-bold text-lg text-charcoal">{COPY.SHARE_SHEET_TITLE}</p>
        <p className="text-sm text-charcoal">{props.technique.name}</p>
        <Toggle k="includeNotes" on={options.includeNotes} set={set} label={COPY.SHARE_INCLUDE_NOTES} disabled={!props.note?.body} />
        <Toggle k="includeDiary" on={options.includeDiary} set={set} label={COPY.SHARE_INCLUDE_DIARY} helper={COPY.SHARE_NOTES_HELPER} disabled={!props.diary.length} />
        <Toggle k="includeVideos" on={options.includeVideos} set={set} label={COPY.SHARE_INCLUDE_VIDEOS} disabled={!props.videos.length} />
        <div className="flex gap-2 pt-1">
          <button type="button" className={cn(btnPrimary, 'flex-1')} onClick={async () => setResult(await shareTechnique(shareTitle(props.technique.name), text, url))}>{COPY.SHARE}</button>
          <button type="button" className={cn(btnGhost, 'flex-1')} onClick={async () => setResult(await copyLink(text))}>{COPY.SHARE_COPY_LINK}</button>
        </div>
        {result === 'copied' && <p role="status" className="text-sm font-semibold text-green-tier bg-green-tier-bg rounded-lg px-3 py-2">{COPY.SHARE_LINK_COPIED}</p>}
        {result === 'failed' && <div role="status" className="text-xs bg-surface rounded-lg px-3 py-2"><p>{COPY.PLACEHOLDER_SHARE_FAILED}</p><p className="font-mono break-all mt-1">{url}</p></div>}
        <button type="button" className={cn(btnGhost, 'w-full')} onClick={props.onClose}>{COPY.SHARE_DONE}</button>
      </div>
    </div>
  )
}

function Toggle({ k, on, set, label, helper, disabled }: { k: keyof ShareOptions; on: boolean; set: (k: keyof ShareOptions, v: boolean) => void; label: string; helper?: string; disabled?: boolean }) {
  return (
    <label className={cn('flex items-start justify-between gap-3 border border-teal-light rounded-xl p-3 min-h-[44px]', disabled && 'opacity-50')}>
      <span><span className="block text-sm font-semibold text-charcoal">{label}</span>{helper && <span className="block text-xs text-charcoal-light mt-0.5">{helper}</span>}</span>
      <input type="checkbox" role="switch" aria-checked={on} className="mt-1 w-5 h-5 accent-teal shrink-0" checked={on} disabled={disabled}
        onChange={e => set(k, e.target.checked)} data-testid={'toggle-' + k} />
    </label>
  )
}
