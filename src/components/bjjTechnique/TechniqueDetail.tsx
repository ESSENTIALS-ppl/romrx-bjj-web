// Technique detail: tags, leg-lock note, System links, note, diary, videos, share.
import { useState } from 'react'
import { ChevronLeft, Flag } from 'lucide-react'
import type { BjjSystem, Tag, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnGhost, btnPrimary, card, isNewEscape, useLoad } from './helpers'
import { LegLockNote, NewBadge } from './ui'
import { TierBadge } from '../ui/TierBadge'
import { techniqueMetadata, tierFor, type ReadinessMap } from './readiness'
import { formatJoint } from '../../lib/utils'
import { READINESS_DISCLAIMER } from '../../lib/readinessLabels'
import { NoteSection } from './NoteSection'
import { MyTagsSection } from './MyTagsSection'
import { DiarySection } from './DiarySection'
import { VideoSection } from './VideoSection'
import { ShareSheet } from './ShareSheet'
import { analyzeRomBottleneck } from '../../lib/stuckSparring'

export function TechniqueDetail({ repo, technique: t, tags, systems, onBack, onOpen, onLogDrill, onTagsChanged, readiness, isStuck, onToggleStuck }: {
  readiness?: ReadinessMap;
  repo: TechniqueRepo; technique: TechniqueSummary; tags: Tag[]; systems: BjjSystem[]
  onBack: () => void; onOpen: (code: string) => void; onLogDrill?: () => void; onTagsChanged?: () => void
  isStuck?: boolean; onToggleStuck?: () => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const [logged, setLogged] = useState(false)
  // Log a Drill stays in the library (repo.logDrill), no tab jump.
  const logDrill = async () => { await repo.logDrill(t.code); setLogged(true); onLogDrill?.() }
  const [diary, reloadDiary] = useLoad(() => repo.listDiary(t.code), [t.code])
  const [note] = useLoad(() => repo.getNote(t.code), [t.code, shareOpen])
  const [videos] = useLoad(() => repo.listVideos(t.code), [t.code, shareOpen])
  const rating = readiness?.get(t.code)
  const bottleneck = readiness ? analyzeRomBottleneck({
    tier: tierFor(readiness, t.code),
    flag: rating?.flag ?? null,
    limiting_joints: rating?.limiting_joints ?? null,
  }) : null
  const links = systems.flatMap(s => {
    const byId = new Map(s.nodes.map(n => [n.id, n]))
    return s.edges.map(e => ({ s, e, from: byId.get(e.fromNodeId)!, to: byId.get(e.toNodeId)! }))
      .filter(x => x.from?.techniqueCode === t.code || x.to?.techniqueCode === t.code)
  })
  const leadsTo = links.filter(x => x.from.techniqueCode === t.code)
  const comesFrom = links.filter(x => x.to.techniqueCode === t.code)
  const nodeLink = (n: { techniqueCode: string | null; label: string }) => n.techniqueCode
    ? <button type="button" className="font-semibold text-teal text-left min-h-[44px] inline-flex items-center" onClick={() => onOpen(n.techniqueCode!)}>{n.label}</button>
    : <span className="font-semibold">{n.label}</span>
  return (
    <div className="space-y-4" data-testid="technique-detail">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-dark min-h-[44px] min-w-[44px]"><ChevronLeft size={16} aria-hidden="true" />Back to Library</button>
      <div className={card + ' sm:p-6'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-charcoal wrap-anywhere flex-1 min-w-[60%]">{t.name}</h2>
          <div className="flex items-center gap-2">
            {isNewEscape(t.code) && <NewBadge />}
            {readiness && <TierBadge tier={tierFor(readiness, t.code)} />}
          </div>
        </div>
        <p className="text-sm text-charcoal-light mt-2 leading-relaxed wrap-anywhere" data-testid="technique-metadata">{techniqueMetadata(t, tags)}</p>
        {rating?.limiting_joints && rating.limiting_joints.length > 0 && tierFor(readiness, t.code) !== 'GREEN' && (
          <p className="text-xs text-charcoal-light mt-2 leading-relaxed">{rating.limiting_joints.map(formatJoint).join(' · ')}</p>
        )}
        <LegLockNote code={t.code} />
        <div className="flex flex-wrap gap-2 mt-4">
          <button type="button" className={btnPrimary} onClick={() => setShareOpen(true)}>{COPY.SHARE}</button>
          <button type="button" className={btnGhost} onClick={logDrill} data-testid="log-drill">{COPY.LOG_A_DRILL}</button>
          {onToggleStuck && (
            <button
              type="button"
              aria-pressed={Boolean(isStuck)}
              onClick={onToggleStuck}
              data-testid="toggle-stuck-sparring"
              className={isStuck
                ? 'min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 bg-amber-50 text-amber-900 border border-amber-300 transition-colors'
                : btnGhost + ' inline-flex items-center gap-1.5'}
            >
              <Flag size={14} aria-hidden="true" />
              {isStuck ? 'Flagged: Stuck in Sparring' : 'Stuck in Sparring'}
            </button>
          )}
        </div>
        {isStuck && bottleneck && (
          <div
            data-testid="rom-bottleneck-panel"
            className={
              'mt-4 rounded-xl p-3.5 border text-sm ' +
              (bottleneck.status === 'rom_gap'
                ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                : bottleneck.status === 'unrated'
                  ? 'bg-slate-50 border-slate-200 text-charcoal'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-950')
            }
          >
            <p className="font-semibold">{bottleneck.headline}</p>
            <p className="text-xs mt-1 leading-relaxed opacity-90">{bottleneck.detail}</p>
          </div>
        )}
        {logged && <p role="status" className="text-xs font-semibold text-green-tier mt-2">{COPY.PLACEHOLDER_DRILL_LOGGED}</p>}
      </div>
      <div className={card}>
        {links.length === 0 ? <p className="text-sm text-charcoal-light"><span className="font-semibold text-charcoal">{COPY.NO_LINKS_HEADLINE}.</span> {COPY.NO_LINKS_BODY}</p> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {leadsTo.length > 0 && <div><p className="text-xs font-semibold text-charcoal-light mb-1">{COPY.Q_LEADS_TO}</p>
              <ul className="space-y-1.5">{leadsTo.map(x => <li key={x.e.id}>{x.e.label && <span className="text-charcoal-light text-xs block">{x.e.label}</span>}{nodeLink(x.to)}</li>)}</ul></div>}
            {comesFrom.length > 0 && <div><p className="text-xs font-semibold text-charcoal-light mb-1">{COPY.Q_FROM}</p>
              <ul className="space-y-1">{comesFrom.map(x => <li key={x.e.id}>{nodeLink(x.from)}</li>)}</ul></div>}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MyTagsSection key={t.code} repo={repo} technique={t} tags={tags} onChanged={() => onTagsChanged?.()} />
        <NoteSection repo={repo} code={t.code} />
      </div>
      <DiarySection repo={repo} code={t.code} entries={diary} reload={reloadDiary} />
      <VideoSection repo={repo} code={t.code} />
      {readiness && <p className="text-xs text-charcoal-light leading-relaxed pt-2">{READINESS_DISCLAIMER}</p>}
      {shareOpen && <ShareSheet technique={t} tags={tags} systems={systems} note={note} diary={diary ?? []} videos={videos ?? []} onClose={() => setShareOpen(false)} />}
    </div>
  )
}
