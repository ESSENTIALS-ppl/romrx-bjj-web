// Systems: flowchart (mobile first) with a list fallback. Starter Systems are read-only.
import { useState } from 'react'
import type { BjjSystem, TechniqueRepo, TechniqueSummary } from '../../lib/bjjTechnique'
import { cn } from '../../lib/utils'
import { COPY } from './copy'
import { btnDanger, btnGhost, btnPrimary, card, chip, isNewEscape } from './helpers'
import { NewBadge } from './ui'
import { layoutSystem } from './systemsLayout'
import { MySystemBuilder } from './MySystemBuilder'

export function SystemsView({ repo, systems, techniques, onOpen, onBack, reload, initialSystemId }: {
  repo: TechniqueRepo; systems: BjjSystem[]; techniques: TechniqueSummary[]; onOpen: (code: string) => void; onBack: () => void; reload: () => void; initialSystemId?: string
}) {
  const [selId, setSelId] = useState<string | undefined>(initialSystemId ?? systems[0]?.id)
  const [view, setView] = useState<'chart' | 'list'>('chart')
  const [building, setBuilding] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const s = systems.find(x => x.id === selId) ?? systems[0]
  return (
    <div className="space-y-4" data-testid="systems-view">
      <button type="button" onClick={onBack} className="text-xs font-semibold text-teal min-h-[44px] min-w-[44px]">{COPY.PLACEHOLDER_BACK}</button>
      <h2 className="font-display font-bold text-2xl text-charcoal tracking-tight">{COPY.PLACEHOLDER_SYSTEMS_TITLE}</h2>
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {systems.map(x => (
          <button key={x.id} type="button" aria-pressed={x.id === s?.id} onClick={() => { setSelId(x.id); setConfirmDel(false) }} className={cn(chip(x.id === s?.id), 'max-w-[240px] truncate')}>{x.name}</button>
        ))}
      </div>
      {!building && <button type="button" className={btnGhost} onClick={() => setBuilding(true)}>{COPY.PLACEHOLDER_NEW_SYSTEM}</button>}
      {building && <MySystemBuilder repo={repo} techniques={techniques} onDone={(id) => { setBuilding(false); reload(); if (id) setSelId(id) }} />}
      {s && (
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-base font-semibold text-charcoal">{s.name}</p>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface text-charcoal-light shrink-0" data-testid={s.isStarter ? 'starter-badge' : 'mine-badge'}>{s.isStarter ? COPY.PLACEHOLDER_STARTER_BADGE : COPY.PLACEHOLDER_MINE_BADGE}</span>
          </div>
          {s.description && <p className="text-xs text-charcoal-light mt-1">{s.description}</p>}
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

const NODE_H = 76, GAP_Y = 34
export function SystemChart({ system, onOpen }: { system: BjjSystem; onOpen: (code: string) => void }) {
  const edges = system.edges.map(e => ({ from: e.fromNodeId, to: e.toNodeId }))
  const { nodes, levels } = layoutSystem(system.nodes.map(n => n.id), edges)
  const nodeById = new Map(system.nodes.map(n => [n.id, n]))
  const pos = new Map(nodes.map(n => {
    const row = levels[n.level].length
    const w = Math.min(64, (100 - (row - 1) * 3) / row)
    return [n.id, { cx: ((n.index + 0.5) / row) * 100, w, top: n.level * (NODE_H + GAP_Y), level: n.level }] as const
  }))
  const height = Math.max(NODE_H, levels.length * (NODE_H + GAP_Y) - GAP_Y)
  return (
    <div className={cn(card, 'px-2')}>
      <div className="relative w-full" style={{ height }} role="group" aria-label={system.name} data-testid="system-chart">
        <svg className="absolute inset-0 w-full h-full" viewBox={'0 0 100 ' + height} preserveAspectRatio="none" aria-hidden>
          {edges.map((l, i) => {
            const a = pos.get(l.from), b = pos.get(l.to)
            if (!a || !b) return null
            if (b.level > a.level) {
              const y1 = a.top + NODE_H, y2 = b.top - 6, my = (y1 + y2) / 2
              return <path key={i} d={'M' + a.cx + ' ' + y1 + ' C' + a.cx + ' ' + my + ' ' + b.cx + ' ' + my + ' ' + b.cx + ' ' + y2} fill="none" stroke="#008080" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
            }
            const x1 = a.cx + a.w / 2, x2 = b.cx + b.w / 2, y1 = a.top + NODE_H / 2, y2 = b.top + NODE_H / 2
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
            <span className="text-[11px] leading-tight font-semibold text-charcoal line-clamp-3">{node.label}</span>
          </>
          const cls = cn('h-full w-full flex flex-col items-center justify-center text-center rounded-xl border px-1.5 py-1 bg-white shadow-sm', code && isNewEscape(code) ? 'border-gold' : 'border-teal/40')
          return (
            <div key={n.id} className="absolute" style={{ left: (p.cx - p.w / 2) + '%', width: p.w + '%', top: p.top, height: NODE_H }}>
              {incoming && <span aria-hidden className="absolute left-1/2 -translate-x-1/2 -top-[9px] text-teal text-[10px] leading-none">&#9660;</span>}
              {code ? <button type="button" className={cls} title={COPY.OPEN_TECHNIQUE} aria-label={COPY.OPEN_TECHNIQUE + ': ' + node.label} onClick={() => onOpen(code)}>{inner}</button> : <div className={cls}>{inner}</div>}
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
