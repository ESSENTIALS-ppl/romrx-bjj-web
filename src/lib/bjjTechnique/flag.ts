// Flag: VITE_BJJ_TECHNIQUE_LIBRARY. Exactly 'on' turns the library on; anything else is OFF.
// Data: VITE_BJJ_TECHNIQUE_DATA. 'supabase' uses the real tables; anything else uses the mock adapter.
// Safety: the supabase adapter is refused against the prod project unless
// VITE_BJJ_TECHNIQUE_ALLOW_PROD is exactly 'on' (set only after the migration is applied with Jim's yes).

export const FLAG_NAME = 'VITE_BJJ_TECHNIQUE_LIBRARY'
export const PROD_SUPABASE_HOST = 'cqzvqzwwevnflinxgnpp.supabase.co'

export type Env = Record<string, string | undefined>

export function readEnv(): Env {
  return (import.meta as unknown as { env: Env }).env ?? {}
}

export function isTechniqueLibraryOn(env: Env = readEnv()): boolean {
  return env.VITE_BJJ_TECHNIQUE_LIBRARY === 'on'
}

export type DataMode = 'mock' | 'supabase'

export function techniqueDataMode(env: Env = readEnv(), supabaseUrl?: string): DataMode {
  if (env.VITE_BJJ_TECHNIQUE_DATA !== 'supabase') return 'mock'
  const url = supabaseUrl ?? env.VITE_SUPABASE_URL ?? 'https://' + PROD_SUPABASE_HOST
  let host = ''
  try { host = new URL(url).host } catch { return 'mock' }
  if (host === PROD_SUPABASE_HOST && env.VITE_BJJ_TECHNIQUE_ALLOW_PROD !== 'on') return 'mock'
  return 'supabase'
}
