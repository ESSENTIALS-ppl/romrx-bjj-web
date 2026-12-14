// Technique detail: tags, leg-lock note, System links, note, diary, videos, share.
import { useState } from 'react'
import type { BjjSystem, Tag, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnGhost, btnPrimary, card, isNewEscape, useLoad } from './helpers'
import { EmptyBox, LegLockNote, NewBadge } from './ui'
import { NoteSection } from './NoteSection'
import { MyTagsSection } from './MyTagsSection'
import { DiarySection } from './DiarySection'
import { VideoSection } from './VideoSection'
import { ShareSheet } from './ShareSheet'

export function TechniqueDetail({ repo, technique: t, tags, systems, onBack, onOpen, onLogDrill, onTagsChanged }: {
  repo: TechniqueRepo; technique: TechniqueSummary; tags: Tag[]; systems: BjjSystem[]
  onBack: () => void; onOpen: (code: string) => void; onLogDrill?: () => void; onTagsChanged?: () => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const [logged, setLogged] = useState(false)
  // Log a Drill stays in the library (repo.logDrill), no tab jump.
  const logDrill = async () => { await repo.logDrill(t.code); setLogged(true); onLogDrill?.() }
  const [diary, reloadDiary] = useLoad(() => repo.listDiary(t.code), [t.code])
  const [note] = useLoad(() => repo.getNote(t.code), [t.code, shareOpen])
  const [videos] = useLoad(() => repo.listVideos(t.code), [t.code, shareOpen])
  const tagLabel = new Map(tags.map(x => [x.id, x.label]))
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
      <button type="button" onClick={onBack} className="text-xs font-semibold text-teal-dark min-h-[44px] min-w-[44px]">{COPY.PLACEHOLDER_BACK}</button>
      <div className={card}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-display font-bold text-xl text-charcoal wrap-anywhere">{t.name}</h2>
          {isNewEscape(t.code) && <NewBadge />}
        </div>
        <div className="flex flex-wrap gap-1 mt-2">{t.tagIds.map(id => tagLabel.get(id) && <span key={id} className="text-[11px] px-2 py-0.5 rounded-full bg-surface text-charcoal-light">{tagLabel.get(id)}</span>)}</div>
        <LegLockNote code={t.code} />
        <div className="flex gap-2 mt-3">
          <button type="button" className={btnPrimary} onClick={() => setShareOpen(true)}>{COPY.SHARE}</button>
          <button type="button" className={btnGhost} onClick={logDrill} data-testid="log-drill">{COPY.LOG_A_DRILL}</button>
        </div>
        {logged && <p role="status" className="text-xs font-semibold text-green-tier mt-2">{COPY.PLACEHOLDER_DRILL_LOGGED}</p>}
      </div>
      <div className={card}>
        {links.length === 0 ? <EmptyBox headline={COPY.NO_LINKS_HEADLINE} body={COPY.NO_LINKS_BODY} /> : (
          <div className="space-y-3 text-sm">
            {leadsTo.length > 0 && <div><p className="text-xs font-semibold text-charcoal-light mb-1">{COPY.Q_LEADS_TO}</p>
              <ul className="space-y-1.5">{leadsTo.map(x => <li key={x.e.id}>{x.e.label && <span className="text-charcoal-light text-xs block">{x.e.label}</span>}{nodeLink(x.to)}</li>)}</ul></div>}
            {comesFrom.length > 0 && <div><p className="text-xs font-semibold text-charcoal-light mb-1">{COPY.Q_FROM}</p>
              <ul className="space-y-1">{comesFrom.map(x => <li key={x.e.id}>{nodeLink(x.from)}</li>)}</ul></div>}
          </div>
        )}
      </div>
      <MyTagsSection key={t.code} repo={repo} technique={t} tags={tags} onChanged={() => onTagsChanged?.()} />
      <NoteSection repo={repo} code={t.code} />
      <DiarySection repo={repo} code={t.code} entries={diary} reload={reloadDiary} />
      <VideoSection repo={repo} code={t.code} />
      {shareOpen && <ShareSheet technique={t} tags={tags} systems={systems} note={note} diary={diary ?? []} videos={videos ?? []} onClose={() => setShareOpen(false)} />}
    </div>
  )
}
