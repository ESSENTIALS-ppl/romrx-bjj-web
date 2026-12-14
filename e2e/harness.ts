// Shared helpers for the E2E specs added after the first run (LOCAL stack only). env.ts refuses non-local URLs.
import { expect, type Page, type BrowserContext } from '@playwright/test'
import pg from 'pg'
import { appendFileSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { E, SUPA_URL, ANON } from './env'

export const RUN = '/workspace/process/bjj-technique-run-20261214/e2e/'
export const SHOTS = RUN + 'screenshots/'
export const BLOCKED_LOG = RUN + 'logs/blocked-prod-requests.log'
export const DIAG_LOG = RUN + 'logs/page-diag.log'

export const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}

/** Records every console error, failed request and navigation per page, with the test title, so a console error can be tied to its cause. */
export function attachDiag(ctx: BrowserContext, label: string): void {
  ctx.on('page', page => {
    const t0 = Date.now()
    const w = (s: string) => appendFileSync(DIAG_LOG, new Date().toISOString() + ' [' + label + '] +' + String(Date.now() - t0).padStart(6) + 'ms ' + s + '\n')
    page.on('console', m => { if (m.type() === 'error') w('CONSOLE ' + m.text().replace(/\s+/g, ' ').slice(0, 140)) })
    page.on('requestfailed', r => w('REQFAILED ' + r.method() + ' ' + new URL(r.url()).pathname + ' ' + (r.failure()?.errorText ?? '')))
    page.on('framenavigated', f => { if (f === page.mainFrame()) w('NAV ' + new URL(f.url()).pathname) })
    page.on('close', () => w('PAGE_CLOSED'))
  })
}

/** Aborts every request to the prod project or any supabase.co host (counted in the blocked log) and stubs navigator.share and the clipboard. Optionally stubs the public CTA host. */
export async function guard(ctx: BrowserContext, label = 'test'): Promise<void> {
  attachDiag(ctx, label)
  await ctx.route(/cqzvqzwwevnflinxgnpp|\.supabase\.co/, r => { appendFileSync(BLOCKED_LOG, new Date().toISOString() + ' ' + r.request().url().split('?')[0] + '\n'); return r.abort() })
  await ctx.addInitScript(() => {
    const w = window as unknown as { __shared: unknown[]; __copied: string[] }
    w.__shared = []; w.__copied = []
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: unknown) => { w.__shared.push(d) } })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => { w.__copied.push(s) } } })
  })
}

export async function login(page: Page, u: { email: string; password: string }): Promise<void> {
  await page.goto('/login')
  await page.locator('input[type=email]').first().fill(u.email)
  await page.locator('input[type=password]').first().fill(u.password)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.waitForURL(/dashboard|onboarding/, { timeout: 20_000 })
  // let the dashboard's own get_my_profile calls finish: a goto() while they are in flight aborts them (net::ERR_ABORTED, logged by the app as "get_my_profile error: TypeError: Failed to fetch")
  await page.waitForLoadState('networkidle')
}

export { expect }

export const client = () => createClient(SUPA_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } })
export async function signIn(u: { email: string; password: string }): Promise<{ sb: SupabaseClient; jwt: string }> {
  const sb = client()
  const { data, error } = await sb.auth.signInWithPassword(u)
  if (error || !data.session) throw new Error('local sign-in failed')
  return { sb, jwt: data.session.access_token }
}
export const rest = (path: string, jwt: string | null, init: RequestInit = {}) =>
  fetch(SUPA_URL + '/rest/v1/' + path, { ...init, headers: { apikey: ANON, Authorization: 'Bearer ' + (jwt ?? ANON), 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers as Record<string, string> ?? {}) } })
