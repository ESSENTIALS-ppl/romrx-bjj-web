import { useSearchParams } from 'react-router-dom'
import type { TechniqueRepo } from '../lib/bjjTechnique'
import { TechniqueLibrary, viewFromParams } from './bjjTechnique/TechniqueLibrary'
import { BASE_ASSESSMENT_HREF } from '../lib/baseAssessment'
import { CATALOG } from '../lib/bjjTechnique/mockData'

export const BELT_CONTEXT_NOTE = 'Your belt is profile context only. Technique belt labels are a reference and do not indicate competition legality. Check your academy and competition rules.'

const EMPTY_READINESS = new Map()

export function MyGameColdStart({ repo, belt, unrated = 0, hasAssessment = false }: { repo: TechniqueRepo | null; belt?: string | null; unrated?: number; hasAssessment?: boolean }) {
  const [params, setParams] = useSearchParams()
  const focused = repo != null && viewFromParams(params).kind !== 'list'
  const open = (view: 'list' | 'systems') => {
    setParams(view === 'systems' ? { lv: 'systems' } : { lv: 'list' })
    window.scrollTo?.({ top: 0 })
  }
  const b = belt ?? 'white'
  return (
    <div className="space-y-4" data-testid="my-game-cold-start">
      {!focused && (
        <>
          <div>
            <h1 className="font-display font-bold text-2xl text-charcoal tracking-tight">My Game</h1>
            <p className="text-sm text-charcoal-light mt-0.5">{(unrated > 0 ? '0 rated, ' + unrated + ' unrated' : '0 techniques rated') + ' · ' + b.charAt(0).toUpperCase() + b.slice(1) + ' belt'}</p>
          </div>
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
            <h2 className="font-display font-bold text-lg text-charcoal">{hasAssessment ? 'Your techniques are not rated yet.' : 'No techniques rated yet'}</h2>
            <p className="text-sm text-charcoal-light leading-relaxed">
              {hasAssessment
                ? 'You can still browse the technique library and systems now.'
                : 'Complete your assessment in ROMRx Base to see your techniques here. You can still browse techniques and systems now.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {repo && (
                <>
                  <button type="button" className="btn-primary min-h-[44px]" onClick={() => open('list')}>Browse Technique Library</button>
                  <button type="button" className="min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-light font-semibold text-charcoal bg-white" onClick={() => open('systems')}>Browse Systems</button>
                </>
              )}
              <a href={BASE_ASSESSMENT_HREF} className={repo ? 'inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-light font-semibold text-charcoal bg-white' : 'btn-primary inline-flex items-center min-h-[44px]'}>
                {hasAssessment ? 'Complete or update assessment' : 'Go to ROMRx Base'}
              </a>
            </div>
          </section>
        </>
      )}
      {repo ? <TechniqueLibrary repo={repo} readiness={EMPTY_READINESS} /> : (
        <section className="card p-5 space-y-3" aria-label="Technique Library">
          <h2 className="font-display font-bold text-lg text-charcoal">Technique Library</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATALOG.map(t => <li key={t.code} className="text-sm text-charcoal">{t.name} <span className="text-xs text-charcoal-light">· Unrated</span></li>)}
          </ul>
        </section>
      )}
      {!focused && <p className="text-xs text-charcoal-light" data-testid="belt-context">{BELT_CONTEXT_NOTE}</p>}
    </div>
  )
}
