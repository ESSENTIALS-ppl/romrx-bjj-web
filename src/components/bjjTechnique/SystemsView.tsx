// Systems: flowchart (mobile first) with a list fallback. Starter Systems are read-only.
import { useEffect, useRef, useState } from 'react'
import type { BjjSystem, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY } from './copy'
import { btnDanger, btnGhost, btnPrimary, card, chip, isNewEscape } from './helpers'
import { NewBadge } from './ui'
import { layoutSystem } from './systemsLayout'
import { MySystemBuilder } from './MySystemBuilder'

export function SystemsView({ repo, systems, techniques, onOpen, onBack, reload, selectedId, mode, onSelect, onMode }: {
  repo: TechniqueRepo; systems: BjjSystem[]; techniques: TechniqueSummary[]; onOpen: (code: string) => void; onBack: () => void; reload: () => void
  selectedId?: string; mode: 'chart' | 'list'; onSelect: (id: string) => void; onMode: (m: 'chart' | 'list') => void
}) {
  const selId = selectedId
  const setSelId = (id: string | undefined) => { if (id) onSelect(id) }
  const view = mode
  const setView = onMode
  const [building, setBuilding] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const s = systems.find(x => x.id === selId) ?? systems[0]
  return (
    <div className="space-y-4" data-testid="systems-view">
      <button type="button" onClick={onBack} className="text-xs font-semibold text-teal-dark min-h-[44px] min-w-[44px]">{COPY.PLACEHOLDER_BACK}</button>
      <h2 className="font-display font-bold text-2xl text-charcoal tracking-tight">{COPY.PLACEHOLDER_SYSTEMS_TITLE}</h2>
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {systems.map(x => (
          <button key={x.id} type="button" aria-pressed={x.id === s?.id} onClick={() => { setSelId(x.id); setConfirmDel(false) }} className={cn(chip(x.id === s?.id), 'max-w-[240px] wrap-anywhere')}>{x.name}</button>
        ))}
      </div>
      {!building && <button type="button" className={btnGhost} onClick={() => setBuilding(true)}>{COPY.PLACEHOLDER_NEW_SYSTEM}</button>}
      {building && <MySystemBuilder repo={repo} techniques={techniques} onDone={(id) => { setBuilding(false); reload(); if (id) setSelId(id) }} />}
      {s && (
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-base font-semibold text-charcoal wrap-anywhere">{s.name}</p>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface text-charcoal-light shrink-0" data-testid={s.isStarter ? 'starter-badge' : 'mine-badge'}>{s.isStarter ? COPY.PLACEHOLDER_STARTER_BADGE : COPY.PLACEHOLDER_MINE_BADGE}</span>
          </div>
          {s.description && <p className="text-xs text-charcoal-light mt-1 wrap-anywhere">{s.description}</p>}
          <div className="flex gap-2 mt-3">
            <button type="button" className={view === 'list' ? btnPrimary : btnGhost} aria-pressed={view === 'list'} onClick={() => setView('list')}>{COPY.VIEW_AS_LIST}</button>
            <button type="button" className={view === 'chart' ? btnPrimary : btnGhost} aria-pressed={view === 'chart'} onClick={() => setView('chart')}>{COPY.VIEW_AS_FLOWCHART}</button>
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
      {s && (view === 'chart' ? <SystemChart system={s} onOpen={onOpen} /> : <SystemList system={s} onOpen={onOpen} />)}
    </div>
  )
}

const GAP_Y = 34
const BASE_FONT = 10
// Node border (1px each side) + button padding (px-0.5, 2px each side) + a little room for font differences.
const NODE_CHROME = 7
// Compact node: border only (1px each side), plus a little room.
const NODE_CHROME_COMPACT = 3
let measureCtx: CanvasRenderingContext2D | null = null
// Widest piece of a label that must stay on one line: split at spaces and after hyphens.
function longestPiecePx(label: string): number {
  if (typeof document === 'undefined') return 0
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return 0
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif'
  measureCtx.font = '600 ' + BASE_FONT + 'px ' + family
  return Math.max(0, ...label.trim().split(/\s+/).flatMap(w => w.split(/(?<=-)/)).filter(Boolean).map(p => measureCtx!.measureText(p).width))
}
// Node text: 10px semibold. Rough width per character, used to size each row so labels wrap to as many lines as they need (no clamp, no ellipsis).
const CHAR_W = 5.6, LINE_H = 13, PAD_Y = 14, BADGE_H = 16
// Lines needed when text wraps only between words, or after a hyphen that is already in the word.
function linesFor(label: string, widthPx: number, charW = CHAR_W): number {
  const per = Math.max(1, Math.floor((widthPx - 6) / charW))
  let lines = 1, cur = 0
  for (const word of label.split(/\s+/).flatMap(w => w.split(/(?<=-)/)).filter(Boolean)) {
    let w = word.length
    while (w > per) { if (cur > 0) { lines++; cur = 0 } lines += Math.floor((w - 1) / per); w = w - Math.floor((w - 1) / per) * per }
    if (cur === 0) cur = w
    else if (cur + 1 + w <= per) cur += 1 + w
    else { lines++; cur = w }
  }
  return lines
}
export function SystemChart({ system, onOpen }: { system: BjjSystem; onOpen: (code: string) => void }) {
  const [boxW, setBoxW] = useState(340)
  const ref = useRef<HTMLDivElement | null>(null)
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
  const widthPct = (row: number) => Math.min(64, (100 - (row - 1) * 1.5) / row)
  // Rows with many nodes get narrow boxes. If a label's longest piece (word, or part after an existing hyphen) would not fit
  // at 10px, that row uses compact nodes: 0.4% gaps instead of 1.5%, and no side padding inside the node. 1280 never needs it.
  const compactRow = levels.map(ids => {
    const textW = (widthPct(ids.length) / 100) * boxW - NODE_CHROME
    return ids.some(id => longestPiecePx(nodeById.get(id)?.label ?? '') > textW)
  })
  const widthPctAt = (level: number) => {
    const row = levels[level].length
    return compactRow[level] ? (100 - (row - 1) * 0.4) / row : widthPct(row)
  }
  const chromeAt = (level: number) => compactRow[level] ? NODE_CHROME_COMPACT : NODE_CHROME
  // Each level is as tall as its longest label needs (wrapped), so nothing is cut off at 390.
  // Label text may break only between words or after an existing hyphen (chart-label class: no break-word, no anywhere, no hyphenation).
  // If the longest such piece of a label is wider than its node, shrink that label's font just enough to fit it.
  const labelFont = (id: string, level: number) => {
    const wPx = (widthPctAt(level) / 100) * boxW - chromeAt(level)
    const piece = longestPiecePx(nodeById.get(id)?.label ?? '')
    return piece > wPx && wPx > 0 ? Math.floor((BASE_FONT * wPx / piece) * 10) / 10 : BASE_FONT
  }
  const levelH = levels.map(ids => {
    const wPx = (widthPctAt(levels.indexOf(ids)) / 100) * boxW
    return Math.max(...ids.map(id => {
      const n = nodeById.get(id)
      const code = n?.techniqueCode
      const f = labelFont(id, levels.indexOf(ids))
      return linesFor(n?.label ?? '', wPx, CHAR_W * f / BASE_FONT) * Math.ceil(LINE_H * f / BASE_FONT) + PAD_Y + (code && isNewEscape(code) ? BADGE_H : 0)
    }), 52)
  })
  const levelTop = levelH.map((_, i) => levelH.slice(0, i).reduce((x, h) => x + h + GAP_Y, 0))
  const pos = new Map(nodes.map(n => {
    const row = levels[n.level].length
    return [n.id, { cx: ((n.index + 0.5) / row) * 100, w: widthPctAt(n.level), top: levelTop[n.level], h: levelH[n.level], level: n.level }] as const
  }))
  const height = levelTop.length ? levelTop[levelTop.length - 1] + levelH[levelH.length - 1] : 52
  return (
    <div className={cn(card, 'px-1')}>
      <div ref={ref} className="relative w-full" style={{ height }} role="group" aria-label={system.name} data-testid="system-chart">
        <svg className="absolute inset-0 w-full h-full" viewBox={'0 0 100 ' + height} preserveAspectRatio="none" aria-hidden>
          {edges.map((l, i) => {
            const a = pos.get(l.from), b = pos.get(l.to)
            if (!a || !b) return null
            if (b.level > a.level) {
              const y1 = a.top + a.h, y2 = b.top - 6, my = (y1 + y2) / 2
              return <path key={i} d={'M' + a.cx + ' ' + y1 + ' C' + a.cx + ' ' + my + ' ' + b.cx + ' ' + my + ' ' + b.cx + ' ' + y2} fill="none" stroke="#008080" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
            }
            const x1 = a.cx + a.w / 2, x2 = b.cx + b.w / 2, y1 = a.top + a.h / 2, y2 = b.top + b.h / 2
            return <path key={i} d={'M' + x1 + ' ' + y1 + ' C99.5 ' + y1 + ' 99.5 ' + y2 + ' ' + x2 + ' ' + y2} fill="none" stroke="#5a7070" strokeWidth={1.4} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          })}
        </svg>
        {nodes.map(n => {
          const p = pos.get(n.id)!
          const node = nodeById.get(n.id)!
          const incoming = edges.some(l => l.to === n.id && (pos.get(l.from)?.level ?? 99) < p.level)
          const code = node.techniqueCode
          const inner = <>
            {code && isNewEscape(code) && <span className="mb-0.5"><NewBadge /></span>}
            <span className="chart-label text-[10px] leading-[13px] font-semibold text-charcoal w-full" style={labelFont(n.id, n.level) < BASE_FONT ? { fontSize: labelFont(n.id, n.level) } : undefined}>{node.label}</span>
          </>
          const cls = cn('h-full w-full flex flex-col items-center justify-center text-center rounded-xl border py-1 bg-white shadow-sm', compactRow[n.level] ? 'px-0' : 'px-0.5', code && isNewEscape(code) ? 'border-gold' : 'border-teal/40')
          return (
            <div key={n.id} className="absolute" style={{ left: (p.cx - p.w / 2) + '%', width: p.w + '%', top: p.top, height: p.h }}>
              {incoming && <span aria-hidden className="absolute left-1/2 -translate-x-1/2 -top-[9px] text-teal text-[10px] leading-none">&#9660;</span>}
              {code ? <button type="button" className={cls} title={COPY.OPEN_TECHNIQUE} aria-label={COPY.OPEN_TECHNIQUE + ': ' + (isNewEscape(code) ? COPY.Q_NEW_MARKER + ' ' : '') + node.label} onClick={() => onOpen(code)}>{inner}</button> : <div className={cls}>{inner}</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function SystemList({ system, onOpen }: { system: BjjSystem; onOpen: (code: string) => void }) {
  const byId = new Map(system.nodes.map(n => [n.id, n]))
  const nodeEl = (id: string) => {
    const n = byId.get(id)
    if (!n) return null
    return n.techniqueCode
      ? <><button type="button" className="font-semibold text-teal text-left min-h-[44px] inline-flex items-center" onClick={() => onOpen(n.techniqueCode!)}>{n.label}</button> {isNewEscape(n.techniqueCode) && <NewBadge />}</>
      : <span className="font-semibold">{n.label}</span>
  }
  return (
    <ol className="space-y-2" aria-label={system.name} data-testid="system-list">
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
