import { useEffect, useState } from 'react'
import { goToBaseAssessment } from '../lib/baseAssessment'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { supabase, SUPABASE_URL, SUPABASE_ANON } from '../lib/supabase'
import { startBaseCheckout } from '../lib/baseCheckout'
import { Spinner } from '../components/Spinner'
import { AlertTriangle, CheckCircle, Unlock, TrendingUp } from 'lucide-react'
import { cn } from '../lib/utils'
import { useHipFlexCutover } from '../lib/hipFlexCutover'
import { computePRS, readinessBand, PRS_BILATERAL } from '../lib/readiness'
import { BAND_FULL, BAND_DESC } from '../lib/mobilityBands'
import { resultsAccess, type ResultsAccess } from '../lib/resultsAccess'
import type { Profile, SportEntitlement } from '../hooks/useProfile'
import { ActiveBaseResults } from '../components/ActiveBaseResults'
import { ResultsNav } from '../components/ResultsNav'

async function loadResultsAccess(): Promise<ResultsAccess> {
  try {
    const { data, error } = await supabase.rpc('get_my_profile')
    if (error || !data) return 'unknown'
    const result = data as { profile: Profile | null; sport_entitlements?: SportEntitlement[] }
    return resultsAccess(result.profile, result.sport_entitlements)
  } catch {
    return 'unknown'
  }
}

const CHECKOUT_URL = `${SUPABASE_URL}/functions/v1/create-checkout-session`

// ── PRS scoring: shared in ../lib/readiness (hip flexion is not in the score) ──
const BILATERAL_JOINTS = PRS_BILATERAL

const JOINT_LABELS: Record<string, string> = {
  hip_er: 'Hip External Rotation', hip_ir: 'Hip Internal Rotation',
  hip_abd: 'Hip Abduction', hip_flex: 'Hip Flexion',
  shoulder_er: 'Shoulder External Rotation', shoulder_flex: 'Shoulder Flexion',
  ankle_df: 'Ankle Dorsiflexion', cervical_lat: 'Cervical Lateral Flex',
  lumbar_flex: 'Lumbar Flexion', lumbar_ext: 'Lumbar Extension',
}

