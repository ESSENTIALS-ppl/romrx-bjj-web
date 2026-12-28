import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ProtectedRoute } from './components/ProtectedRoute'
import { OnboardingRoute } from './components/OnboardingRoute'
import { Layout } from './components/Layout'
import { TermsReacceptGate } from './components/TermsReacceptGate'
import { Login } from './pages/Login'
import { AuthCallback } from './pages/AuthCallback'
import { AuthConfirm } from './pages/AuthConfirm'
import { Signup } from './pages/Signup'
import { BaseAssessmentRedirect } from './components/BaseAssessmentRedirect'
// pages/Assessment.tsx is retired (unrouted, kept until the open hip PR #93 merges; see BaseAssessmentRedirect).
import { MyGame } from './pages/MyGame'
import { MyProtocol } from './pages/MyProtocol'
import { Chat } from './pages/Chat'
import { Settings } from './pages/Settings'
import { CoachDashboard } from './pages/CoachDashboard'
import { CoachSignup } from './pages/CoachSignup'
import { ComingSoon } from './components/ComingSoon'
import { UserCheck, Building2 } from 'lucide-react'
import { ResultsPreview } from './pages/ResultsPreview'
import { PaymentSuccess } from './pages/PaymentSuccess'
import { Unsubscribe } from './pages/Unsubscribe'
import { ShareView } from './pages/ShareView'
import { PublicTechnique } from './pages/PublicTechnique'
import { TechniqueDemo } from './pages/TechniqueDemo'
import { isTechniqueLibraryOn } from './lib/bjjTechnique/flag'

// +BJJ Technique Library (flag VITE_BJJ_TECHNIQUE_LIBRARY=on). Flag off: these routes are not mounted.
const TECH_LIB_ON = isTechniqueLibraryOn()

// Old My Body bookmarks and the Base assessment return trip land on My Game.
function LegacyBodyRedirect() {
  const location = useLocation()
  return <Navigate to={{ pathname: '/dashboard/my-game', search: location.search, hash: location.hash }} replace />
}

// Client-side visits to / load the static marketing homepage instead of rendering a blank page.
function MarketingHomeRedirect() {
  useEffect(() => {
    window.location.replace('/marketing.html' + window.location.search + window.location.hash)
  }, [])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <TermsReacceptGate />
      <Routes>
        {/* Public routes */}
        <Route path="/login"          element={<Login />} />
        <Route path="/signup"          element={<Signup />} />
        <Route path="/signup/coach"     element={<CoachSignup />} />
        <Route path="/auth/callback"   element={<AuthCallback />} />
        <Route path="/auth/confirm"    element={<AuthConfirm />} />

        {/* Onboarding assessment funnel: authenticated only. A logged-out
            visitor here is a new athlete who bypassed Base, so OnboardingRoute
            sends them to the Base explainer rather than the retired standalone
            wizard. PaymentSuccess self-guards to /login and is left public. */}
        {/* The BJJ assessment is retired: the Base assessment on romrx.io is the only one (Jim, Oct 6 2026). */}
        <Route path="/onboarding/assessment" element={<BaseAssessmentRedirect />} />
        <Route element={<OnboardingRoute />}>
          <Route path="/onboarding/results"    element={<ResultsPreview />} />
        </Route>
        <Route path="/onboarding/payment-success" element={<PaymentSuccess />} />
        <Route path="/unsubscribe"     element={<Unsubscribe />} />
        <Route path="/game/:slug"       element={<ShareView />} />
        {TECH_LIB_ON && <Route path="/technique/:code" element={<PublicTechnique />} />}
        {TECH_LIB_ON && <Route path="/demo/techniques" element={<TechniqueDemo />} />}

        {/* / is handled by Netlify rewrite to marketing.html; this catches any edge case */}
        <Route path="/" element={<MarketingHomeRedirect />} />

        {/* Protected dashboard routes under /dashboard/* */}
        <Route element={<ProtectedRoute />}>
          {/* Bare /dashboard has no page of its own. Route it through the guard
              (unauthenticated -> /login, unpaid -> onboarding) and land paid
              users on the default section instead of rendering a blank page. */}
          <Route path="/dashboard" element={<Navigate to="/dashboard/my-game" replace />} />
          <Route element={<Layout />}>
            <Route path="/dashboard/my-body"     element={<LegacyBodyRedirect />} />
            <Route path="/dashboard/my-game"     element={<MyGame />} />
            <Route path="/dashboard/my-protocol" element={<MyProtocol />} />
            <Route path="/dashboard/chat"        element={<Chat />} />
            <Route path="/dashboard/settings"    element={<Settings />} />
            <Route path="/dashboard/coach"             element={<CoachDashboard defaultSection="team" />} />
            <Route path="/dashboard/coach-coaching"    element={<CoachDashboard defaultSection="coaching" />} />
            <Route path="/dashboard/coach-competitions" element={<CoachDashboard defaultSection="competitions" />} />
            <Route path="/dashboard/coach-injury"      element={<CoachDashboard defaultSection="injury" />} />
            <Route path="/dashboard/coach-school"      element={<CoachDashboard defaultSection="school" />} />
            <Route path="/dashboard/my-coach"     element={<ComingSoon title="My Coach" icon={UserCheck} />} />
            <Route path="/dashboard/my-school"    element={<ComingSoon title="My School" icon={Building2} />} />
          </Route>
        </Route>

        {/* Legacy redirects: old short paths -> /dashboard/* */}
        <Route path="/my-body"     element={<LegacyBodyRedirect />} />
        <Route path="/my-game"     element={<Navigate to="/dashboard/my-game"     replace />} />
        <Route path="/my-protocol" element={<Navigate to="/dashboard/my-protocol" replace />} />
        <Route path="/chat"        element={<Navigate to="/dashboard/chat"        replace />} />
        <Route path="/settings"    element={<Navigate to="/dashboard/settings"    replace />} />

        {/* Any unmatched route redirects to login instead of rendering blank. */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
