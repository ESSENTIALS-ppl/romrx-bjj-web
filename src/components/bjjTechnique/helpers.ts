// Non-component helpers for the +BJJ Technique Library UI.
import { useEffect, useState } from 'react'
import { cn } from '../../lib/utils'
import { isNewTechnique, parseYouTubeUrl, type DiaryEntry } from '../../lib/bjjTechnique'
import { COPY } from './copy'

export const btn = 'inline-flex items-center justify-center gap-1 rounded-xl text-sm font-semibold px-4 py-2.5 min-h-[44px] transition-colors disabled:opacity-50'
export const btnPrimary = cn(btn, 'bg-teal text-white hover:bg-teal-dark')
export const btnGhost = cn(btn, 'bg-white text-teal border border-teal/30 hover:bg-teal-light')
export const btnDanger = cn(btn, 'bg-red-tier text-white')
export const card = 'bg-white rounded-2xl border border-teal-light p-4'
export const chip = (on: boolean) => cn('shrink-0 inline-flex items-center justify-center text-xs font-semibold px-3 rounded-full border min-h-[44px] min-w-[44px]', on ? 'bg-teal text-white border-teal' : 'bg-white text-charcoal border-teal-light')

// NEW seed rows come from the lib (content.ts NEW_TECHNIQUE_CODES), never a code pattern.
export const isNewEscape = (code: string) => isNewTechnique(code)

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): [T | null, () => void, boolean] {
  const [v, setV] = useState<T | null>(null)
  const [n, setN] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    setFailed(false)
    Promise.resolve().then(fn).then(x => { if (live) setV(x) }, () => { if (live) setFailed(true) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return [v, () => setN(x => x + 1), failed]
}
export const todayYmd = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

/** Diary: show the edited marker when updatedAt > createdAt (the original entryDate is kept). */
export const isEdited = (e: Pick<DiaryEntry, 'createdAt' | 'updatedAt'>) => e.updatedAt > e.createdAt

export function videoErrorText(reason: 'invalid' | 'not_youtube' | 'duplicate'): string {
  return reason === 'not_youtube' ? COPY.YT_ERR_NOT_YOUTUBE : reason === 'duplicate' ? COPY.YT_ERR_DUPLICATE : COPY.YT_ERR_INVALID
}
/** Client-side check before calling the repo. Returns the inline error text or null. */
export function validateVideoInput(input: string, existing: { videoId: string }[]): string | null {
  const p = parseYouTubeUrl(input)
  if (!p.ok) return videoErrorText(p.reason)
  if (existing.some(v => v.videoId === p.videoId)) return videoErrorText('duplicate')
  return null
}
