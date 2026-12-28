// /demo/techniques: public PREVIEW of the +BJJ Technique Library with sample data.
// Renders when VITE_BJJ_TECHNIQUE_LIBRARY=on, using local sample data in every data mode.
// No auth, no Supabase calls, nothing saved to any account (localStorage on this device only).
// Query: ?reset=1 clears the sample data; ?view=detail&code=WS8 | ?view=systems&system=starter-1;
//        ?drills=many|one|few|none|tie switches the Top areas sample.
import { useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { getTechniqueDemoRepo, MOCK_STORAGE_KEY, type DrillLite, type TechniqueRepo, type CompetencyLite } from '../lib/bjjTechnique'
import { TechniqueLibrary } from '../components/bjjTechnique/TechniqueLibrary'
import { PublicFooter, PublicHeader } from '../components/PublicHeader'

const NAMES: Record<string, string> = {
  WS8: 'Half Guard Sweep (Underhook Sweep)',
  WX4: 'Armbar from Closed Guard (Juji Gatame)',
  WX3: 'Triangle Choke from Closed Guard (Sankaku Jime)',
  BS13: 'Dogfight to Single Leg',
}

function drillsFor(preset: string | null): { drills: DrillLite[]; competency: CompetencyLite[] } | null {
  const at = (days: number) => new Date(Date.now() - days * 86400000).toISOString()
  const d = (code: string, days: number): DrillLite => ({ techniqueName: NAMES[code], category: '', drilledAt: at(days) })
  if (preset === 'none') return { drills: [], competency: [] }
  if (preset === 'one') return { drills: [d('WS8', 1)], competency: [] }
  if (preset === 'few') return { drills: [d('WS8', 1), d('WS8', 1)], competency: [] }
  if (preset === 'tie') return {
    drills: [d('WX4', 2), d('WX4', 5), d('WX3', 2), d('WX3', 5), d('WS8', 2), d('WS8', 5), d('BS13', 2), d('BS13', 5)],
    competency: [{ techniqueCode: 'WX4', state: 'drilled' }, { techniqueCode: 'WX3', state: 'drilled' }, { techniqueCode: 'WS8', state: 'drilled' }, { techniqueCode: 'BS13', state: 'drilled' }],
  }
  return null
}

export function TechniqueDemo() {
  const [q] = useSearchParams()
  const base = getTechniqueDemoRepo()
  // ?reset=1 wipes the sample data once per visit (not on every history step).
  useState(() => { if (q.get('reset') === '1' && typeof window !== 'undefined') {
    try { window.localStorage.removeItem(MOCK_STORAGE_KEY) } catch { /* storage unavailable */ }
  }
  return true })
  const preset = q.get('drills')
  const repo = useMemo<TechniqueRepo | null>(() => {
    if (!base || base.mode !== 'mock') return null
    const p = drillsFor(preset)
    return p ? { ...base, mode: base.mode, listDrills: async () => p.drills, listCompetency: async () => p.competency } : base
  }, [base, preset])
  if (!repo) return <Navigate to="/login" replace />
  // Old preset links (?view=detail&code=WS8, ?view=systems&system=starter-1) become the URL state the library reads (lv, lc, ls).
  if (q.get('view') && !q.get('lv')) {
    const n = new URLSearchParams(q)
    n.delete('view'); n.delete('code'); n.delete('system'); n.delete('reset')
    if (q.get('view') === 'detail') { n.set('lv', 'detail'); n.set('lc', q.get('code') ?? 'WS8') }
    if (q.get('view') === 'systems') { n.set('lv', 'systems'); if (q.get('system')) n.set('ls', q.get('system')!) }
    return <Navigate to={{ search: n.toString() }} replace />
  }
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <PublicHeader />
      <div className="bg-white border-b border-slate-200 px-4 py-1.5 text-xs text-charcoal-light text-center" role="note" data-testid="demo-banner">
        Preview with sample data. Nothing here is saved to an account.
      </div>
      <main className="flex-1 w-full px-4 py-5 max-w-5xl mx-auto">
        <TechniqueLibrary key={preset ?? 'many'} repo={repo} />
      </main>
      <PublicFooter />
    </div>
  )
}
