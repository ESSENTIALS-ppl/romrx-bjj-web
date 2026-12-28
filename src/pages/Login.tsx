import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { Lock, Mail, Loader2, Eye, EyeOff } from 'lucide-react'
import { ownedBaseUrl } from '../lib/utils'

export function Login() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [showPw, setShowPw]       = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [magicSent, setMagicSent] = useState(false)
  const [mode, setMode]           = useState<'password' | 'magic'>('password')
  const [cooldown, setCooldown]   = useState(0) // seconds remaining
  // AuthConfirm sends /login?error=link_expired when a sign-in link is invalid, expired or already used.
  const [linkExpired] = useState(() => new URLSearchParams(window.location.search).get('error') === 'link_expired')

  useEffect(() => {
    if (session) navigate('/dashboard/my-game', { replace: true })
  }, [session, navigate])

  // Restore cooldown from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('romrx_magic_sent_at')
    if (stored) {
      const secondsLeft = 60 - Math.floor((Date.now() - Number(stored)) / 1000)
      if (secondsLeft > 0) setCooldown(secondsLeft)
    }
  }, [])

  // Count down the cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  // ---- Email + password sign-in ----
  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) return
    setLoading(true); setError('')

    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (err) {
      setError(err.message === 'Invalid login credentials'
        ? 'Incorrect email or password.'
        : err.message)
    }
    // success → useEffect above handles redirect via session change
  }

  // ---- Magic link fallback ----
  const handleMagic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || cooldown > 0) return
    setLoading(true); setError('')

    const { error: err } = await supabase.auth.signInWithOtp({
      email,
      // shouldCreateUser: false. A magic link must never create an account: account creation only
      // happens where the terms checkbox is shown (Stacy, Oct 5).
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm`, shouldCreateUser: false },
    })
    setLoading(false)
    // Privacy (Stacy, Oct 5): never reveal whether an email has an account. With
    // shouldCreateUser: false, Supabase answers an unknown email with otp_disabled /
    // "Signups not allowed for otp" / user not found. Treat that exactly like success:
    // same screen, same cooldown, no error text.
    const noAccount = !!err && /signups? not allowed|otp_disabled|user[_ ]not[_ ]found/i.test(`${err.message} ${(err as { code?: string }).code ?? ''}`)
    if (err && !noAccount) {
      setError(err.message.includes('rate') || err.message.includes('many')
        ? 'Too many attempts. Wait a minute and try again, or use your password instead.'
        : err.message)
    } else {
      setMagicSent(true)
      // Set 60-second cooldown, persisted in localStorage so page refresh doesn't bypass it
      localStorage.setItem('romrx_magic_sent_at', String(Date.now()))
      setCooldown(60)
    }
  }

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-display font-bold text-teal text-3xl">ROMRx +BJJ</h1>
          <p className="text-charcoal-light text-sm mt-1">BJJ Athlete Dashboard</p>
        </div>

        {linkExpired && (
          <p data-testid="link-expired" className="text-xs text-red-tier bg-red-tier-bg rounded-lg px-3 py-2 mb-4 text-center">
            That sign-in link has expired or was already used. Sign in below or send a new magic link.
          </p>
        )}
        <div className="bg-white rounded-2xl border border-teal-light p-6 shadow-sm">
          {/* Mode tabs */}
          <div className="flex gap-1 bg-surface rounded-xl p-1 mb-5">
            <button
              onClick={() => { setMode('password'); setError('') }}
              className={`flex-1 py-1.5 min-h-[44px] rounded-lg text-sm font-medium transition-all ${
                mode === 'password' ? 'bg-white text-teal shadow-sm' : 'text-charcoal-light hover:text-charcoal'
              }`}
            >
              Password
            </button>
            <button
              onClick={() => { setMode('magic'); setError(''); setMagicSent(false) }}
              className={`flex-1 py-1.5 min-h-[44px] rounded-lg text-sm font-medium transition-all ${
                mode === 'magic' ? 'bg-white text-teal shadow-sm' : 'text-charcoal-light hover:text-charcoal'
              }`}
            >
              Magic link
            </button>
          </div>

          {mode === 'password' ? (
            <form onSubmit={handlePassword} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-charcoal-light uppercase tracking-wide mb-1.5">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" required autoFocus
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-light bg-surface text-base sm:text-sm focus:outline-none focus:border-teal focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-charcoal-light uppercase tracking-wide mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••" required
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-light bg-surface text-base sm:text-sm focus:outline-none focus:border-teal focus:bg-white transition-colors pr-10"
                  />
                  <button type="button" onClick={() => setShowPw(s => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-charcoal-light hover:text-teal">
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {error && <p className="text-xs text-red-tier bg-red-tier-bg rounded-lg px-3 py-2">{error}</p>}

              <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
                Sign in
              </button>

              <div className="flex items-center justify-between">
                <button type="button"
                  onClick={() => { setMode('magic'); setError(''); setMagicSent(false) }}
                  className="text-xs text-teal-dark underline py-3.5 -my-3.5">
                  Forgot password?
                </button>
                <button type="button"
                  onClick={() => { setMode('magic'); setError(''); setMagicSent(false) }}
                  className="text-xs text-charcoal-light underline py-3.5 -my-3.5">
                  Use magic link
                </button>
              </div>
            </form>
          ) : magicSent ? (
            <div className="text-center py-4">
              <div className="w-12 h-12 bg-teal-light rounded-full flex items-center justify-center mx-auto mb-3">
                <Mail size={22} className="text-teal" />
              </div>
              <h2 className="font-display font-bold text-base text-charcoal mb-1">Check your email</h2>
              <p className="text-sm text-charcoal-light">If that email has an account, we sent a sign-in link.</p>
              <p className="text-sm text-charcoal-light mt-2" data-testid="magic-new-here">New here? <a href={ownedBaseUrl('login_cta')} className="inline-flex items-center min-h-[44px] text-teal-dark underline">Create an account</a>.</p>
              <button onClick={() => { setMagicSent(false); setMode('password') }}
                className="mt-4 text-teal-dark text-xs underline py-3.5 -my-3.5">
                Use password instead
              </button>
            </div>
          ) : (
            <form onSubmit={handleMagic} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-charcoal-light uppercase tracking-wide mb-1.5">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" required autoFocus
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-teal-light bg-surface text-base sm:text-sm focus:outline-none focus:border-teal focus:bg-white transition-colors"
                />
              </div>

              {error && <p className="text-xs text-red-tier bg-red-tier-bg rounded-lg px-3 py-2">{error}</p>}

              <button type="submit" disabled={loading || cooldown > 0} className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60">
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Mail size={15} />}
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send magic link'}
              </button>
            </form>
          )}
        </div>

        {!magicSent && (
          <p className="text-center text-xs text-charcoal-light mt-4">
            New athlete?{' '}
            <a href={ownedBaseUrl('login_cta')} className="inline-flex items-center min-h-[44px] text-teal-dark underline">Create an account</a>
          </p>
        )}
        <p className="text-center text-xs text-charcoal-light mt-3">Position Readiness Protocol™ by ROMRx</p>
      </div>
    </main>
  )
}
