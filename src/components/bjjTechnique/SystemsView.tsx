// Systems: flowchart (mobile first) with a list fallback. Starter Systems are read-only.
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { BjjSystem, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { readinessLabel } from '../../lib/readinessLabels'
import { COPY } from './copy'
import { btnDanger, btnGhost, btnPrimary, card, chip, isNewEscape } from './helpers'
import { NewBadge } from './ui'
import { layoutSystem } from './systemsLayout'
import { MySystemBuilder } from './MySystemBuilder'
import { tierFor, type ReadinessMap } from './readiness'
import { TierBadge } from '../ui/TierBadge'

export function SystemsView({ repo, systems, techniques, onOpen, onBack, reload, selectedId, mode, onSelect, onMode, readiness }: {
  repo: TechniqueRepo; systems: BjjSystem[]; techniques: TechniqueSummary[]; onOpen: (code: string) => void; onBack: () => void; reload: () => void
  selectedId?: string; mode: 'chart' | 'list'; onSelect: (id: string) => void; onMode: (m: 'chart' | 'list') => void; readiness?: ReadinessMap
}) {
  const selId = selectedId
  const setSelId = (id: string | undefined) => { if (id) onSelect(id) }
  const view = mode
  const setView = onMode
  const [building, setBuilding] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const s = systems.find(x => x.id === selId) ?? systems[0]
  const rail = useRef<HTMLDivElement | null>(null)
  const [scroll, setScroll] = useState({ left: false, right: false })
  useEffect(() => {
    const el = rail.current
    if (!el) return
    const update = () => setScroll({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    ro?.observe(el)
    return () => { el.removeEventListener('scroll', update); ro?.disconnect() }
  }, [systems])
  const select = (id: string) => { setSelId(id); setConfirmDel(false) }
  return (
    <div className="space-y-4" data-testid="systems-view">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-teal-dark min-h-[44px] min-w-[44px]"><ChevronLeft size={16} aria-hidden="true" />Back to Library</button>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display font-bold text-2xl text-charcoal tracking-tight">{COPY.PLACEHOLDER_SYSTEMS_TITLE}</h2>
        {!building && <button type="button" className={btnGhost + ' shrink-0'} onClick={() => setBuilding(true)}>{COPY.PLACEHOLDER_NEW_SYSTEM}</button>}
      </div>
      <div className="md:hidden">
        <label htmlFor="system-switcher" className="block text-xs font-semibold text-charcoal-light mb-1">System</label>
        <select id="system-switcher" value={s?.id ?? ''} onChange={e => select(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-teal-light bg-white px-3 text-base text-charcoal">
          {systems.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <div className="hidden md:flex items-center gap-2">
        {scroll.left && <button type="button" aria-label="Previous systems" className={btnGhost + ' px-0 w-11 shrink-0'} onClick={() => rail.current?.scrollBy({ left: -320, behavior: 'smooth' })}><ChevronLeft size={18} aria-hidden="true" /></button>}
        <div ref={rail} className="flex flex-1 min-w-0 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
          style={scroll.right ? { maskImage: 'linear-gradient(to right, black calc(100% - 40px), transparent)', WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 40px), transparent)' } : undefined}>
          {systems.map(x => (
            <button key={x.id} type="button" title={x.name} aria-pressed={x.id === s?.id} onClick={() => select(x.id)} className={cn(chip(x.id === s?.id), 'max-w-[240px]')}>
              <span className="block truncate whitespace-nowrap">{x.name}</span>
            </button>
          ))}
        </div>
        {scroll.right && <button type="button" aria-label="Next systems" className={btnGhost + ' px-0 w-11 shrink-0'} onClick={() => rail.current?.scrollBy({ left: 320, behavior: 'smooth' })}><ChevronRight size={18} aria-hidden="true" /></button>}
      </div>
      {building && <MySystemBuilder repo={repo} techniques={techniques} onDone={(id) => { setBuilding(false); reload(); if (id) setSelId(id) }} />}
      {s && (
        <div className={card}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-start gap-2">
                <p className="text-base font-semibold text-charcoal wrap-anywhere">{s.name}</p>
                <span className="text-xs text-charcoal-light shrink-0 mt-0.5" data-testid={s.isStarter ? 'starter-badge' : 'mine-badge'}>· {s.isStarter ? COPY.PLACEHOLDER_STARTER_BADGE : COPY.PLACEHOLDER_MINE_BADGE}</span>
              </div>
              {s.description && <p className="text-sm text-charcoal-light mt-1 wrap-anywhere">{s.description}</p>}
            </div>
            <div className="flex gap-2 shrink-0">
              <button type="button" className={cn(view === 'list' ? btnPrimary : btnGhost, 'flex-1 sm:flex-none px-3')} aria-pressed={view === 'list'} onClick={() => setView('list')}>{COPY.VIEW_AS_LIST}</button>
              <button type="button" className={cn(view === 'chart' ? btnPrimary : btnGhost, 'flex-1 sm:flex-none px-3')} aria-pressed={view === 'chart'} onClick={() => setView('chart')}>{COPY.VIEW_AS_FLOWCHART}</button>
            </div>
          </div>
          {!s.isStarter && editingId !== s.id && <button type="button" className="mt-3 mr-4 text-xs font-semibold text-teal underline min-h-[44px] min-w-[44px]" onClick={() => setEditingId(s.id)} data-testid="edit-system">{COPY.PLACEHOLDER_EDIT_SYSTEM}</button>}
          {!s.isStarter && editingId === s.id && <div className="mt-3"><MySystemBuilder key={s.id} repo={repo} techniques={techniques} editing={s} onDone={() => { setEditingId(null); reload() }} /></div>}
          {!s.isStarter && (confirmDel ? (
            <div role="alertdialog" aria-label={COPY.PLACEHOLDER_DELETE_SYSTEM_CONFIRM} className="mt-3 bg-red-tier-bg rounded-lg p-2.5">
              <p className="text-sm font-semibold text-red-tier">{COPY.PLACEHOLDER_DELETE_SYSTEM_CONFIRM}</p>
              <div className="flex gap-2 mt-2">
                <button type="button" className={btnDanger} onClick={async () => { await repo.deleteSystem(s.id); setConfirmDel(false); setSelId(undefined); reload() }}>{COPY.DIARY_DELETE_YES}</button>
                <button type="button" className={btnGhost} onClick={() => setConfirmDel(false)}>{COPY.DIARY_DELETE_NO}</button>
              </div>
            </div>
          ) : <button type="button" className="mt-3 text-xs font-semibold text-charcoal-light underline min-h-[44px] min-w-[44px]" onClick={() => setConfirmDel(true)} data-testid="delete-system">{COPY.PLACEHOLDER_DELETE_SYSTEM}</button>)}
        </div>
      )}
      {s && (view === 'chart' ? <SystemChart system={s} onOpen={onOpen} readiness={readiness} /> : <SystemList system={s} onOpen={onOpen} readiness={readiness} />)}
    </div>
  )
}

const GAP_Y = 48
const GAP_X = 12
const GUTTER = 28
const TOP = 20
let measureCtx: CanvasRenderingContext2D | null = null
function textWidth(text: string, font: number): number {
  if (typeof document !== 'undefined') {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
    if (measureCtx) {
      const family = getComputedStyle(document.body).fontFamily || 'sans-serif'
      measureCtx.font = '600 ' + font + 'px ' + family
      return measureCtx.measureText(text).width
    }
  }
  return text.length * font * 0.62
}
const pieces = (label: string) => label.trim().split(/\s+/).flatMap(w => w.split(/(?<=-)/)).filter(Boolean)
function lineCount(label: string, available: number, font: number): number {
  let lines = 1
  let current = ''
  for (const word of pieces(label)) {
    const next = current ? current + ' ' + word : word
    if (current && textWidth(next, font) > available) { lines++; current = word }
    else current = next
  }
  return lines
}

const ACCENT: Record<string, string> = { GREEN: '#1a5e2a', YELLOW: '#a17c00', RED: '#8b1a1a', UNRATED: '#94a3b8' }

export function SystemChart({ system, onOpen, readiness }: { system: BjjSystem; onOpen: (code: string) => void; readiness?: ReadinessMap }) {
  const [boxW, setBoxW] = useState(340)
  const ref = useRef<HTMLDivElement | null>(null)
  const arrowId = 'system-arrow-' + useId().replace(/:/g, '')
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setBoxW(el.clientWidth || 340)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth || 340))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const edges = system.edges.map(e => ({ from: e.fromNodeId, to: e.toNodeId }))
  const { nodes, levels } = layoutSystem(system.nodes.map(n => n.id), edges)
  const nodeById = new Map(system.nodes.map(n => [n.id, n]))
  const font = boxW >= 640 ? 14 : 13
  const lineH = font + 5
  const maxRow = Math.max(1, ...levels.map(r => r.length))
  const longest = Math.max(0, ...system.nodes.flatMap(n => pieces(n.label).map(p => textWidth(p, font))))
  const minNodeW = Math.max(boxW < 640 ? 104 : 150, Math.ceil(longest) + 24)
  const width = Math.max(boxW, maxRow * minNodeW + (maxRow - 1) * GAP_X + GUTTER * 2)
  const innerW = width - GUTTER * 2
  const nodeWidths = levels.map(row => Math.min(280, (innerW - (row.length - 1) * GAP_X) / Math.max(1, row.length)))
  const levelH = levels.map((ids, lv) => Math.max(56, ...ids.map(id => {
    const n = nodeById.get(id)
    const lines = lineCount(n?.label ?? '', Math.max(20, nodeWidths[lv] - 24), font)
    return lines * lineH + 20 + (n?.techniqueCode && isNewEscape(n.techniqueCode) ? 20 : 0) + (readiness && n?.techniqueCode ? 18 : 0)
  })))
  const levelTop = levelH.map((_, i) => TOP + levelH.slice(0, i).reduce((x, h) => x + h + GAP_Y, 0))
  const pos = new Map(nodes.map(n => {
    const row = levels[n.level].length
    const w = nodeWidths[n.level]
    const cx = GUTTER + ((n.index + 0.5) / row) * innerW
    return [n.id, { cx, w, top: levelTop[n.level], h: levelH[n.level], level: n.level }] as const
  }))
  const height = levelTop.length ? levelTop[levelTop.length - 1] + levelH[levelH.length - 1] + 12 : 56

  // Orthogonal routes travel only through the gaps between tiers or the outer side gutters.
  let sideCount = 0
  const routed = edges.map((l, i) => {
    const a = pos.get(l.from), b = pos.get(l.to)
    if (!a || !b) return null
    const startY = a.top + a.h
    const endY = b.top - 3
    if (b.level === a.level + 1) {
      const my = startY + 16
      return { i, dashed: false, d: 'M' + a.cx + ' ' + startY + ' V' + my + ' H' + b.cx + ' V' + endY }
    }
    const k = sideCount++
    const left = b.level > a.level ? (a.cx + b.cx) / 2 < width / 2 : false
    const offset = 8 + (k % 4) * 4
    const side = left ? offset : width - offset
    const outY = startY + 28 + (k % 3) * 4
    const inY = b.top - 10 - (k % 2) * 4
    // Enter from above; if the target is below, the upper part of the gap before it is free.
    return { i, dashed: b.level <= a.level, d: 'M' + a.cx + ' ' + startY + ' V' + outY + ' H' + side + ' V' + inY + ' H' + b.cx + ' V' + endY }
  })

  return (
    <div className={cn(card, 'p-2 sm:p-4')}>
      <div ref={ref} className="w-full overflow-x-auto">
        <div className="relative" style={{ width, height }} role="group" aria-label={system.name} data-testid="system-chart">
          <svg className="absolute inset-0" width={width} height={height} viewBox={'0 0 ' + width + ' ' + height} aria-hidden>
            <defs>
              <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#008080" />
              </marker>
            </defs>
            {routed.map(r => r && (
              <path key={r.i} d={r.d} fill="none" stroke={r.dashed ? '#5a7070' : '#008080'} strokeWidth={1.6}
                strokeLinejoin="round" strokeDasharray={r.dashed ? '4 3' : undefined} markerEnd={'url(#' + arrowId + ')'} data-chart-edge="" />
            ))}
          </svg>
          {nodes.map(n => {
            const p = pos.get(n.id)!
            const node = nodeById.get(n.id)!
            const code = node.techniqueCode
            const tier = code && readiness ? tierFor(readiness, code) : null
            const inner = <>
              {code && isNewEscape(code) && <span className="mb-0.5"><NewBadge /></span>}
              <span className="chart-label font-semibold text-charcoal w-full" style={{ fontSize: font, lineHeight: lineH + 'px' }}>{node.label}</span>
              {tier && <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] leading-[16px] text-charcoal-light"><span aria-hidden="true" className="w-1.5 h-1.5 rounded-full" style={{ background: ACCENT[tier] }} />{readinessLabel(tier)}</span>}
            </>
            const cls = 'h-full w-full flex flex-col items-center justify-center text-center rounded-xl border border-slate-200 px-2 py-1.5 bg-white shadow-sm'
            const style = { boxShadow: 'inset 3px 0 0 ' + (tier ? ACCENT[tier] : '#008080') }
            return (
              <div key={n.id} className="absolute" data-chart-node={n.id} style={{ left: p.cx - p.w / 2, width: p.w, top: p.top, height: p.h }}>
                {code ? <button type="button" className={cls + ' hover:border-teal'} style={style} title={COPY.OPEN_TECHNIQUE} aria-label={COPY.OPEN_TECHNIQUE + ': ' + (isNewEscape(code) ? COPY.Q_NEW_MARKER + ' ' : '') + node.label + (tier ? ', ' + readinessLabel(tier) : '')} onClick={() => onOpen(code)}>{inner}</button> : <div className={cls} style={style}>{inner}</div>}
              </div>
            )
          })}
        </div>
      </div>
      {width > boxW + 1 && <p className="text-xs text-charcoal-light text-center pt-2">Swipe sideways to see the full flowchart, or switch to the list view.</p>}
    </div>
  )
}

export function SystemList({ system, onOpen, readiness }: { system: BjjSystem; onOpen: (code: string) => void; readiness?: ReadinessMap }) {
  const byId = new Map(system.nodes.map(n => [n.id, n]))
  const nodeEl = (id: string) => {
    const n = byId.get(id)
    if (!n) return null
    return n.techniqueCode
      ? <><button type="button" className="font-semibold text-teal text-left min-h-[44px] inline-flex items-center" onClick={() => onOpen(n.techniqueCode!)}>{n.label}</button> {isNewEscape(n.techniqueCode) && <NewBadge />}{readiness && <TierBadge tier={tierFor(readiness, n.techniqueCode)} size="sm" />}</>
      : <span className="font-semibold">{n.label}</span>
  }
  return (
    <ol className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-label={system.name} data-testid="system-list">
      {system.edges.map(e => (
        <li key={e.id} className={card}>
          <p className="text-sm">{nodeEl(e.fromNodeId)}</p>
          {e.label && <p className="text-sm mt-1"><span className="text-[11px] text-charcoal-light block">{COPY.Q_IF_THEY}</span>{e.label}</p>}
          <p className="text-sm mt-1"><span className="text-[11px] text-charcoal-light block">{COPY.Q_LEADS_TO}</span>{nodeEl(e.toNodeId)}</p>
        </li>
      ))}
    </ol>
  )
}
