import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useProfile } from '../hooks/useProfile'
import { useSport } from '../sports/SportProvider'
import { cn } from '../lib/utils'
import {
  Layers,
  MessageSquare,
  Settings,
  LogOut,
  Users,
  UserCheck,
  Building2,
  GraduationCap,
  Trophy,
  Syringe,
  Menu,
  X,
  WifiOff,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SportConfig } from '../sports/registry'

interface NavItem {
  to: string
  icon: LucideIcon
  label: string
  end?: boolean
  comingSoon?: boolean
}

const ATHLETE_ONLY_ROUTES = [
  '/dashboard/my-game',
  '/dashboard/my-protocol',
]

function buildAthleteNav(sport: SportConfig): NavItem[] {
  const items: NavItem[] = []
  if (sport.game_label) {
    items.push({ to: '/dashboard/my-game', icon: Layers, label: sport.game_label })
  }
  if (sport.has_coach_portal) {
    items.push({ to: '/dashboard/my-coach', icon: UserCheck, label: 'My Coach', comingSoon: true })
  }
  if (sport.has_schools) {
    items.push({ to: '/dashboard/my-school', icon: Building2, label: 'My School', comingSoon: true })
  }
  items.push({ to: '/dashboard/chat', icon: MessageSquare, label: 'ROMBot' })
  items.push({ to: '/dashboard/settings', icon: Settings, label: 'Settings' })
  return items
}

function buildCoachNav(sport: SportConfig): NavItem[] {
  const items: NavItem[] = [
    { to: '/dashboard/coach', icon: Users, label: 'My Team', end: true },
    { to: '/dashboard/coach-coaching', icon: GraduationCap, label: 'My Coaching' },
    { to: '/dashboard/coach-competitions', icon: Trophy, label: 'My Competitors' },
    { to: '/dashboard/coach-injury', icon: Syringe, label: 'My Injury' },
  ]
  if (sport.has_schools) {
    items.push({ to: '/dashboard/coach-school', icon: Building2, label: 'My School' })
  }
  items.push({ to: '/dashboard/chat', icon: MessageSquare, label: 'ROMBot' })
  items.push({ to: '/dashboard/settings', icon: Settings, label: 'Settings' })
  return items
}

/** Map sport theme_accent → Tailwind classes for active nav pill + brand text. */
function getThemeClasses(accent: string) {
  // Tailwind needs literal class names to be picked up by the JIT, so we
  // enumerate the supported accents here. Add new ones as new sports launch.
  switch (accent) {
    case 'crimson':
      return {
        brand: 'text-crimson',
        border: 'border-crimson-light',
        activeBg: 'bg-crimson text-white',
        hover: 'hover:bg-crimson-light hover:text-crimson',
      }
    case 'slate':
      return {
        brand: 'text-slate-700',
        border: 'border-slate-200',
        activeBg: 'bg-slate-700 text-white',
        hover: 'hover:bg-slate-100 hover:text-slate-800',
      }
    case 'teal':
    default:
      return {
        brand: 'text-teal',
        border: 'border-teal-light',
        activeBg: 'bg-teal text-white',
        hover: 'hover:bg-teal-light hover:text-teal',
      }
  }
}

