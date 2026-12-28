import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const h = vi.hoisted(() => ({
  active: false,
  cursor: 0,
  states: [] as unknown[],
  effects: [] as Array<() => void>,
  ranEffects: new Set<number>(),
  profile: { subscription_status: 'pending', base_status: 'active' } as Record<string, unknown> | null,
  entitlements: [] as Array<{ sport: string; status: string; expires_at: string | null }>,
  rpcError: false,
  assessment: { id: 'assessment-test', hip_ir_l: 20, hip_ir_r: 30 } as Record<string, unknown> | null,
  navigate: vi.fn(),
  checkout: vi.fn(),
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useState: (initial: unknown) => {
      if (!h.active) return actual.useState(initial)
      const i = h.cursor++
      if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? (initial as () => unknown)() : initial
      const set = (next: unknown) => {
        h.states[i] = typeof next === 'function' ? (next as (v: unknown) => unknown)(h.states[i]) : next
      }
      return [h.states[i], set]
    },
    useEffect: (effect: () => void, deps?: unknown[]) => {
      if (!h.active) return actual.useEffect(effect, deps)
      const i = h.cursor++
      if (!h.ranEffects.has(i)) {
        h.ranEffects.add(i)
        h.effects.push(effect)
      }
    },
  }
})

vi.mock('../../hooks/useAuth', () => {
  const auth = {
    user: { id: 'test-user', email: 'test@example.com' },
    session: { access_token: 'test-token' },
    signOut: vi.fn(),
  }
  return { useAuth: () => auth }
})
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => h.navigate }
})
vi.mock('../../lib/hipFlexCutover', () => ({ useHipFlexCutover: () => null }))
vi.mock('../../lib/baseCheckout', () => ({ startBaseCheckout: h.checkout }))
vi.mock('../../lib/supabase', () => ({
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON: 'test-anon',
  supabase: {
    rpc: async () => h.rpcError
      ? { data: null, error: { message: 'failed' } }
      : { data: { profile: h.profile, sport_entitlements: h.entitlements }, error: null },
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({
          data: table === 'users' ? { subscription_status: h.profile?.subscription_status ?? 'pending' } : h.assessment,
          error: null,
        }),
      }
      return q
    },
  },
}))

const flags = vi.hoisted(() => ({ env: null as Record<string, string> | null }))
vi.mock('../../lib/bjjTechnique/flag', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/bjjTechnique/flag')>()
  return { ...actual, readEnv: () => flags.env ?? actual.readEnv() }
})

import { ResultsPreview } from '../ResultsPreview'
import { formatJoint } from '../../lib/utils'
import { applyUnratedRule, countTechniqueRatings, formatTechniqueRatingCounts } from '../../lib/techniqueUnrated'
import { displayName } from '../../lib/bjjTechnique/content'
import { getTechniqueDemoRepo, getTechniqueRepo, __resetTechniqueRepo } from '../../lib/bjjTechnique'

function renderPage(): ReactNode {
  h.cursor = 0
  h.active = true
  try {
    return ResultsPreview()
  } finally {
    h.active = false
  }
}

async function mount(): Promise<ReactNode> {
  renderPage()
  for (const effect of h.effects.splice(0)) effect()
  await new Promise(resolve => setTimeout(resolve, 0))
  return renderPage()
}

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, node))
}

function findButton(node: ReactNode, text: string): (() => unknown) | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findButton(child as ReactNode, text)
      if (found) return found
    }
    return null
  }
  if (!isValidElement<{ children?: ReactNode; onClick?: () => unknown }>(node)) return null
  const children = node.props.children
  if (node.type === 'button' && JSON.stringify(children ?? '').includes(text)) return node.props.onClick ?? null
  return findButton(children, text)
}

beforeEach(() => {
  h.active = false
  h.cursor = 0
  h.states = []
  h.effects = []
  h.ranEffects = new Set()
  h.profile = { subscription_status: 'pending', base_status: 'active' }
  h.entitlements = []
  h.rpcError = false
  h.assessment = { id: 'assessment-test', hip_ir_l: 20, hip_ir_r: 30 }
  h.navigate.mockReset()
  h.checkout.mockReset()
  h.checkout.mockResolvedValue({ ok: true })
  vi.unstubAllEnvs()
  __resetTechniqueRepo()
})

describe('technique rating counts', () => {
  it('excludes Unrated techniques from the rated count', () => {
    const rows = [
      ...Array.from({ length: 50 }, () => ({ tier: 'GREEN' })),
      ...Array.from({ length: 30 }, () => ({ tier: 'YELLOW' })),
      ...Array.from({ length: 20 }, () => ({ tier: 'RED' })),
      ...Array.from({ length: 39 }, () => ({ tier: 'UNRATED' })),
    ]
    expect(countTechniqueRatings(rows)).toEqual({ rated: 100, unrated: 39 })
    expect(formatTechniqueRatingCounts(rows)).toBe('100 rated, 39 unrated')
  })

  it('treats missing tiers and skipped joints as unrated', () => {
    expect(countTechniqueRatings([{ tier: null }, { tier: undefined }, { tier: '' }, { tier: ' unrated ' }, { tier: 'GREEN' }]))
      .toEqual({ rated: 1, unrated: 4 })
    const rows = applyUnratedRule([
      { technique_id: 'a', tier: 'GREEN', limiting_joints: ['hip_ir:not_measured(min 40)'] },
      { technique_id: 'b', tier: 'RED', limiting_joints: [] },
    ], null, null)
    expect(formatTechniqueRatingCounts(rows)).toBe('1 rated, 1 unrated')
  })

  it('handles empty and fully rated lists', () => {
    expect(formatTechniqueRatingCounts([])).toBe('0 techniques rated')
    expect(formatTechniqueRatingCounts([{ tier: 'GREEN' }])).toBe('1 technique rated')
    expect(formatTechniqueRatingCounts([{ tier: 'GREEN' }, { tier: 'RED' }])).toBe('2 techniques rated')
  })
})

