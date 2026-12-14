// Strict YouTube link validation. Accepts only:
//   https://(www.|m.)youtube.com/watch?v=ID
//   https://(www.|m.)youtube.com/shorts/ID
//   https://youtu.be/ID
// ID is exactly 11 chars [A-Za-z0-9_-]. No ports, no user info, no other hosts.
// http:// and a missing scheme are normalized to https. Stored URL is canonical.
import type { VideoKind } from './types'

export type YouTubeParse =
  | { ok: true; videoId: string; kind: VideoKind; canonicalUrl: string; embedUrl: string }
  | { ok: false; reason: 'invalid' | 'not_youtube' }

const ID_RE = /^[A-Za-z0-9_-]{11}$/
const WATCH_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])

export function parseYouTubeUrl(input: string): YouTubeParse {
  const raw = (input ?? '').trim()
  if (!raw || raw.length > 300 || /\s/.test(raw)) return { ok: false, reason: 'invalid' }
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw
  let u: URL
  try { u = new URL(withScheme) } catch { return { ok: false, reason: 'invalid' } }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'invalid' }
  if (u.username || u.password || u.port) return { ok: false, reason: 'not_youtube' }
  const host = u.hostname.toLowerCase()
  let id: string | null = null
  let kind: VideoKind = 'watch'
  if (host === 'youtu.be') {
    const m = /^\/([^/]+)\/?$/.exec(u.pathname)
    id = m ? m[1] : null
  } else if (WATCH_HOSTS.has(host)) {
    if (u.pathname === '/watch' || u.pathname === '/watch/') {
      id = u.searchParams.get('v')
    } else {
      const m = /^\/shorts\/([^/]+)\/?$/.exec(u.pathname)
      if (m) { id = m[1]; kind = 'short' }
    }
    if (id === null) return { ok: false, reason: 'invalid' }
  } else {
    return { ok: false, reason: 'not_youtube' }
  }
  if (!id || !ID_RE.test(id)) return { ok: false, reason: 'invalid' }
  const canonicalUrl = kind === 'short'
    ? 'https://www.youtube.com/shorts/' + id
    : 'https://www.youtube.com/watch?v=' + id
  return { ok: true, videoId: id, kind, canonicalUrl, embedUrl: youTubeEmbedUrl(id) }
}

export function youTubeEmbedUrl(videoId: string): string {
  if (!ID_RE.test(videoId)) throw new Error('bad video id')
  return 'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&rel=0'
}

export class VideoUrlError extends Error {
  readonly reason: 'invalid' | 'not_youtube' | 'duplicate'
  constructor(reason: 'invalid' | 'not_youtube' | 'duplicate') {
    super(reason)
    this.reason = reason
  }
}