export function Layout() {
  const { user, signOut } = useAuth()
  const { profile } = useProfile(user?.id)
  const { activeSport } = useSport()
  const navigate = useNavigate()
  const location = useLocation()
  const isCoach = profile?.portal_role === 'coach'
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)

  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => setOffline(false)
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  useEffect(() => { if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0) }, [location.pathname])

  const nav = useMemo(
    () => (isCoach ? buildCoachNav(activeSport) : buildAthleteNav(activeSport)),
    [isCoach, activeSport],
  )

  const theme = useMemo(() => getThemeClasses(activeSport.theme_accent), [activeSport.theme_accent])

  // Redirect coaches away from athlete-only pages
  useEffect(() => {
    if (!isCoach) return
    if (ATHLETE_ONLY_ROUTES.some((r) => location.pathname.startsWith(r))) {
      navigate('/dashboard/coach', { replace: true })
    }
  }, [isCoach, location.pathname, navigate])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const desktop = window.matchMedia('(min-width: 768px)')
    const onResize = () => {
      if (desktop.matches) setMenuOpen(false)
    }
    window.addEventListener('popstate', onPop)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    desktop.addEventListener('change', onResize)
    return () => {
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      desktop.removeEventListener('change', onResize)
    }
    function onPop() {
      setMenuOpen(false)
    }
  }, [menuOpen])

  const handleSignOut = async () => {
    setMenuOpen(false)
    await signOut()
    navigate('/')
  }

  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2'

  const renderLinks = (mobile: boolean) => nav.map(({ to, icon: Icon, label, end: isEnd, comingSoon }) => {
    const base = cn(
      'flex items-center whitespace-nowrap font-medium transition-colors shrink-0 min-h-[44px]',
      focusRing,
      mobile ? 'w-full gap-3 px-4 py-2 rounded-xl text-base' : 'gap-1.5 px-3 py-1.5 rounded-full text-sm',
    )
    const content = (isActive: boolean) => (
      <>
        <Icon size={mobile ? 18 : 14} aria-hidden="true" className={mobile ? 'shrink-0' : 'hidden lg:block shrink-0'} />
        <span>{label}</span>
        {comingSoon && (
          <span className={cn(
            'inline-flex items-center rounded-full font-semibold whitespace-nowrap',
            mobile ? 'ml-auto px-2.5 py-1 text-xs' : 'px-1.5 py-0.5 text-[11px] leading-none',
            isActive ? 'bg-white text-charcoal' : 'bg-slate-100 text-charcoal',
          )}>
            {mobile ? 'Coming Soon' : 'Soon'}
          </span>
        )}
      </>
    )
    return (
      <NavLink
        key={to}
        to={to}
        end={isEnd}
        onClick={() => setMenuOpen(false)}
        className={({ isActive }) => cn(base, isActive ? theme.activeBg : cn('text-charcoal-light', theme.hover))}
      >
        {({ isActive }) => content(isActive)}
      </NavLink>
    )
  })

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {/* Top nav */}
      <header ref={headerRef} className={cn('sticky top-0 bg-white border-b', menuOpen ? 'z-[60]' : 'z-10', theme.border)}>
        <div className={cn(isCoach ? 'max-w-7xl' : 'max-w-5xl', 'mx-auto px-4 flex flex-nowrap items-center justify-between h-14 gap-3')}>
          <span className={cn('font-display font-bold text-base whitespace-nowrap shrink-0', theme.brand)}>
            ROMRx +BJJ
          </span>
          <nav aria-label="Main navigation" className="hidden md:flex flex-nowrap items-center justify-end gap-1 flex-1 min-w-0">
            {renderLinks(false)}
          </nav>
          <button
            type="button"
            onClick={handleSignOut}
            className={cn('hidden md:flex shrink-0 min-h-[44px] min-w-[44px] p-2 items-center justify-center rounded-full text-charcoal-light hover:bg-red-50 hover:text-red-600 transition-colors', focusRing)}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={cn('md:hidden flex shrink-0 w-11 h-11 min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-charcoal hover:bg-surface transition-colors', focusRing)}
          >
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        <div
          id="mobile-navigation"
          hidden={!menuOpen}
          className={cn('md:hidden absolute left-0 right-0 top-full bg-white border-b shadow-lg max-h-[calc(100dvh-57px)] overflow-y-auto', theme.border)}
        >
          <nav aria-label="Main navigation" className="px-3 py-3 flex flex-col gap-1">
            {renderLinks(true)}
            <div className={cn('mt-2 pt-2 border-t', theme.border)}>
              <button
                type="button"
                onClick={handleSignOut}
                className={cn('w-full min-h-[44px] flex items-center gap-3 px-4 py-2 rounded-xl text-base font-medium text-charcoal-light hover:bg-red-50 hover:text-red-600 transition-colors', focusRing)}
              >
                <LogOut size={18} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </nav>
        </div>
      </header>

      {offline && (
        <div role="status" className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center" data-testid="offline-banner">
          <p className="text-xs font-medium text-amber-900 inline-flex items-center gap-1.5">
            <WifiOff size={13} aria-hidden="true" />
            Offline mode · Showing saved gym data
          </p>
        </div>
      )}

      {/* Page content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
