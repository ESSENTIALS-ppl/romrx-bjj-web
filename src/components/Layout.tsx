import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { isTechniqueLibraryOn } from '../lib/bjjTechnique'
import { useEffect, useMemo } from 'react'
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
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SportConfig } from '../sports/registry'

interface NavItem {
  to: string
  icon: LucideIcon
  label: string
  end?: boolean
}

const ATHLETE_ONLY_ROUTES = [
  '/dashboard/my-body',
  '/dashboard/my-game',
  '/dashboard/my-protocol',
]

/**
 * Build the athlete nav based on the active sport's config.
 * - Section labels (My Body / My Game / My Protocol) come from sport_config.
 * - Game tab is hidden if game_label is null (e.g. General has no game).
 * - School tab is hidden if has_schools = false.
 */
function buildAthleteNav(sport: SportConfig): NavItem[] {
  const items: NavItem[] = []
  // Hidden: My Body + My Protocol are ROMRx Base-only now. Full cleanup tracked in Notion post-migration.
  // if (sport.body_label) {
  //   items.push({ to: '/dashboard/my-body', icon: Dumbbell, label: sport.body_label })
  // }
  if (sport.game_label) {
    items.push({ to: '/dashboard/my-game', icon: Layers, label: sport.game_label })
  }
  // Hidden: My Body + My Protocol are ROMRx Base-only now. Full cleanup tracked in Notion post-migration.
  // if (sport.protocol_label) {
  //   items.push({
  //     to: '/dashboard/my-protocol',
  //     icon: ClipboardList,
  //     label: sport.protocol_label,
  //   })
  // }
  if (sport.has_coach_portal) {
    items.push({ to: '/dashboard/my-coach', icon: UserCheck, label: 'My Coach' })
  }
  if (sport.has_schools) {
    items.push({ to: '/dashboard/my-school', icon: Building2, label: 'My School' })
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

  const nav = useMemo(
    () => (isCoach ? buildCoachNav(activeSport) : buildAthleteNav(activeSport)),
    [isCoach, activeSport],
  )

  // +BJJ technique library build only (flag ON): 2-row header at phone width so every nav label fits. Flag OFF: unchanged.
  const fitNav = isTechniqueLibraryOn()
  const theme = useMemo(() => getThemeClasses(activeSport.theme_accent), [activeSport.theme_accent])

  // Redirect coaches away from athlete-only pages
  useEffect(() => {
    if (!isCoach) return
    if (ATHLETE_ONLY_ROUTES.some((r) => location.pathname.startsWith(r))) {
      navigate('/dashboard/coach', { replace: true })
    }
  }, [isCoach, location.pathname, navigate])

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {/* Top nav */}
      <header className={cn('sticky top-0 z-10 bg-white border-b', theme.border)}>
        <div className={cn('max-w-5xl mx-auto px-4 flex items-center h-14 gap-1', fitNav && 'h-auto flex-wrap py-1.5 sm:h-14 sm:flex-nowrap sm:py-0')}>
          <span className={cn('font-display font-bold mr-4 text-base', theme.brand, fitNav && 'flex-1 sm:flex-none')}>
            ROMRx · {activeSport.short_name}
          </span>
          <nav className={cn('flex gap-1 flex-1 overflow-x-auto scrollbar-none', fitNav && 'order-3 w-full basis-full flex-wrap overflow-visible sm:order-none sm:w-auto sm:basis-auto sm:flex-nowrap sm:overflow-x-auto')}>
            {nav.map(({ to, icon: Icon, label, end: isEnd }) => (
              <NavLink
                key={to}
                to={to}
                end={isEnd}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors',
                    fitNav && 'min-h-[44px] px-1.5 text-xs sm:px-3 sm:text-sm [&>svg]:hidden sm:[&>svg]:block',
                    isActive ? theme.activeBg : cn('text-charcoal-light', theme.hover),
                  )
                }
              >
                <Icon size={14} />
                {label}
              </NavLink>
            ))}
          </nav>
          <button
            onClick={handleSignOut}
            className={cn('ml-2 p-2 rounded-full text-charcoal-light hover:bg-red-50 hover:text-red-600 transition-colors', fitNav && 'order-2 min-h-[44px] min-w-[44px] flex items-center justify-center sm:order-none')}
            title="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
