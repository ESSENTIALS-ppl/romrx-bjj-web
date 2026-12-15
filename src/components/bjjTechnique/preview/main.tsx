// DEV-ONLY screenshot harness, served by the vite dev server at /technique-preview.html (not a build input).
// Needs VITE_BJJ_TECHNIQUE_LIBRARY=on in the dev env. Mock adapter only (localStorage). No auth, no network.
// Query: ?reset=1 clears mock state; ?view=detail&code=WS8 or ?view=systems&system=ID; ?drills=new seeds below-minimum drills.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../index.css'
import { createMockRepo, getTechniqueRepo, MOCK_STORAGE_KEY, type TechniqueRepo } from '../../../lib/bjjTechnique'
import { BrowserRouter } from 'react-router-dom'
import { TechniqueLibrary } from '../TechniqueLibrary'

const q = new URLSearchParams(window.location.search)
if (q.get('reset') === '1') window.localStorage.removeItem(MOCK_STORAGE_KEY)
const base = getTechniqueRepo() ?? createMockRepo()
let repo: TechniqueRepo = base
if (q.get('drills') === 'new') {
  const today = new Date().toISOString()
  repo = { ...base, mode: base.mode, listDrills: async () => [{ techniqueName: 'Half Guard Sweep (Underhook Sweep)', category: 'Sweeps', drilledAt: today }, { techniqueName: 'Half Guard Sweep (Underhook Sweep)', category: 'Sweeps', drilledAt: today }] }
}
// The library reads its screen from the URL (lv, lc, ls). Map the old harness params once.
if (q.get('view') === 'detail') { q.set('lv', 'detail'); q.set('lc', q.get('code') ?? 'WS8'); window.history.replaceState(null, '', '?' + q.toString()) }
if (q.get('view') === 'systems') { q.set('lv', 'systems'); if (q.get('system')) q.set('ls', q.get('system')!); window.history.replaceState(null, '', '?' + q.toString()) }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="min-h-screen bg-surface px-4 py-5 max-w-[480px] mx-auto">
      <BrowserRouter><TechniqueLibrary repo={repo} onLogDrill={() => {}} /></BrowserRouter>
    </div>
  </StrictMode>,
)
