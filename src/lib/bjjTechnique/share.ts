// Share a technique: a text snapshot plus a link to the PUBLIC technique page. No server share record.
// Technique content only; notes, diary and the user's video links
// are included only when that share's toggle is on. Every toggle defaults OFF per share.
import type { BjjSystem, DiaryEntry, ShareOptions, SharedTechniquePayload, TechniqueNote, TechniqueSummary, Tag, VideoLink, SystemLink } from './types'

export const SHARE_CTA_URL = 'https://romrx.io/bjj'

/** Fresh OFF options. Call every time the share sheet opens. */
/** True when Share and Copy must be disabled: diary toggle on with nothing picked. */
export function shareBlocked(o: ShareOptions): boolean {
  return o.includeDiary && o.pickedDiaryEntryIds.length === 0
}

export function freshShareOptions(): ShareOptions {
  return { includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] }
}

/** Labels used inside the shared text. UI passes Kai's strings from copy.ts. */
export interface ShareTextLabels { tags: string; from: string; leadsTo: string; notes: string; diary: string; videos: string }
export const DEFAULT_SHARE_TEXT_LABELS: ShareTextLabels = {
  tags: 'Tags:', from: 'From:', leadsTo: 'Leads to:', notes: 'My notes:', diary: 'My diary:', videos: 'My video links:',
}

export function systemLinksFor(code: string, systems: BjjSystem[]): SystemLink[] {
  const out: SystemLink[] = []
  for (const s of systems) {
    const byId = new Map(s.nodes.map(n => [n.id, n]))
    for (const n of s.nodes.filter(x => x.techniqueCode === code)) {
      const from = s.edges.filter(e => e.toNodeId === n.id).map(e => byId.get(e.fromNodeId)?.label ?? null)[0] ?? null
      const to = s.edges.filter(e => e.fromNodeId === n.id).map(e => byId.get(e.toNodeId)?.label ?? null)[0] ?? null
      out.push({ systemName: s.name, from, to })
    }
  }
  return out
}

export function buildSharePayload(args: {
  technique: TechniqueSummary
  tags: Tag[]
  systems: BjjSystem[]
  options: ShareOptions
  note: TechniqueNote | null
  diary: DiaryEntry[]
  videos: VideoLink[]
}): SharedTechniquePayload {
  const { technique, options } = args
  const tagLabels = args.tags.filter(t => technique.tagIds.includes(t.id) && t.isSystem).map(t => t.label)
  const payload: SharedTechniquePayload = {
    technique: { code: technique.code, name: technique.name, category: technique.category, belt: technique.belt },
    tags: tagLabels,
    systemLinks: systemLinksFor(technique.code, args.systems),
  }
  if (options.includeNotes === true && args.note && args.note.body.trim()) payload.notes = args.note.body
  const picked = new Set(options.pickedDiaryEntryIds ?? [])
  const chosen = args.diary.filter(d => picked.has(d.id))
  if (options.includeDiary === true && chosen.length) {
    payload.diary = [...chosen]
      .sort((a, b) => (a.entryDate < b.entryDate ? 1 : a.entryDate > b.entryDate ? -1 : (a.createdAt < b.createdAt ? 1 : -1)))
      .map(d => ({ entryDate: d.entryDate, body: d.body }))
  }
  if (options.includeVideos === true && args.videos.length) payload.videos = args.videos.map(v => ({ videoId: v.videoId, kind: v.kind }))
  return payload
}

/** Kai pick A. Never contains notes, diary text or personal data. */
export function shareText(techniqueName: string): string {
  return 'Check out ' + techniqueName + ' from my +BJJ library.'
}

/** Public technique page (no account, no user data). */
export function publicTechniqueUrl(code: string, origin: string = typeof location !== 'undefined' ? location.origin : 'https://romrxbjj.com'): string {
  return origin.replace(/\/$/, '') + '/technique/' + encodeURIComponent(code)
}

/** Text snapshot for Web Share or Copy. Personal sections only when that share's toggle was on. */
export function composeShareText(p: SharedTechniquePayload, url: string, labels: ShareTextLabels = DEFAULT_SHARE_TEXT_LABELS): string {
  const lines: string[] = [shareText(p.technique.name)]
  if (p.tags.length) lines.push(labels.tags + ' ' + p.tags.join(', '))
  for (const l of p.systemLinks) {
    const bits = [l.from ? labels.from + ' ' + l.from : '', l.to ? labels.leadsTo + ' ' + l.to : ''].filter(Boolean)
    if (bits.length) lines.push(l.systemName + ': ' + bits.join('. '))
  }
  if (p.notes) { lines.push('', labels.notes, p.notes) }
  if (p.diary && p.diary.length) {
    lines.push('', labels.diary)
    for (const d of p.diary) lines.push(formatEntryDate(d.entryDate) + ': ' + d.body)
  }
  if (p.videos && p.videos.length) {
    lines.push('', labels.videos)
    for (const v of p.videos) lines.push(v.kind === 'short' ? 'https://www.youtube.com/shorts/' + v.videoId : 'https://www.youtube.com/watch?v=' + v.videoId)
  }
  lines.push('', url)
  return lines.join('\n')
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 'Dec 14, 2026' from 'YYYY-MM-DD' (no timezone shift). */
export function formatEntryDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  if (!m) return ymd
  return MONTHS[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1]
}

export function shareTitle(techniqueName: string): string {
  const name = techniqueName.length > 45 ? techniqueName.slice(0, 42).trimEnd() + '...' : techniqueName
  return name + ' | ROMRx +BJJ'
}

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

/** Web Share API first, copy text as the fallback. */
export async function shareTechnique(title: string, text: string, url: string, nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined): Promise<ShareResult> {
  const data = { title, text, url }
  if (nav && typeof nav.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare(data))) {
    try { await nav.share(data); return 'shared' } catch (e) {
      if (e && (e as { name?: string }).name === 'AbortError') return 'cancelled'
    }
  }
  return copyLink(text, nav)
}

export async function copyLink(textOrUrl: string, nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined): Promise<ShareResult> {
  try {
    if (nav?.clipboard?.writeText) { await nav.clipboard.writeText(textOrUrl); return 'copied' }
  } catch { /* fall through */ }
  return 'failed'
}

