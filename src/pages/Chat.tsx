import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useProfile } from '../hooks/useProfile'
import { Spinner } from '../components/Spinner'
import { RecentChats } from '../components/RecentChats'
import { visibleChatContent } from '../lib/chatBackground'
import { Send, Loader2, Trash2, Wand2 } from 'lucide-react'
import { cn } from '../lib/utils'
import { supabase } from '../lib/supabase'
import { ChatMessageContent } from '../components/ChatMessageContent'

const START_LABELS: Record<string, string> = {
  standing: 'starting on the feet, fighting for takedowns',
  ontop:    'starting in a top position, looking to pass and control',
  onbottom: 'starting from guard on the bottom',
}
const FINISH_LABELS: Record<string, string> = {
  chokes: 'choke submissions (rear naked, triangle, guillotine)',
  arm:    'arm attack submissions (armbar, kimura, americana)',
  legs:   'leg attack submissions (heel hook, kneebar, ankle lock)',
}
const STYLE_LABELS: Record<string, string> = {
  explosive: 'explosive and physical',
  technical: 'patient and technical',
}

const AI_CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`

interface Message { role: 'user' | 'assistant'; content: string }



export function Chat() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, session } = useAuth()
  const { profile, loading: profileLoading } = useProfile(user?.id)
  const [messages, setMessages]             = useState<Message[]>([])
  const [input, setInput]                   = useState('')
  const [busy, setBusy]                     = useState(false)
  const [convId, setConvId]                 = useState<string | undefined>()
  const [error, setError]                   = useState('')
  const [gamePlanBanner, setGamePlanBanner] = useState<string | null>(null)
  const autoSentRef = useRef(false)
  const endRef = useRef<HTMLDivElement>(null)
  const chatRef = useRef<HTMLDivElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const [chatHeight, setChatHeight] = useState<number | null>(null)
  const [failedMessage, setFailedMessage] = useState<string | null>(null)

  const isCoach = profile?.portal_role === 'coach'
  // BJJ app: always ask ROMBot for BJJ (server honors it when the user owns BJJ).
  const chatSport = 'bjj'
  const isBase = false // BJJ app: never show the Base (bands) welcome

  // Load athlete roster for coach
  useEffect(() => {
    if (!isCoach || !user) return
    async function loadAthletes() {
      const { data: coachRow } = await supabase
        .from('coaches')
        .select('id')
        .eq('user_id', user!.id)
        .maybeSingle()
      if (!coachRow) return
      const { data: athletes } = await supabase
        .from('athletes')
        .select('user_id, belt')
        .eq('coach_id', coachRow.id)
      if (!athletes || athletes.length === 0) return

      const userIds = athletes.map(a => a.user_id).filter(Boolean) as string[]
      if (userIds.length === 0) return

      const { data: users } = await supabase
        .from('users')
        .select('id, full_name, email')
        .in('id', userIds)

      // Athletes loaded for roster reference (no longer needed for dropdown)
      void athletes; void users; // suppress unused warnings
    }
    loadAthletes()
  }, [isCoach, user])

  // FG-38/FG-06: reopen the last ROMBot chat (one account-wide history, any app). Reads the user's own rows (RLS user_id = auth.uid()).
  const [restoreDone, setRestoreDone] = useState(false)
  const freshKey = user ? `romrx_rombot_fresh_${user.id}` : ''
  useEffect(() => {
    if (!user) return
    // A game plan hand-off (?gameplan=) starts its own message; do not restore over it.
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('gameplan')) { setRestoreDone(true); return }
    let cancelled = false
    ;(async () => {
      try {
        const { data: convo } = await supabase
          .from('ai_conversations')
          .select('id, updated_at')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        const clearedAt = Number(localStorage.getItem(freshKey) || 0)
        if (convo && new Date(convo.updated_at).getTime() > clearedAt) {
          const { data: rows } = await supabase
            .from('ai_messages')
            .select('role, content, created_at')
            .eq('conversation_id', convo.id)
            .order('created_at', { ascending: false })
            .limit(50)
          if (!cancelled && rows && rows.length > 0) {
            setConvId(convo.id)
            setMessages(rows.reverse()
              .filter(r => r.role === 'user' || r.role === 'assistant')
              .map(r => ({ role: r.role as 'user' | 'assistant', content: r.role === 'user' ? visibleChatContent(r.content as string) : r.content as string }))
              .filter(r => !(r.role === 'user' && r.content === '')))
          }
        }
      } catch { /* fall back to a fresh chat */ }
      if (!cancelled) setRestoreDone(true)
    })()
    return () => { cancelled = true }
  }, [user, freshKey])

  useEffect(() => {
    if (messages.length === 0 && user && !profileLoading && restoreDone) {
      const name = (profile?.full_name ?? 'there').split(' ')[0]
      let welcome: string
      if (isCoach) {
        welcome = `Hey ${name} - I'm ROMBot, your team intelligence assistant.\n\nI can see your full roster's ROM scores and technique tiers. You can ask about specific athletes or your whole team:\n- "Who on my team is most at risk?"\n- "What's blocking [athlete] from Triangle Choke?"\n- "Who is ready to compete?"\n\nNote: ROMBot provides educational information only and is not medical advice.`
      } else if (isBase) {
        welcome = `Hey ${name} - I'm ROMBot, your mobility intelligence assistant.\n\nI can see your mobility bands (Needs focus / Building / Steady), your stiffest, most uneven joints, the ones that need the most work, and your daily plan. Ask me anything:\n\u2022 "Which joints need focus?"\n\u2022 "What's my daily plan?"\n\u2022 "How do I build ease in my hips?"\n\nNote: ROMBot provides educational information only and is not medical advice. Consult a healthcare professional before changing your training if you have pain or injury.`
      } else {
        welcome = `Hey ${name}, I'm ROMBot. I can see your Position Readiness results (At Risk to Ready) and your technique ratings (Ready / Developing / At Risk). Ask me anything:\n\u2022 "Which techniques are Ready for me?"\n\u2022 "Which joints should I work on first?"\n\u2022 "What does AT RISK mean?"\n\nNote: ROMBot provides educational information only and is not medical advice. Consult a healthcare professional before changing your training if you have pain or injury.`
      }
      setMessages([{ role: 'assistant', content: welcome }])
    }
  }, [user, profile, profileLoading, messages.length, isCoach, isBase, restoreDone])

  useEffect(() => {
    const el = messagesRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages])

  // Fit the chat to the visible viewport, including mobile browser bars and the on-screen keyboard.
  useEffect(() => {
    if (profileLoading) return
    const fit = () => {
      const el = chatRef.current
      if (!el) return
      const vv = window.visualViewport
      const viewportH = vv ? vv.height + vv.offsetTop : window.innerHeight
      const top = el.getBoundingClientRect().top + window.scrollY
      setChatHeight(Math.max(320, Math.floor(viewportH - top - 16)))
    }
    fit()
    window.addEventListener('resize', fit)
    window.visualViewport?.addEventListener('resize', fit)
    window.visualViewport?.addEventListener('scroll', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.visualViewport?.removeEventListener('resize', fit)
      window.visualViewport?.removeEventListener('scroll', fit)
    }
  }, [profileLoading])

  // Auto-send from My Game URL params (game plan or competition)
  useEffect(() => {
    if (autoSentRef.current || profileLoading || !session || messages.length === 0) return
    const params = new URLSearchParams(location.search)
    const gp = params.get('gameplan')
    if (gp !== '1' && gp !== '2') return
    autoSentRef.current = true
    navigate('/dashboard/chat', { replace: true })

    // ── Mode 2: refine an already-generated flow (Send to ROMBot button) ──
    if (gp === '2') {
      const token = params.get('flow')
      if (!token) return
      type RomBotHandoff = {
        label: string
        source: 'quick' | 'ai' | 'comp' | 'saved'
        techniques: { name: string; code: string; tier: string; category: string }[]
        branches?: { stepIndex: number; primary: string; alt: string }[]
        context?: Record<string, string>
      }
      let payload: RomBotHandoff | null = null
      try {
        const raw = sessionStorage.getItem(token)
        if (raw) payload = JSON.parse(raw) as RomBotHandoff
      } catch { /* ignore */ }
      if (!payload) {
        const fallback = (window as unknown as { __romBotHandoff?: Record<string, RomBotHandoff> }).__romBotHandoff
        payload = fallback?.[token] ?? null
      }
      if (!payload) return
      sessionStorage.removeItem(token)

      setGamePlanBanner(`Refining: ${payload.label}`)
      const techList = payload.techniques
        .map((t, i) => `${i + 1}. ${t.name} (${t.code}): ${t.tier.toUpperCase()} • ${t.category}`)
        .join('\n')
      const branchList = payload.branches?.length
        ? '\n\nBranches:\n' + payload.branches
            .map(b => `  • At step ${b.stepIndex + 1}: ${b.primary} → backup ${b.alt}`).join('\n')
        : ''
      const ctxList = payload.context && Object.keys(payload.context).length
        ? '\n\nContext:\n' + Object.entries(payload.context)
            .filter(([, v]) => v).map(([k, v]) => `  • ${k}: ${v}`).join('\n')
        : ''
      const msg = `I just built this flow in the ROMRx flow generator and want your feedback on it.\n\nFlow: ${payload.label}\nSource: ${payload.source}\n\nTechniques (in order):\n${techList}${branchList}${ctxList}\n\nGiven my ROM profile, technique tiers, and what you know about my training: (1) is this sequence sound, (2) what's the weakest transition and how do I shore it up, (3) what's one technique I should consider swapping or adding, and (4) what should I drill this week to make this flow actually work in live rolls?`
      setTimeout(async () => {
        setMessages(p => [...p, { role: 'user', content: msg }])
        setBusy(true); setError('')
        try {
          const res = await fetch(AI_CHAT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}`, 'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY },
            body: JSON.stringify({ message: msg, sport: chatSport }),
          })
          const data = await res.json()
          if (data.error) throw new Error(data.error)
          setConvId(data.conversation_id)
          setMessages(p => [...p, { role: 'assistant', content: data.reply }])
        } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong') }
        finally { setBusy(false) }
      }, 600)
      return
    }

    const mode = params.get('mode') ?? ''

    if (mode === 'competition') {
      // Competition plan mode
      const format   = params.get('format')   ?? ''
      const duration = params.get('duration') ?? ''
      const threat   = params.get('threat')   ?? ''
      const formatLabel   = ({ points: 'Points scoring', submission: 'Submission Only', mma: 'MMA / No-Gi' } as Record<string, string>)[format] ?? format
      const durationLabel = ({ under5: 'under 5 minutes', '5to8': '5 to 8 minutes', over8: '8+ minutes' } as Record<string, string>)[duration] ?? duration
      const threatLabel   = ({ takedown: 'takedown-heavy opponents', guard: 'guard players', leglock: 'leg lockers' } as Record<string, string>)[threat] ?? threat
      setGamePlanBanner(`Competition plan: ${formatLabel}, ${durationLabel} matches, vs ${threatLabel}`)
      const msg = `I just built a competition game plan using only my Ready techniques. Competition format: ${formatLabel}. Match duration: ${durationLabel}. My opponent tends to be ${threatLabel}. Based on my ROM profile and the techniques that are truly locked in for me, what is your strategic advice for this matchup? What should I prioritize, what should I avoid, and how do I put my Ready techniques to best use under competition pressure?`
      setTimeout(async () => {
        setMessages(p => [...p, { role: 'user', content: msg }])
        setBusy(true); setError('')
        try {
          const res = await fetch(AI_CHAT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}`, 'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY },
            body: JSON.stringify({ message: msg, sport: chatSport }),
          })
          const data = await res.json()
          if (data.error) throw new Error(data.error)
          setConvId(data.conversation_id)
          setMessages(p => [...p, { role: 'assistant', content: data.reply }])
        } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong') }
        finally { setBusy(false) }
      }, 600)
    } else {
      // Standard game plan mode
      const start    = params.get('start')    ?? ''
      const finish   = params.get('finish')   ?? ''
      const style    = params.get('style')    ?? ''
      const opponent = params.get('opponent') ?? ''
      if (!start || !finish || !style) return
      const startLabel  = START_LABELS[start]  ?? start
      const finishLabel = FINISH_LABELS[finish] ?? finish
      const styleLabel  = STYLE_LABELS[style]  ?? style
      const opponentLabels: Record<string, string> = {
        wrestler: 'wrestler / takedown-heavy player',
        guard: 'guard puller',
        leglock: 'leg locker',
        pressure: 'pressure passer',
      }
      const opponentNote = opponent && opponentLabels[opponent]
        ? ` My training partner tends to be a ${opponentLabels[opponent]}. Help me build a plan that counters their tendencies while staying within my Ready and Developing technique library.`
        : ''
      setGamePlanBanner(`Building your game plan: ${startLabel.split(',')[0]}, ${finishLabel.split(' (')[0]}, ${styleLabel} style`)
      const msg = `Build me a personalized BJJ game plan. I prefer ${startLabel}. My go-to finish is ${finishLabel}. My game style is ${styleLabel}.${opponentNote} Give me: a creative name for this game plan, a 4-step technique flow using only my available techniques (technique names, no codes), and explain why each technique fits my mobility profile.`
      setTimeout(async () => {
        setMessages(p => [...p, { role: 'user', content: msg }])
        setBusy(true); setError('')
        try {
          const res = await fetch(AI_CHAT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}`, 'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY },
            body: JSON.stringify({ message: msg, sport: chatSport }),
          })
          const data = await res.json()
          if (data.error) throw new Error(data.error)
          setConvId(data.conversation_id)
          setMessages(p => [...p, { role: 'assistant', content: data.reply }])
        } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong') }
        finally { setBusy(false) }
      }, 600)
    }
  }, [profileLoading, session, messages.length, location.search])

  const deliver = async (msg: string) => {
    setBusy(true)
    try {
      const body: Record<string, unknown> = {
        message: msg,
        conversation_id: convId,
        sport: chatSport,
      }
      // Coach mode: roster-level context is loaded server-side automatically
      const res = await fetch(AI_CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + session?.access_token,
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(typeof data.error === 'string' ? data.error : 'Request failed')
      setConvId(data.conversation_id)
      setMessages(p => [...p, { role: 'assistant', content: data.reply }])
    } catch {
      setError('Your message could not be sent. Check your connection and try again.')
      setFailedMessage(msg)
    } finally { setBusy(false) }
  }

  const send = async () => {
    if (!input.trim() || busy || !session) return
    const msg = input.trim()
    setInput(''); setError(''); setFailedMessage(null)
    setMessages(p => [...p, { role: 'user', content: msg }])
    await deliver(msg)
  }

  const retry = async () => {
    if (!failedMessage || busy || !session) return
    const msg = failedMessage
    setError(''); setFailedMessage(null)
    await deliver(msg)
  }

  if (profileLoading) return <Spinner />


  return (
    <div ref={chatRef} className="flex flex-col max-w-3xl mx-auto w-full" style={{ height: chatHeight ? chatHeight + 'px' : 'calc(100dvh - 7rem)' }}>
      <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
        <h1 className="font-display font-bold text-2xl text-charcoal tracking-tight">ROMBot</h1>
        <div className="flex items-center gap-1">
          <RecentChats accessToken={session?.access_token} onOpen={c => { setConvId(c.id); setMessages(c.messages) }} />
          <button type="button" onClick={() => { setMessages([]); setConvId(undefined); setError(''); setFailedMessage(null); if (freshKey) localStorage.setItem(freshKey, String(Date.now())) }}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl hover:bg-red-tier-bg text-charcoal-light hover:text-red-tier transition-colors" title="Clear chat" aria-label="Clear chat">
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Coach team context badge */}
      {isCoach && (
        <div className="flex items-center gap-2 bg-teal-light border border-teal/20 rounded-xl px-3 py-2 mb-2">
          <span className="text-xs font-medium text-teal flex-1">
            Team mode - ROMBot has full access to all your athletes' ROM profiles and technique readiness
          </span>
        </div>
      )}


      {/* Game plan context banner */}
      {gamePlanBanner && (
        <div className="flex items-center gap-2 bg-teal text-white rounded-xl px-3 py-2 mb-2">
          <Wand2 size={13} className="shrink-0" />
          <span className="text-xs font-medium flex-1">{gamePlanBanner}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setGamePlanBanner(null)} className="inline-flex items-center justify-center w-11 h-11 text-white/80 hover:text-white text-xs">x</button>
        </div>
      )}

      {/* Disclaimer banner */}
      <div className="flex shrink-0 items-start gap-2 border-b border-slate-200 pb-2">
        <span className="text-[11px] sm:text-xs text-charcoal-light leading-snug">
          <span className="font-semibold text-charcoal">Educational use only.</span> ROMBot is not medical advice - consult a healthcare professional for pain or injury. ROMBot is also not a black belt - consult your coach before attempting new techniques.
        </span>
      </div>

      {/* Messages */}
      <div ref={messagesRef} className="flex-1 overflow-y-auto overscroll-contain space-y-3 pt-4 pb-3 px-0.5 min-h-0 scroll-pt-4" data-testid="chat-messages">
        {messages.map((m, i) => (
          <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cn(
              'max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
              m.role === 'user'
                ? 'bg-teal text-white rounded-br-sm'
                : 'bg-white border border-teal-light text-charcoal rounded-bl-sm'
            )}>
              <ChatMessageContent text={m.content} />
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="bg-white border border-teal-light rounded-2xl rounded-bl-sm px-4 py-3">
              <div className="flex gap-1.5">
                {[0, 160, 320].map(d => (
                  <div key={d} className="w-2 h-2 bg-teal rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
                ))}
              </div>
            </div>
          </div>
        )}
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-center gap-2 text-xs text-center text-red-tier bg-red-tier-bg rounded-xl px-3 py-2">
            <p>{error}</p>
            {failedMessage && <button type="button" onClick={retry} disabled={busy} className="min-h-[44px] px-3 rounded-lg bg-white border border-red-tier/30 font-semibold">Retry</button>}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <div className="pt-3 border-t border-teal-light mt-2 shrink-0">
        <p className="text-[11px] text-charcoal-light mb-1.5">AI · ROMRx plan only</p>
        <div className="flex gap-2">
          <textarea
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder="Ask ROMBot a question"
            aria-label="Ask about your ROMRx assessment, plan, or a move"
            rows={1} className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-teal-light bg-surface text-base resize-none focus:outline-none focus:border-teal focus:bg-white transition-colors"
            style={{ minHeight: 44, maxHeight: 120 }}
          />
          <button onClick={send} disabled={busy || !input.trim()} aria-label="Send" className="btn-primary px-4 min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 shrink-0">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          </button>
        </div>
      </div>
    </div>
  )
}
