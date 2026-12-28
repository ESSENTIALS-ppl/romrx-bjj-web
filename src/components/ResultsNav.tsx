import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { isTechniqueLibraryOn } from '../lib/bjjTechnique/flag'

export function ResultsNav() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSignOut = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await signOut()
      if (result?.error) throw result.error
      navigate('/login', { replace: true })
    } catch {
      setError('Could not sign out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const link = 'inline-flex items-center gap-1.5 min-h-[44px] px-2 text-sm font-medium text-charcoal whitespace-nowrap hover:text-teal'
  const links = (
    <>
      <a href="/" className={link}>Home</a>
      {isTechniqueLibraryOn() && <Link to="/demo/techniques" className={link}>Technique Library demo</Link>}
      <a href="/coaches" className={link}>My Coach <span className="text-xs text-charcoal-light">Coming Soon</span></a>
      <a href="/schools" className={link}>My School <span className="text-xs text-charcoal-light">Coming Soon</span></a>
    </>
  )

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-teal-light" data-testid="results-nav">
      <div className="max-w-5xl mx-auto px-3 sm:px-4 h-14 flex flex-nowrap items-center justify-between gap-2">
        <a href="/" className="font-display font-bold text-base text-teal whitespace-nowrap shrink-0">ROMRx +BJJ</a>
        <nav aria-label="Main navigation" className="hidden md:flex flex-nowrap items-center gap-1 ml-auto">{links}</nav>
        <button type="button" onClick={handleSignOut} disabled={busy}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-teal-light text-sm font-semibold text-charcoal whitespace-nowrap disabled:opacity-50">
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
        <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-controls="results-mobile-navigation"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex shrink-0 w-11 h-11 items-center justify-center rounded-xl text-charcoal">
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>
      <nav id="results-mobile-navigation" aria-label="Main navigation" hidden={!open}
        className="md:hidden absolute left-0 right-0 top-full bg-white border-b border-teal-light shadow-lg">
        <div className="px-3 py-3 flex flex-col gap-1">{links}</div>
      </nav>
      {error && <p role="alert" className="px-4 py-2 text-sm text-red-700">{error}</p>}
    </header>
  )
}
