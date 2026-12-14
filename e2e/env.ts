// Loads LOCAL-ONLY E2E settings from an env file outside git (never printed).
// Default file: /workspace/bjj-e2e-local/.e2e.env  (override with E2E_ENV_FILE)
import { readFileSync } from 'node:fs'

export const PROD_HOST = 'cqzvqzwwevnflinxgnpp.supabase.co'

function load(): Record<string, string> {
  const file = process.env.E2E_ENV_FILE || '/workspace/bjj-e2e-local/.e2e.env'
  const out: Record<string, string> = {}
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim())
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, '')
  }
  return out
}

export const E = load()

export function assertLocal(url: string, what: string): void {
  const host = new URL(url.replace(/^postgres(ql)?:/, 'http:')).hostname
  if (!(host === '127.0.0.1' || host === 'localhost')) {
    throw new Error('REFUSED: ' + what + ' is not local (' + host + '). These tests run against the local stack only.')
  }
}

assertLocal(E.LOCAL_SUPABASE_URL, 'LOCAL_SUPABASE_URL')
assertLocal(E.LOCAL_DB_URL, 'LOCAL_DB_URL')

export const SUPA_URL = E.LOCAL_SUPABASE_URL
export const ANON = E.LOCAL_SUPABASE_ANON_KEY
export const USERS = {
  A: { email: E.E2E_USER_A_EMAIL, password: E.E2E_USER_A_PASSWORD, id: E.E2E_USER_A_ID },
  B: { email: E.E2E_USER_B_EMAIL, password: E.E2E_USER_B_PASSWORD, id: E.E2E_USER_B_ID },
}
