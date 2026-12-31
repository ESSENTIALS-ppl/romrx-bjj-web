// +BJJ Technique Library root. Renders only with a repo (flag on). Internal views: list, detail, systems.
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Flag, SlidersHorizontal, X } from 'lucide-react'
import { computeTopAreas, filterByTagsAnd, type TechniqueRepo } from '../../lib/bjjTechnique'
import { COPY } from './copy'
import { btnGhost, card, chip, isNewEscape, useLoad } from './helpers'
import { EmptyBox, LegLockNote, NewBadge } from './ui'
import { groupTags } from './tagGroups'
import { TopAreasCard } from './TopAreasCard'
import { TechniqueDetail } from './TechniqueDetail'
import { SystemsView } from './SystemsView'
import { techniqueMetadata, tierFor, type ReadinessMap } from './readiness'
import { TierBadge } from '../ui/TierBadge'
import { readinessLabel } from '../../lib/readinessLabels'
import { extractPersistedTagIds, loadDefaultFilters, saveDefaultFilters } from '../../lib/defaultFilters'
import { loadOfflineSnapshot, saveOfflineSnapshot } from '../../lib/offlineCache'
import { DisclosureChevron } from '../DisclosureChevron'

export type LibraryView = { kind: 'list' } | { kind: 'detail'; code: string } | { kind: 'systems'; systemId?: string }

// The current screen lives in the URL so the browser Back button works: lv=detail&lc=CODE, lv=systems&ls=SYSTEM_ID&lm=list|chart.
// Opening a screen pushes a history entry. Picking another System or switching chart/list replaces the entry (not a step).
const LIB_PARAMS = ['lv', 'lc', 'ls', 'lm']
const PAGE_SIZE = 20
export function viewFromParams(sp: URLSearchParams): LibraryView {
  const lv = sp.get('lv')
  if (lv === 'detail' && sp.get('lc')) return { kind: 'detail', code: sp.get('lc')! }
  if (lv === 'systems') return { kind: 'systems', systemId: sp.get('ls') ?? undefined }
  return { kind: 'list' }
}

