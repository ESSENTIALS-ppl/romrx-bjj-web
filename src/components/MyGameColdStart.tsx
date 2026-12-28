import { useSearchParams } from 'react-router-dom'
import type { TechniqueRepo } from '../lib/bjjTechnique'
import { TechniqueLibrary } from './bjjTechnique/TechniqueLibrary'
import { PageHeader } from './PageHeader'
import { BASE_ASSESSMENT_HREF } from '../lib/baseAssessment'
import { CATALOG } from '../lib/bjjTechnique/mockData'

export const BELT_CONTEXT_NOTE = 'Your belt is profile context only. Technique belt labels are a reference and do not indicate competition legality. Check your academy and competition rules.'

export function MyGameColdStart({ repo, belt, unrated = 0 }: { repo: TechniqueRepo | null; belt?: string | null; unrated?: number }) {
  const [, setParams] = useSearchParams()
  const open = (view: 'list' | 'systems') => {
    setParams(view === 'systems' ? { lv: 'systems' } : { lv: 'list' })
    window.scrollTo?.({ top: 0 })
  }
  return (
    <div className="space-y-5" data-testid="my-game-cold-start">
      <PageHeader title="My Game" subtitle={(unrated > 0 ? '0 rated, ' + unrated + ' unrated' : '0 techniques rated') + ' · ' + (belt ?? 'white') + ' belt'} />
      <p className="text-xs text-charcoal-light" data-testid="belt-context">{BELT_CONTEXT_NOTE}</p>
      <section className="card p-5 space-y-3">
        <h2 className="font-display font-bold text-lg text-charcoal">No techniques rated yet</h2>
        <p className="text-sm text-charcoal-light">
          Your personalized ratings will appear here when your assessment results are available. You can still browse techniques and systems now.
        </p>
        <div className="flex flex-wrap gap-2">
          {repo && (
            <>
              <button type="button" className="btn-primary min-h-[44px]" onClick={() => open('list')}>Browse Technique Library</button>
              <button type="button" className="min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-light font-semibold text-charcoal bg-white" onClick={() => open('systems')}>Browse Systems</button>
            </>
          )}
          <a href={BASE_ASSESSMENT_HREF} className={repo ? 'inline-flex items-center min-h-[44px] px-5 py-2.5 rounded-xl border border-teal-light font-semibold text-charcoal bg-white' : 'btn-primary inline-flex items-center min-h-[44px]'}>
            Complete or update assessment
          </a>
        </div>
      </section>
      {repo ? <TechniqueLibrary repo={repo} /> : (
        <section className="card p-5 space-y-3" aria-label="Technique Library">
          <h2 className="font-display font-bold text-lg text-charcoal">Technique Library</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATALOG.map(t => <li key={t.code} className="text-sm text-charcoal">{t.name} <span className="text-xs text-charcoal-light">· Unrated</span></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