function getPRSTier(a: object): { label: string; color: string; bg: string; desc: string } {
  // FG-37 J1: Base bands (Steady / Building / Needs focus), same worst-joint rule as Base mobilityBands.ts
  const band = readinessBand(a)
  if (band === 3) return { label: BAND_FULL[3],       color: 'text-teal',       bg: 'bg-teal-light',       desc: BAND_DESC[3] }
  if (band === 2) return { label: BAND_FULL[2],  color: 'text-yellow-tier', bg: 'bg-yellow-tier-bg',  desc: BAND_DESC[2] }
  return { label: BAND_FULL[1],     color: 'text-red-tier',   bg: 'bg-red-tier-bg',     desc: BAND_DESC[1] }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getTopAsymmetries(assessment: Record<string, any>): Array<{ joint: string; gap: number; left: number; right: number }> {
  return BILATERAL_JOINTS
    .map(j => {
      const l = assessment[j.l], r = assessment[j.r]
      if (l == null || r == null) return null
      return { joint: JOINT_LABELS[j.l.replace('_l', '')] ?? j.l, gap: Math.abs(l - r), left: l, right: r }
    })
    .filter(Boolean)
    .sort((a, b) => b!.gap - a!.gap)
    .slice(0, 3) as Array<{ joint: string; gap: number; left: number; right: number }>
}

export function ResultsPreview() {
  useHipFlexCutover() // re-render when the FG-36 cutover is read
  const { user, session } = useAuth()
  const navigate = useNavigate()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [assessment, setAssessment] = useState<Record<string, any> | null>(null)
  const [loading, setLoading]       = useState(true)
  const [paying, setPaying]         = useState(false)
  const [error, setError]           = useState('')
  const [access, setAccess]         = useState<ResultsAccess>('unknown')
  const [attempt, setAttempt]       = useState(0)

  useEffect(() => {
    if (!user) return
    ;(async () => {
      // Check if already paid
      const { data: userRow } = await supabase
        .from('users')
        .select('subscription_status')
        .eq('id', user.id)
        .maybeSingle()

      // 'active' and 'trialing' both unlock the dashboard — same set as
      // ProtectedRoute (PAID_STATUSES). 'trialing' is Stripe-managed and is
      // only ever set by the Stripe webhook, never by the signup form (see
      // incident 2026-06-10 — historically 'trialing' was seeded client-side,
      // which bypassed checkout entirely).
      if (userRow?.subscription_status === 'active' || userRow?.subscription_status === 'trialing') {
        navigate('/dashboard/my-game', { replace: true })
        return
      }

      // Read Base membership and sport entitlements through the same source as ProtectedRoute.
      const currentAccess = await loadResultsAccess()
      setAccess(currentAccess)
      if (currentAccess === 'dashboard') {
        navigate('/dashboard/my-game', { replace: true })
        return
      }
      if (currentAccess === 'active-base' || currentAccess === 'unknown') {
        setLoading(false)
        return
      }

      // Load latest assessment
      const { data } = await supabase
        .from('assessments')
        .select('*')
        .eq('user_id', user.id)
        .order('assessed_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      setAssessment(data ?? null)
      setLoading(false)
    })()
  }, [user, navigate, attempt])

  const handleUnlock = async () => {
    if (!session || access !== 'checkout') return
    setPaying(true)
    setError('')
    try {
      // Recheck before checkout so an active Base member is never charged again.
      const currentAccess = await loadResultsAccess()
      if (currentAccess !== 'checkout') {
        setAccess(currentAccess)
        if (currentAccess === 'dashboard') navigate('/dashboard/my-game', { replace: true })
        return
      }
      // Decision 3 (Jim, Dec 27 2026): Base-only checkout, no pack in the cart (see src/lib/baseCheckout.ts).
      // ROMRx Base and ROMRx +BJJ are separate products and separate charges.
      if (!user) return
      const r = await startBaseCheckout(
        { url: CHECKOUT_URL, accessToken: session.access_token, anonKey: SUPABASE_ANON, userId: user.id, email: user.email ?? '' },
        fetch,
        (url) => { window.location.href = url },
      )
      if (r.ok) return
      setError(r.error)
    } catch (e) {
      setError('Something went wrong. Please try again.')
    } finally {
      setPaying(false)
    }
  }

  if (loading) return <Spinner />

  if (access === 'active-base') return <ActiveBaseResults />

  if (access === 'unknown') return (
    <div className="min-h-screen bg-charcoal">
      <ResultsNav />
      <main className="max-w-lg mx-auto px-4 py-10 text-center space-y-4">
        <p role="alert" className="text-warm-white">We could not check your membership. Please try again.</p>
        <button type="button" className="btn-primary min-h-[44px]" onClick={() => { setLoading(true); setAttempt(n => n + 1) }}>Try again</button>
      </main>
    </div>
  )

  if (!assessment) return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="text-center max-w-sm space-y-4">
        <p className="text-charcoal font-semibold">No assessment found.</p>
        <button onClick={goToBaseAssessment} className="btn-primary">Take Assessment</button>
      </div>
    </div>
  )

  const prs = computePRS(assessment)
  const tier = getPRSTier(assessment)
  const asymmetries = getTopAsymmetries(assessment)

  return (
    <div className="min-h-screen bg-charcoal py-10 px-4">
      <div className="max-w-lg mx-auto space-y-6">

        {/* Header */}
        <div className="text-center">
          <h1 className="font-display font-bold text-warm-white text-2xl">Your Results Are In</h1>
          <p className="text-sm text-warm-white/60 mt-1">Position Readiness Protocol™ by ROMRx</p>
        </div>

        {/* PRS Score Card */}
        <div className="bg-charcoal-dark rounded-2xl border border-teal/30 p-6 text-center">
          <p className="text-xs font-bold text-teal uppercase tracking-widest mb-4">Position Readiness Score</p>
          <div className={cn('inline-flex items-center justify-center w-32 h-32 rounded-full border-4 mb-4', tier.bg, tier.color === 'text-teal' ? 'border-teal/40' : tier.color === 'text-yellow-tier' ? 'border-yellow-tier/40' : 'border-red-tier/40')}>
            <div>
              <span className={cn('font-display font-bold text-5xl leading-none block', tier.color)}>{prs}</span>
              <span className={cn('text-xs font-bold uppercase tracking-wide', tier.color)}>/ 100</span>
            </div>
          </div>
          <div className={cn('inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold mb-3', tier.bg, tier.color)}>
            <TrendingUp size={14} />
            {tier.label}
          </div>
          <p className="text-sm text-warm-white/70 leading-relaxed">{tier.desc}</p>
        </div>

        {/* Top asymmetries */}
        {asymmetries.length > 0 && (
          <div className="bg-charcoal-dark rounded-2xl border border-yellow-tier/30 p-5 space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle size={15} className="text-yellow-tier" />
              <p className="text-sm font-bold text-yellow-tier">Top Asymmetry Flags</p>
            </div>
            {asymmetries.map((a, i) => (
              <div key={i} className="flex items-center justify-between">
                <span className="text-sm text-warm-white/80">{a.joint}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-warm-white/50">L {a.left}° / R {a.right}°</span>
                  <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full', a.gap >= 15 ? 'bg-red-tier-bg text-red-tier' : 'bg-yellow-tier-bg text-yellow-tier')}>
                    {a.gap}° gap
                  </span>
                </div>
              </div>
            ))}
            <p className="text-xs text-warm-white/40 pt-1">Left and right sides that differ by a lot are shown above. Your full dashboard has more.</p>
          </div>
        )}

        {/* Teaser — locked content */}
        <div className="bg-charcoal-dark rounded-2xl border border-teal/20 p-5 space-y-3 relative overflow-hidden">
          <div className="absolute inset-0 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center z-10 rounded-2xl">
            <div className="text-center space-y-2">
              <Unlock size={28} className="text-gold mx-auto" />
              <p className="text-sm font-bold text-warm-white">Unlock Your Full Dashboard</p>
              <p className="text-xs text-warm-white/60">technique ratings, full protocol, ROMBot</p>
            </div>
          </div>
          <p className="text-xs font-bold text-teal uppercase tracking-wide mb-2">My Game - Technique Readiness</p>
          <div className="flex gap-2">
            <span className="text-xs bg-teal/20 text-teal px-3 py-1 rounded-full font-bold">GREEN</span>
            <span className="text-xs bg-yellow-tier-bg text-yellow-tier px-3 py-1 rounded-full font-bold">YELLOW</span>
            <span className="text-xs bg-red-tier-bg text-red-tier px-3 py-1 rounded-full font-bold">RED</span>
          </div>
          <p className="text-xs text-warm-white/40">Readiness colors compare your range of motion to what a position needs. They are not medical clearance and do not say whether a move is safe for you.</p>
          <div className="space-y-2">
            {['My Protocol - your stiffest, most uneven joints, the ones that need the most work', 'My Game - Offense + Defense Flow', 'ROMBot - Ask about your ROM results'].map(item => (
              <div key={item} className="flex items-center gap-2">
                <CheckCircle size={14} className="text-teal/40" />
                <span className="text-sm text-warm-white/40 blur-sm select-none">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        {error && <p className="text-xs text-center text-red-tier bg-red-tier-bg rounded-xl px-3 py-2">{error}</p>}
        <button
          onClick={handleUnlock}
          disabled={paying}
          className="w-full py-4 bg-gold text-charcoal font-display font-bold text-base rounded-2xl hover:bg-gold-hover transition-colors flex items-center justify-center gap-2"
        >
          {paying ? 'Setting up payment...' : <>
            <Unlock size={18} /> Get ROMRx Base ($60/yr)
          </>}
        </button>
        {/* Sport pack line: Jim's approved option B (L1038), no card sentence. Base charged March 1, 2027 (Jim L1487) */}
        <p className="text-center text-xs text-warm-white/50">
          Base is required. ROMRx Base is free until March 1, 2027, our beta launch trial period. Then $60, billed annually starting March 1, 2027, until you cancel. The BJJ Sport Pack is coming Spring 2027 for $149/year.
        </p>
        <p className="text-center text-xs text-warm-white/30">
          Canceling ends your access right away. Promo codes accepted at checkout. ROMRx is for adults 18 and older.
        </p>
      </div>
    </div>
  )
}
