// Video links: add with strict YouTube validation, embed only after tap (youtube-nocookie).
import { useState } from 'react'
import { youTubeEmbedUrl, VideoUrlError, type TechniqueRepo, type VideoLink } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY } from './copy'
import { btnGhost, btnPrimary, card, useLoad, validateVideoInput, videoErrorText } from './helpers'
import { EmptyBox } from './ui'

export function VideoSection({ repo, code }: { repo: TechniqueRepo; code: string }) {
  const [videos, reload] = useLoad(() => repo.listVideos(code), [code])
  const [adding, setAdding] = useState(false)
  const [url, setUrl] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const save = async () => {
    const e = validateVideoInput(url, videos ?? [])
    setErr(e)
    if (e) return
    try { await repo.addVideo(code, url) } catch (x) { setErr(x instanceof VideoUrlError ? videoErrorText(x.reason) : COPY.YT_ERR_INVALID); return }
    setUrl(''); setAdding(false); reload()
  }
  return (
    <div className={card} data-testid="videos">
      <p className="text-sm font-semibold text-charcoal mb-3">{COPY.PLACEHOLDER_VIDEOS_TITLE}</p>
      {videos && videos.length === 0 && !adding && (
        <EmptyBox headline={COPY.NO_VIDEOS_HEADLINE} body={COPY.NO_VIDEOS_BODY} action={<button type="button" className={btnGhost} onClick={() => setAdding(true)}>{COPY.ADD_VIDEO}</button>} />
      )}
      <div className="space-y-3">{(videos ?? []).map(v => <VideoCard key={v.id} v={v} onRemove={async () => { await repo.removeVideo(v.id); reload() }} />)}</div>
      {videos && videos.length > 0 && !adding && <button type="button" className={cn(btnGhost, 'mt-3')} onClick={() => setAdding(true)}>{COPY.ADD_VIDEO}</button>}
      {adding && (
        <div className="mt-3 space-y-2">
          <label htmlFor={'yt-url-' + code} className="text-xs font-semibold text-charcoal">{COPY.YT_FIELD_LABEL}</label>
          <input id={'yt-url-' + code} type="url" inputMode="url" value={url} onChange={e => { setUrl(e.target.value); setErr(null) }} placeholder={COPY.YT_PLACEHOLDER}
            aria-invalid={!!err} aria-describedby={err ? 'yt-err' : 'yt-help'}
            className={cn('w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]', err ? 'border-red-tier' : 'border-teal-light')} />
          {err ? <p id="yt-err" role="alert" className="text-xs font-semibold text-red-tier">{err}</p> : <p id="yt-help" className="text-xs text-charcoal-light">{COPY.YT_HELPER}</p>}
          <div className="flex gap-2">
            <button type="button" className={btnPrimary} onClick={save}>{COPY.SAVE_VIDEO}</button>
            <button type="button" className={btnGhost} onClick={() => { setAdding(false); setUrl(''); setErr(null) }}>{COPY.CANCEL}</button>
          </div>
        </div>
      )}
    </div>
  )
}

function VideoCard({ v, onRemove }: { v: VideoLink; onRemove: () => void }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div>
      <div className="relative w-full rounded-xl overflow-hidden bg-charcoal" style={{ aspectRatio: v.kind === 'short' ? '9 / 16' : '16 / 9', maxHeight: 520 }}>
        {playing ? (
          <iframe src={youTubeEmbedUrl(v.videoId)} title={COPY.PLAY_VIDEO} className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="absolute inset-0 w-full h-full flex flex-col items-center justify-center text-white gap-2" data-testid="play-video">
            <span aria-hidden className="w-14 h-14 rounded-full bg-white/90 text-charcoal flex items-center justify-center text-xl">&#9654;</span>
            <span className="text-sm font-semibold">{COPY.PLAY_VIDEO}</span>
          </button>
        )}
      </div>
      <div className="flex items-center justify-between mt-1.5">
        <span className="text-[11px] text-charcoal-light truncate">{v.url}</span>
        <button type="button" onClick={onRemove} className="text-xs font-semibold text-charcoal-light underline shrink-0 ml-2 min-h-[44px] min-w-[44px]">{COPY.REMOVE_VIDEO}</button>
      </div>
    </div>
  )
}