describe('plain English joint gates', () => {
  it('formats measured values and targets', () => {
    expect(formatJoint('hip_ir:20 vs min 40')).toBe('Hip internal rotation: 20° (target 40°+)')
    expect(formatJoint('hip_flex:55 vs min 60')).toBe('Hip flexion: 55° (target 60°+)')
    expect(formatJoint('shoulder_er_l:35.5 vs min 40')).toBe('Shoulder external rotation (L): 35.5° (target 40°+)')
  })

  it('uses centimeters for ankle dorsiflexion', () => {
    expect(formatJoint('ankle_df:4 vs min 6.1')).toBe('Ankle dorsiflexion: 4 cm (target 6.1 cm+)')
  })

  it('formats skipped measurements without showing zero', () => {
    expect(formatJoint('hip_er:not_measured(min 29)')).toBe('Hip external rotation: Not measured (target 29°+)')
    expect(formatJoint('hip_er:not_measured')).toBe('Hip external rotation: Not measured')
    expect(formatJoint('hip_ir:0 vs min 40')).toBe('Hip internal rotation: 0° (target 40°+)')
  })

  it('preserves plain joint labels and hides unknown raw details', () => {
    expect(formatJoint('hip_ir_l')).toBe('Hip internal rotation (L)')
    expect(formatJoint('ankle_df')).toBe('Ankle dorsiflexion')
    expect(formatJoint('hip_ir:internal_code')).toBe('Hip internal rotation')
  })
})

describe('ResultsPreview active Base guard', () => {
  it('shows navigation and the separate Spring 2027 launch to active Base members', async () => {
    const out = html(await mount())
    expect(out).toContain('Your ROMRx Base membership is active')
    expect(out).toContain('ROMRx +BJJ launches Spring 2027')
    expect(out).toContain('separate product')
    expect(out).toContain('Sign out')
    expect(out).toContain('Main navigation')
    expect(out).not.toContain('Get ROMRx Base')
    expect(out).not.toContain('$60')
    expect(out).not.toContain('My Body')
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it('shows the same active Base screen when there is no assessment', async () => {
    h.assessment = null
    const out = html(await mount())
    expect(out).toContain('Your ROMRx Base membership is active')
    expect(out).toContain('Sign out')
    expect(out).not.toContain('Get ROMRx Base')
  })

  it('treats an expired BJJ entitlement as inactive', async () => {
    h.entitlements = [{ sport: 'bjj', status: 'active', expires_at: '2020-01-01T00:00:00Z' }]
    expect(html(await mount())).toContain('Your ROMRx Base membership is active')
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it('sends users with active BJJ access to My Game', async () => {
    h.entitlements = [{ sport: 'bjj', status: 'active', expires_at: null }]
    await mount()
    expect(h.navigate).toHaveBeenCalledWith('/dashboard/my-game', { replace: true })
  })

  it('keeps Base checkout for users without an active Base membership', async () => {
    h.profile = { subscription_status: 'pending', base_status: 'inactive' }
    const tree = await mount()
    expect(html(tree)).toContain('Get ROMRx Base ($60/yr)')
    const click = findButton(tree, 'Get ROMRx Base')
    expect(click).not.toBeNull()
    await click!()
    expect(h.checkout).toHaveBeenCalledTimes(1)
  })

  it('blocks checkout if Base becomes active before the button is pressed', async () => {
    h.profile = { subscription_status: 'pending', base_status: 'inactive' }
    const click = findButton(await mount(), 'Get ROMRx Base')
    expect(click).not.toBeNull()
    h.profile = { subscription_status: 'pending', base_status: 'active' }
    await click!()
    expect(h.checkout).not.toHaveBeenCalled()
    expect(html(renderPage())).toContain('Your ROMRx Base membership is active')
  })

  it('does not offer checkout when membership cannot be checked', async () => {
    h.rpcError = true
    const out = html(await mount())
    expect(out).toContain('We could not check your membership')
    expect(out).toContain('Sign out')
    expect(out).not.toContain('Get ROMRx Base')
  })
})

describe('public demo and Judo names', () => {
  it('uses local sample data for the demo while the signed-in library uses Supabase', () => {
    try {
      flags.env = {
        VITE_BJJ_TECHNIQUE_LIBRARY: 'on',
        VITE_BJJ_TECHNIQUE_DATA: 'supabase',
        VITE_BJJ_TECHNIQUE_ALLOW_PROD: 'on',
      }
      expect(getTechniqueRepo()?.mode).toBe('supabase')
      expect(getTechniqueDemoRepo()?.mode).toBe('mock')
      flags.env.VITE_BJJ_TECHNIQUE_LIBRARY = 'off'
      expect(getTechniqueDemoRepo()).toBeNull()
    } finally {
      flags.env = null
    }
  })

  it('corrects older Judo names returned by the database', () => {
    expect(displayName('BT10', 'Circle Throw (Tomoenage)')).toBe('Circle Throw (Tomoe Nage)')
    expect(displayName('BT3', 'Hip Wheel (Koshiguruma)')).toBe('Hip Wheel (Koshi Guruma)')
    expect(displayName('BT8', 'Minor Inner Reap (Kouchigari)')).toBe('Minor Inner Reap (Ko Uchi Gari)')
  })
})
