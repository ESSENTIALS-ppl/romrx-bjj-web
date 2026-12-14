// DEV-ONLY screenshot harness, served by the vite dev server at /technique-preview.html (not a build input).
// Needs VITE_BJJ_TECHNIQUE_LIBRARY=on in the dev env. Mock adapter only (localStorage). No auth, no network.
// Query: ?reset=1 clears mock state; ?view=detail&code=WS8 or ?view=systems&system=ID; ?drills=new seeds below-minimum drills.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../index.css'
import { createMockRepo, getTechniqueRepo, MOCK_STORAGE_KEY, type TechniqueRepo } from '../../../lib/bjjTechnique'
import { TechniqueLibrary, type LibraryView } from '../TechniqueLibrary'

const q = new URLSearchParams(window.location.search)
if (q.get('reset') === '1') window.localStorage.removeItem(MOCK_STORAGE_KEY)
const base = getTechniqueRepo() ?? createMockRepo()
let repo: TechniqueRepo = base
if (q.get('drills') === 'new') {
  const today = new Date().toISOString()
  repo = { ...base, mode: base.mode, listDrills: async () => [{ techniqueName: 'Half Guard Sweep (Underhook Sweep)', category: 'Sweeps', drilledAt: today }, { techniqueName: 'Half Guard Sweep (Underhook Sweep)', category: 'Sweeps', drilledAt: today }] }
}
const view: LibraryView = q.get('view') === 'detail' ? { kind: 'detail', code: q.get('code') ?? 'WS8' } : q.get('view') === 'systems' ? { kind: 'systems', systemId: q.get('system') ?? undefined } : { kind: 'list' }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="min-h-screen bg-surface px-4 py-5 max-w-[480px] mx-auto">
      <TechniqueLibrary repo={repo} initialView={view} onLogDrill={() => {}} />
    </div>
  </StrictMode>,
)
