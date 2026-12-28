import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'

const LINKS = [
  { href: '/athletes', label: 'For Athletes' },
  { href: '/coaches', label: 'For Coaches' },
  { href: '/schools', label: 'For Schools' },
]

// Full page links keep the static marketing pages and the app in sync.
export function PublicHeader() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() } }
    const outside = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', outside)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside) }
  }, [open])
  const link = 'inline-flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#FAF9F6]/85 hover:text-white hover:bg-white/10 whitespace-nowrap'
  return (
    <header ref={ref} className="sticky top-0 z-50 h-[60px] w-full bg-[#243037] border-b border-white/10" data-testid="public-header">
      <div className="max-w-6xl h-full mx-auto px-4 md:px-8 flex flex-nowrap items-center justify-between gap-4">
        <a href="/" className="inline-flex items-center min-h-[44px] font-display font-bold text-lg text-[#40c9c9] whitespace-nowrap">ROMRx +BJJ</a>
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-2">
          {LINKS.map(l => <a key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined} className={link}>{l.label}</a>)}
          <a href="/login" className={link + ' border border-white/30 ml-2'}>Sign In</a>
        </nav>
        <button ref={toggle} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="app-public-navigation"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-white/20 text-[#FAF9F6]">
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>
      <nav id="app-public-navigation" aria-label="Main navigation" hidden={!open} className="md:hidden absolute left-0 right-0 top-full bg-[#243037] border-b border-white/10 px-4 py-3 shadow-lg">
        <div className="flex flex-col gap-1">
          {LINKS.map(l => <a key={l.href} href={l.href} className={link + ' text-base'}>{l.label}</a>)}
          <a href="/login" className={link + ' text-base border border-white/30 mt-1'}>Sign In</a>
        </div>
      </nav>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="mt-auto w-full bg-[#1c2429] text-[#FAF9F6]/75 px-6 py-8 text-center text-xs">
      <p className="font-display font-bold text-base text-[#40c9c9]">ROMRx +BJJ</p>
      <p className="mt-1 text-sm text-[#FAF9F6]">Every way you move</p>
      <div className="mt-3 mb-2 flex flex-wrap justify-center gap-x-6">
        <a href="https://romrx.io/legal" className="inline-flex items-center min-h-[44px] hover:underline">Legal</a>
        <a href="https://romrx.io/legal#do-not-sell" className="inline-flex items-center min-h-[44px] hover:underline">Do Not Sell or Share My Personal Information</a>
        <a href="mailto:hello@romrx.io" className="inline-flex items-center min-h-[44px] hover:underline">hello@romrx.io</a>
      </div>
      <p>&copy; 2026 ROMRx LLC &middot; Dublin, Ohio</p>
    </footer>
  )
}
