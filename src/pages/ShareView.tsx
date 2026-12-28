import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/Spinner'
import { ownedBaseUrl } from '../lib/utils'
import { normalizeJudoName } from '../lib/judoNames'
import { PublicFooter, PublicHeader } from '../components/PublicHeader'
import { TierBadge } from '../components/ui/TierBadge'
import {
  decodePrivateLessonBrief,
  parseBriefDescription,
  PRIVATE_LESSON_BRIEF_PATH_MODE,
  type BriefTechniqueItem,
  type PrivateLessonBriefPayload,
} from '../lib/privateLessonBrief'

interface SharedPlanRow {
  name: string
  description: string
  techniques: unknown[]
  path_mode: string
}

export function ShareView() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const [plan, setPlan] = useState<SharedPlanRow | null>(null)
  const [fallbackBrief, setFallbackBrief] = useState<PrivateLessonBriefPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!slug) {
      setError(true)
      setLoading(false)
      return
    }

    const encoded = searchParams.get('d')
    if (slug === 'brief' && encoded) {
      const decoded = decodePrivateLessonBrief(encoded)
      if (decoded) {
        setFallbackBrief(decoded)
      } else {
        setError(true)
      }
      setLoading(false)
      return
    }

    // access audit 2026-12-15: read through get_shared_game_plan, which returns only these four fields for this one slug.
    // The old direct table read needed a public row policy that exposed every column of every shared plan.
    supabase.rpc('get_shared_game_plan', { p_slug: slug }).maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) { setError(true) } else { setPlan(data as SharedPlanRow) }
        setLoading(false)
      })
  }, [slug, searchParams])

  if (loading) return <div className="min-h-screen bg-surface flex flex-col"><PublicHeader /><div className="flex-1 flex items-center justify-center"><Spinner /></div></div>
  if (error || (!plan && !fallbackBrief)) return (
    <div className="min-h-screen bg-surface flex flex-col"><PublicHeader /><div className="flex-1 flex items-center justify-center text-charcoal-light">
      <div className="text-center"><p className="font-bold text-lg mb-2">Plan not found</p><p className="text-sm">This link may have expired or been made private.</p><a href="https://romrxbjj.com" className="text-teal-dark text-sm mt-4 inline-flex items-center min-h-[44px]">← ROMRx +BJJ</a></div>
    </div></div>
  )

  const isBrief = Boolean(fallbackBrief) || plan?.path_mode === PRIVATE_LESSON_BRIEF_PATH_MODE

  if (isBrief) {
    const parsedDesc = plan ? parseBriefDescription(plan.description) : null
    const belt = fallbackBrief?.belt ?? parsedDesc?.belt
    const stiffestJoints = fallbackBrief?.stiffestJoints ?? parsedDesc?.stiffestJoints ?? []
    const aGameHeading = fallbackBrief?.aGameName
      ? `${fallbackBrief.aGameName}${typeof fallbackBrief.aGameReadyCount === 'number' && typeof fallbackBrief.aGameTotalCount === 'number' ? ` (${fallbackBrief.aGameReadyCount}/${fallbackBrief.aGameTotalCount} Ready)` : ''}`
      : parsedDesc?.aGameLine

    const rawTechs = (plan?.techniques ?? []) as BriefTechniqueItem[]
    const aGameTechs = fallbackBrief
      ? fallbackBrief.aGameTechniques
      : rawTechs.filter((t) => t.kind !== 'stuck')
    const stuckItems = fallbackBrief
      ? fallbackBrief.stuckSpots
      : rawTechs
          .filter((t) => t.kind === 'stuck')
          .map((t) => ({
            name: t.name,
            status: (t.tier === 'GREEN' ? 'ready' : t.tier === 'UNRATED' ? 'unrated' : 'rom_gap') as 'rom_gap' | 'unrated' | 'ready',
            headline: t.bottleneck || 'Flagged in live rolling',
            joints: Array.isArray(t.joints) ? t.joints : [],
          }))

    return (
      <div className="min-h-screen bg-surface flex flex-col">
        <PublicHeader />
        <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 sm:py-12" data-testid="private-lesson-brief-view">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-dark">30-Second Private Lesson Brief</p>
            {belt && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-charcoal capitalize">
                {belt} belt
              </span>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-8 space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-charcoal tracking-tight">Student Mobility & A-Game Snapshot</h1>
              <p className="text-sm text-charcoal-light mt-1">
                Read-only ROMRx +BJJ brief prepared for private lessons. No coach account required.
              </p>
            </div>

            {/* 1. Stiffest Joints */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-teal-dark">Stiffest Joints (Base ROM)</h2>
              {stiffestJoints.length === 0 ? (
                <p className="text-sm text-charcoal-light">No joint numbers included in this brief.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {stiffestJoints.map((j, i) => (
                    <div key={i} className="rounded-xl bg-surface border border-slate-200 p-3.5">
                      <p className="text-sm font-semibold text-charcoal">{j.label}</p>
                      {j.reading && <p className="text-xs text-charcoal-light mt-1">{j.reading}</p>}
                      {j.asymmetric && <p className="text-[11px] font-semibold text-amber-700 mt-1">Uneven L/R</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Current A-Game */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-teal-dark">
                Current A-Game{aGameHeading ? ` · ${aGameHeading}` : ''}
              </h2>
              {aGameTechs.length === 0 ? (
                <p className="text-sm text-charcoal-light">No active A-game techniques attached.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {aGameTechs.map((t, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3 bg-white">
                      <span className="w-6 h-6 rounded-full bg-teal/10 text-teal text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-charcoal">{normalizeJudoName(t.name)}</p>
                        {t.category && <p className="text-xs text-charcoal-light">{t.category}</p>}
                      </div>
                      <span className="ml-auto shrink-0"><TierBadge tier={t.tier} size="sm" /></span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Stuck in Sparring */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-teal-dark">
                Stuck in Sparring ({stuckItems.length})
              </h2>
              {stuckItems.length === 0 ? (
                <p className="text-sm text-charcoal-light">No sparring spots flagged for this session.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {stuckItems.map((s, i) => (
                    <div key={i} className="px-4 py-3 bg-white space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-charcoal">{normalizeJudoName(s.name)}</p>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          s.status === 'ready'
                            ? 'bg-emerald-50 text-emerald-700'
                            : s.status === 'unrated'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-50 text-amber-800'
                        }`}>
                          {s.headline}
                        </span>
                      </div>
                      {s.joints.length > 0 && (
                        <p className="text-xs text-charcoal-light">Limiting joints: {s.joints.join(', ')}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <a href={ownedBaseUrl('share_brief_cta')} className="block w-full text-center py-3 bg-teal text-white font-bold rounded-xl hover:bg-teal-dark transition-colors">
              Get Your Own ROMRx Mobility Brief
            </a>
          </div>
        </main>
        <PublicFooter />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <PublicHeader />
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 sm:py-12">
        <p className="text-xs uppercase tracking-wide text-charcoal-light mb-3">Shared Game Plan</p>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-8 space-y-5">
          <div>
            <h1 className="text-xl font-bold text-charcoal">{plan!.name}</h1>
            {plan!.description && <p className="text-sm text-charcoal-light mt-1">{plan!.description}</p>}
          </div>
          <div className="divide-y divide-slate-100">
            {(plan!.techniques as Array<{ name: string; tier: string; category: string }>).map((t, i) => (
              <div key={i} className="flex items-center gap-3 py-3">
                <span className="w-6 h-6 rounded-full bg-teal/10 text-teal text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                <div>
                  <p className="text-sm font-semibold text-charcoal">{normalizeJudoName(t.name)}</p>
                  <p className="text-xs text-charcoal-light">{t.category}</p>
                </div>
                <span className="ml-auto"><TierBadge tier={t.tier} size="sm" /></span>
              </div>
            ))}
          </div>
          <a href={ownedBaseUrl('share_cta')} className="block w-full text-center py-3 bg-teal text-white font-bold rounded-xl hover:bg-teal-dark transition-colors">Get Your Own Game Plan → Free Assessment</a>
        </div>
      </main>
      <PublicFooter />
    </div>
  )
}