export function TechniqueLibrary({
  repo,
  onLogDrill,
  readiness,
  userId,
  stuckCodes,
  onToggleStuck,
}: {
  repo: TechniqueRepo
  onLogDrill?: () => void
  readiness?: ReadinessMap
  userId?: string
  stuckCodes?: ReadonlySet<string>
  onToggleStuck?: (code: string, name: string, category?: string, techniqueId?: string) => void
}) {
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
  const [liveTechniques, reloadTechniques, techFailed] = useLoad(() => repo.listTechniques(), [])
  const [liveTags, reloadTags, tagsFailed] = useLoad(() => repo.listTags(), [])
  const [liveSystems, reloadSystems, systemsFailed] = useLoad(() => repo.listSystems(), [])
  const techniques = liveTechniques ?? (techFailed ? loadOfflineSnapshot<typeof liveTechniques>(userId, 'lib_techniques')?.data ?? null : null)
  const tags = liveTags ?? (tagsFailed ? loadOfflineSnapshot<typeof liveTags>(userId, 'lib_tags')?.data ?? null : null)
  const systems = liveSystems ?? (systemsFailed ? loadOfflineSnapshot<typeof liveSystems>(userId, 'lib_systems')?.data ?? null : null)
  useEffect(() => {
    if (liveTechniques && liveTechniques.length > 0) saveOfflineSnapshot(userId, 'lib_techniques', liveTechniques)
  }, [liveTechniques, userId])
  useEffect(() => {
    if (liveTags && liveTags.length > 0) saveOfflineSnapshot(userId, 'lib_tags', liveTags)
  }, [liveTags, userId])
  useEffect(() => {
    if (liveSystems && liveSystems.length > 0) saveOfflineSnapshot(userId, 'lib_systems', liveSystems)
  }, [liveSystems, userId])
  const [drills, reloadDrills] = useLoad(() => repo.listDrills(), [])
  const [competency] = useLoad(() => repo.listCompetency(), [])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>(() => loadDefaultFilters(userId).selectedTagIds ?? [])
  const [readinessFilter, setReadinessFilter] = useState('')
  const [stuckOnly, setStuckOnly] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterKey = JSON.stringify([query, selected, readinessFilter, stuckOnly])
  const [paging, setPaging] = useState({ key: filterKey, count: PAGE_SIZE })
  const visibleCount = paging.key === filterKey ? paging.count : PAGE_SIZE
  const groups = useMemo(() => groupTags(tags ?? []), [tags])
  useEffect(() => {
    if (!tags || tags.length === 0) return
    const persisted = extractPersistedTagIds(selected, tags)
    const prev = loadDefaultFilters(userId)
    saveDefaultFilters({ ...prev, selectedTagIds: persisted }, userId)
  }, [selected, tags, userId])
  const list = useMemo(() => {
    const matched = filterByTagsAnd(techniques ?? [], selected, query)
    const byReadiness = readiness && readinessFilter ? matched.filter(t => tierFor(readiness, t.code) === readinessFilter) : matched
    return stuckOnly && stuckCodes ? byReadiness.filter(t => stuckCodes.has(t.code.toUpperCase())) : byReadiness
  }, [techniques, selected, query, readiness, readinessFilter, stuckOnly, stuckCodes])
  const top = useMemo(() => techniques && drills && competency ? computeTopAreas({ drills, competency, techniques }) : null, [techniques, drills, competency])
  const tagLabel = useMemo(() => new Map((tags ?? []).map(t => [t.id, t.label])), [tags])
  const toggle = (id: string) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const clear = () => { setSelected([]); setQuery(''); setReadinessFilter(''); setStuckOnly(false) }
  const open = (code: string) => { go({ lv: 'detail', lc: code }); window.scrollTo?.(0, 0) }
  const openSystems = () => { go({ lv: 'systems' }); window.scrollTo?.(0, 0) }
  const activeCount = selected.length + (readinessFilter ? 1 : 0) + (stuckOnly ? 1 : 0)

  if (!techniques || !tags || !systems) {
    if (techFailed || tagsFailed || systemsFailed) {
      return (
        <div role="alert" className={card + ' text-center py-8'}>
          <p className="text-sm font-semibold text-charcoal">The technique library could not load.</p>
          <p className="text-sm text-charcoal-light mt-1">Check your connection and try again.</p>
          <button type="button" className={btnGhost + ' mt-4'} onClick={() => {
            if (!techniques) reloadTechniques()
            if (!tags) reloadTags()
            if (!systems) reloadSystems()
          }}>Try again</button>
        </div>
      )
    }
    return (
      <div role="status" aria-label="Loading techniques" aria-busy="true" className="space-y-3">
        <span className="sr-only">Loading techniques...</span>
        <div className="h-11 w-48 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="h-11 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />)}
        </div>
      </div>
    )
  }
  if (view.kind === 'detail') {
    const t = techniques.find(x => x.code === view.code)
    if (t) return <TechniqueDetail repo={repo} technique={t} tags={tags} systems={systems} readiness={readiness} isStuck={Boolean(stuckCodes?.has(t.code.toUpperCase()))} onToggleStuck={onToggleStuck ? () => onToggleStuck(t.code, t.name, t.category, t.id ?? undefined) : undefined} onBack={back} onOpen={open} onLogDrill={() => { reloadDrills(); onLogDrill?.() }} onTagsChanged={() => { reloadTags(); reloadTechniques() }} />
  }
  if (view.kind === 'systems') {
    const mode: 'list' | 'chart' = sp.get('lm') === 'list' ? 'list' : sp.get('lm') === 'chart' ? 'chart' : typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches ? 'list' : 'chart'
    const sysId = view.systemId ?? systems[0]?.id
    return <SystemsView repo={repo} systems={systems} techniques={techniques} readiness={readiness} onOpen={open} onBack={back} reload={reloadSystems} selectedId={sysId} mode={mode}
      onSelect={id => go({ lv: 'systems', ls: id, lm: mode }, true)} onMode={m => go({ lv: 'systems', ...(sysId ? { ls: sysId } : {}), lm: m }, true)} />
  }
  const logDrill = () => document.getElementById('bjj-technique-list')?.scrollIntoView({ behavior: 'smooth' })
  return (
    <div className="space-y-3" data-testid="technique-library">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display font-bold text-xl text-charcoal tracking-tight">{COPY.PLACEHOLDER_LIBRARY_TITLE}</h2>
        <button type="button" className={btnGhost + ' text-xs px-3 min-h-[44px] min-w-[44px]'} onClick={openSystems}>{COPY.PLACEHOLDER_SYSTEMS_ENTRY}</button>
      </div>
      <div className={stuckCodes && stuckCodes.size > 0 ? "flex flex-wrap sm:flex-nowrap gap-2" : "flex gap-2"}>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={COPY.SEARCH_PLACEHOLDER} aria-label={COPY.SEARCH_PLACEHOLDER}
          className={(stuckCodes && stuckCodes.size > 0 ? "w-full sm:w-auto sm:flex-1 " : "flex-1 ") + "min-w-0 rounded-xl border border-teal-light px-3 py-2.5 text-base sm:text-sm min-h-[44px] bg-white"} />
        {stuckCodes && stuckCodes.size > 0 && (
          <button
            type="button"
            aria-pressed={stuckOnly}
            onClick={() => setStuckOnly(v => !v)}
            className={chip(stuckOnly) + ' shrink-0 inline-flex items-center gap-1.5'}
            data-testid="filter-stuck-sparring"
          >
            <Flag size={13} aria-hidden="true" />
            Stuck ({stuckCodes.size})
          </button>
        )}
        <button type="button" className={btnGhost + ' px-3 shrink-0 inline-flex items-center gap-1.5'} aria-expanded={filtersOpen} aria-controls="technique-filters" onClick={() => setFiltersOpen(o => !o)}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters{activeCount > 0 ? ' (' + activeCount + ')' : ''}
          <DisclosureChevron open={filtersOpen} />
        </button>
      </div>
      <div id="technique-filters" hidden={!filtersOpen} className={card + ' space-y-4'}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {groups.map(g => (
            <div key={g.id} className="min-w-0">
              <p className="text-xs font-semibold text-charcoal mb-2">{g.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.tags.map(t => <button key={t.id} type="button" aria-pressed={selected.includes(t.id)} onClick={() => toggle(t.id)} className={chip(selected.includes(t.id)) + ' max-w-full wrap-anywhere'}>{t.label}</button>)}
              </div>
            </div>
          ))}
          {readiness && (
            <div className="min-w-0">
              <label htmlFor="technique-readiness-filter" className="block text-xs font-semibold text-charcoal mb-2">Readiness</label>
              <select id="technique-readiness-filter" value={readinessFilter} onChange={e => setReadinessFilter(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-teal-light bg-white px-3 text-base sm:text-sm text-charcoal">
                <option value="">All readiness</option>
                {['GREEN', 'YELLOW', 'RED', 'UNRATED'].map(t => <option key={t} value={t}>{readinessLabel(t)}</option>)}
              </select>
            </div>
          )}
        </div>
        {groups.some(g => g.id === 'belt') && <p className="text-xs text-charcoal-light">Belt labels are reference context only, not competition legality. Check your academy and competition rules.</p>}
      </div>
      {(activeCount > 0 || query) && (
        <div className="flex flex-wrap items-center gap-2">
          {selected.map(id => (
            <button key={id} type="button" onClick={() => toggle(id)} aria-label={'Remove filter: ' + (tagLabel.get(id) ?? id)} className={chip(true) + ' gap-1 max-w-full'}>
              <span className="wrap-anywhere">{tagLabel.get(id) ?? id}</span><X size={13} aria-hidden="true" />
            </button>
          ))}
          {readinessFilter && (
            <button type="button" onClick={() => setReadinessFilter('')} aria-label={'Remove filter: ' + readinessLabel(readinessFilter)} className={chip(true) + ' gap-1'}>
              {readinessLabel(readinessFilter)}<X size={13} aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={clear} className="text-xs font-semibold text-teal underline min-h-[44px] min-w-[44px]">{COPY.CLEAR_FILTERS}</button>
        </div>
      )}
      {top && top.status !== 'ready' && <TopAreasCard result={top} onLogDrill={logDrill} />}
      <span id="bjj-technique-list" aria-hidden="true" className="block scroll-mt-20" />
      {list.length === 0 && <EmptyBox headline={COPY.NO_MATCH_HEADLINE} body={COPY.NO_MATCH_BODY} action={<button type="button" className={btnGhost} onClick={clear}>{COPY.CLEAR_FILTERS}</button>} />}
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.slice(0, visibleCount).map(t => (
          <li key={t.code} className="relative flex flex-col bg-white rounded-2xl border border-slate-200 px-4 py-3 transition-colors hover:border-teal/50 focus-within:border-teal" data-testid="technique-card">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-charcoal leading-snug wrap-anywhere">
                {t.name}
                {stuckCodes?.has(t.code.toUpperCase()) && (
                  <span className="ml-1.5 inline-flex items-center gap-0.5 align-middle text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    <Flag size={9} aria-hidden="true" /> Stuck
                  </span>
                )}
              </p>
              {readiness ? <TierBadge tier={tierFor(readiness, t.code)} size="sm" /> : isNewEscape(t.code) ? <NewBadge /> : null}
            </div>
            <div className="mt-auto pt-1 flex items-center justify-between gap-2">
              <p className="text-xs text-charcoal-light leading-relaxed wrap-anywhere">
                {readiness && isNewEscape(t.code) ? 'New · ' : ''}{techniqueMetadata(t, tags)}
              </p>
              <button type="button" onClick={() => open(t.code)} aria-label={COPY.VIEW_TECHNIQUE}
                className="shrink-0 -my-1 inline-flex items-center justify-center text-teal min-h-[44px] min-w-[44px] after:absolute after:inset-0 after:rounded-2xl">
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
            <LegLockNote code={t.code} />
          </li>
        ))}
      </ul>
      {list.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <p className="text-xs text-charcoal-light" aria-live="polite">Showing {Math.min(visibleCount, list.length)} of {list.length} techniques</p>
          {visibleCount < list.length && (
            <button type="button" className={btnGhost} onClick={() => setPaging({ key: filterKey, count: visibleCount + PAGE_SIZE })}>Show more techniques</button>
          )}
        </div>
      )}
      {top?.status === 'ready' && <div className="pt-3"><TopAreasCard result={top} onLogDrill={logDrill} /></div>}
    </div>
  )
}
