// +BJJ Technique Library root. Renders only with a repo (flag on). Internal views: list, detail, systems.
import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { computeTopAreas, filterByTagsAnd, type TechniqueRepo } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnGhost, card, chip, isNewEscape, useLoad } from './helpers'
import { EmptyBox, LegLockNote, NewBadge } from './ui'
import { groupTags } from './tagGroups'
import { TopAreasCard } from './TopAreasCard'
import { TechniqueDetail } from './TechniqueDetail'
import { SystemsView } from './SystemsView'

export type LibraryView = { kind: 'list' } | { kind: 'detail'; code: string } | { kind: 'systems'; systemId?: string }

// The current screen lives in the URL so the browser Back button works: lv=detail&lc=CODE, lv=systems&ls=SYSTEM_ID&lm=list|chart.
// Opening a screen pushes a history entry. Picking another System or switching chart/list replaces the entry (not a step).
const LIB_PARAMS = ['lv', 'lc', 'ls', 'lm']
export function viewFromParams(sp: URLSearchParams): LibraryView {
  const lv = sp.get('lv')
  if (lv === 'detail' && sp.get('lc')) return { kind: 'detail', code: sp.get('lc')! }
  if (lv === 'systems') return { kind: 'systems', systemId: sp.get('ls') ?? undefined }
  return { kind: 'list' }
}

export function TechniqueLibrary({ repo, onLogDrill }: { repo: TechniqueRepo; onLogDrill?: () => void }) {
  const [sp, setSp] = useSearchParams()
  const loc = useLocation()
  const nav = useNavigate()
  const view = viewFromParams(sp)
  const go = (set: Record<string, string>, replace = false) => {
    const next = new URLSearchParams(sp)
    for (const k of LIB_PARAMS) next.delete(k)
    for (const [k, v] of Object.entries(set)) next.set(k, v)
    setSp(next, { replace })
  }
  // In-app Back: one real history step when we pushed it, otherwise (deep link) go to the list.
  const back = () => { if (loc.key !== 'default') nav(-1); else go({}, true) }
  const [techniques, reloadTechniques] = useLoad(() => repo.listTechniques(), [])
  const [tags, reloadTags] = useLoad(() => repo.listTags(), [])
  const [systems, reloadSystems] = useLoad(() => repo.listSystems(), [])
  const [drills, reloadDrills] = useLoad(() => repo.listDrills(), [])
  const [competency] = useLoad(() => repo.listCompetency(), [])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const groups = useMemo(() => groupTags(tags ?? []), [tags])
  const tagLabel = useMemo(() => new Map((tags ?? []).map(t => [t.id, t.label])), [tags])
  const list = useMemo(() => filterByTagsAnd(techniques ?? [], selected, query), [techniques, selected, query])
  const top = useMemo(() => techniques && drills && competency ? computeTopAreas({ drills, competency, techniques }) : null, [techniques, drills, competency])
  const toggle = (id: string) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const clear = () => { setSelected([]); setQuery('') }
  const open = (code: string) => { go({ lv: 'detail', lc: code }); window.scrollTo?.(0, 0) }
  const openSystems = () => { go({ lv: 'systems' }); window.scrollTo?.(0, 0) }

  if (!techniques || !tags || !systems) return null
  if (view.kind === 'detail') {
    const t = techniques.find(x => x.code === view.code)
    if (t) return <TechniqueDetail repo={repo} technique={t} tags={tags} systems={systems} onBack={back} onOpen={open} onLogDrill={() => { reloadDrills(); onLogDrill?.() }} onTagsChanged={() => { reloadTags(); reloadTechniques() }} />
  }
  if (view.kind === 'systems') {
    const mode = sp.get('lm') === 'list' ? 'list' : 'chart'
    const sysId = view.systemId ?? systems[0]?.id
    return <SystemsView repo={repo} systems={systems} techniques={techniques} onOpen={open} onBack={back} reload={reloadSystems} selectedId={sysId} mode={mode}
      onSelect={id => go({ lv: 'systems', ls: id, lm: mode }, true)} onMode={m => go({ lv: 'systems', ...(sysId ? { ls: sysId } : {}), lm: m }, true)} />
  }
  return (
    <div className="space-y-4" data-testid="technique-library">
      {/* Log a Drill from the card scrolls to the technique list (pick a technique, then Log a Drill there). No tab jump. */}
      <TopAreasCard result={top} onLogDrill={() => document.getElementById('bjj-technique-list')?.scrollIntoView({ behavior: 'smooth' })} />
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display font-bold text-xl text-charcoal tracking-tight">{COPY.PLACEHOLDER_LIBRARY_TITLE}</h2>
        <button type="button" className={btnGhost + ' text-xs px-3 min-h-[44px] min-w-[44px]'} onClick={openSystems}>{COPY.PLACEHOLDER_SYSTEMS_ENTRY}</button>
      </div>
      <span id="bjj-technique-list" aria-hidden="true" />
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={COPY.SEARCH_PLACEHOLDER} aria-label={COPY.SEARCH_PLACEHOLDER}
        className="w-full rounded-xl border border-teal-light px-3 py-2.5 text-sm min-h-[44px] bg-white" />
      <div className="space-y-2">
        {groups.map(g => (
          <div key={g.id}>
            <p className="text-[11px] font-semibold text-charcoal-light uppercase tracking-wide mb-1">{g.label}</p>
            {g.id === 'belt' && <p className="text-xs text-charcoal-light mb-1">Belt labels are reference context only, not competition legality. Check your academy and competition rules.</p>}
            <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              {g.tags.map(t => <button key={t.id} type="button" aria-pressed={selected.includes(t.id)} onClick={() => toggle(t.id)} className={chip(selected.includes(t.id))}>{t.label}</button>)}
            </div>
          </div>
        ))}
        {(selected.length > 0 || query) && <button type="button" onClick={clear} className="text-xs font-semibold text-teal underline min-h-[44px] min-w-[44px]">{COPY.CLEAR_FILTERS}</button>}
      </div>
      {list.length === 0 && <EmptyBox headline={COPY.NO_MATCH_HEADLINE} body={COPY.NO_MATCH_BODY} action={<button type="button" className={btnGhost} onClick={clear}>{COPY.CLEAR_FILTERS}</button>} />}
      <ul className="space-y-2">
        {list.map(t => (
          <li key={t.code} className={card} data-testid="technique-card">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-charcoal">{t.name}</p>
              {isNewEscape(t.code) && <NewBadge />}
            </div>
            <div className="flex flex-wrap gap-1 mt-2">{t.tagIds.map(id => tagLabel.get(id) && <span key={id} className="text-[10px] px-2 py-0.5 rounded-full bg-surface text-charcoal-light">{tagLabel.get(id)}</span>)}</div>
            <LegLockNote code={t.code} />
            <button type="button" onClick={() => open(t.code)} className="mt-2 text-xs font-semibold text-teal min-h-[44px] min-w-[44px]">{COPY.VIEW_TECHNIQUE}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}
