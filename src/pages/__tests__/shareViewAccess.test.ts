// access audit 2026-12-15: the shared game plan page must read only through the get_shared_game_plan RPC.
import { describe, expect, it } from 'vitest'
import src from '../ShareView.tsx?raw'

describe('ShareView data access', () => {
  it('calls the share RPC with the slug', () => {
    expect(src).toContain("supabase.rpc('get_shared_game_plan', { p_slug: slug })")
  })
  it('never reads the game_plans table directly', () => {
    expect(src).not.toMatch(/from\(['"]game_plans['"]\)/)
  })
})
