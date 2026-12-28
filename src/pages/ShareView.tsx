import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { Spinner } from '../components/Spinner'
import { ownedBaseUrl } from '../lib/utils'
import { normalizeJudoName } from '../lib/judoNames'
import { PublicFooter, PublicHeader } from '../components/PublicHeader'
import { TierBadge } from '../components/ui/TierBadge'

export function ShareView() {
  const { slug } = useParams<{ slug: string }>()
  const [plan, setPlan] = useState<{ name: string; description: string; techniques: unknown[]; path_mode: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!slug) return
    // access audit 2026-12-15: read through get_shared_game_plan, which returns only these four fields for this one slug.
    // The old direct table read needed a public row policy that exposed every column of every shared plan.
    supabase.rpc('get_shared_game_plan', { p_slug: slug }).maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) { setError(true) } else { setPlan(data as typeof plan) }
        setLoading(false)
      })
  }, [slug])

  if (loading) return <div className="min-h-screen bg-surface flex flex-col"><PublicHeader /><div className="flex-1 flex items-center justify-center"><Spinner /></div></div>
  if (error || !plan) return (
    <div className="min-h-screen bg-surface flex flex-col"><PublicHeader /><div className="flex-1 flex items-center justify-center text-charcoal-light">
      <div className="text-center"><p className="font-bold text-lg mb-2">Plan not found</p><p className="text-sm">This link may have expired or been made private.</p><a href="https://romrxbjj.com" className="text-teal-dark text-sm mt-4 inline-flex items-center min-h-[44px]">← ROMRx +BJJ</a></div>
    </div></div>
  )

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <PublicHeader />
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-8 sm:py-12">
        <p className="text-xs uppercase tracking-wide text-charcoal-light mb-3">Shared Game Plan</p>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-8 space-y-5">
          <div>
            <h1 className="text-xl font-bold text-charcoal">{plan.name}</h1>
            {plan.description && <p className="text-sm text-charcoal-light mt-1">{plan.description}</p>}
          </div>
          <div className="divide-y divide-slate-100">
            {(plan.techniques as Array<{ name: string; tier: string; category: string }>).map((t, i) => (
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
