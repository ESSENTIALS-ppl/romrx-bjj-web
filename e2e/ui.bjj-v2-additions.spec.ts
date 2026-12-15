// v2 additions (Avery): clear a note (hard delete), private tags (add, confirm delete, never in share or public page). LOCAL stack only.
import { test, expect, type Page, type BrowserContext } from '@playwright/test'
import pg from 'pg'
import { appendFileSync } from 'node:fs'
import { E, USERS } from './env'
import { attachDiag } from './harness'
import { COPY } from '../src/components/bjjTechnique/copy'

const BLOCKED_LOG = '/workspace/process/bjj-technique-run-20261214/e2e/logs/blocked-prod-requests.log'
const SHOTS = '/workspace/process/bjj-technique-run-20261214/e2e/screenshots/'
const CODE = 'WS8'
const SEARCH = 'Underhook Sweep'
const SECRET = 'Comp game v2zq'
const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}
const countA = async (t: string, extra = '') => (await db<{ n: number }>('select count(*)::int n from public.' + t + ' where user_id = $1 ' + extra, [USERS.A.id]))[0].n

async function guard(ctx: BrowserContext) {
  attachDiag(ctx, test.info().title.slice(0, 6))
  await ctx.route(/cqzvqzwwevnflinxgnpp|\.supabase\.co/, r => { appendFileSync(BLOCKED_LOG, new Date().toISOString() + ' ' + r.request().url().split('?')[0] + '\n'); return r.abort() })
  await ctx.addInitScript(() => {
    const w = window as unknown as { __shared: unknown[]; __copied: string[] }
    w.__shared = []; w.__copied = []
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: unknown) => { w.__shared.push(d) } })
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => { w.__copied.push(s) } } })
  })
}
async function login(page: Page, u: { email: string; password: string }) {
  await page.goto('/login')
  await page.locator('input[type=email]').first().fill(u.email)
  await page.locator('input[type=password]').first().fill(u.password)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.waitForURL(/dashboard|onboarding/, { timeout: 20_000 })
  // let the dashboard's own get_my_profile calls finish: a goto() while they are in flight aborts them (net::ERR_ABORTED, logged by the app as "get_my_profile error: TypeError: Failed to fetch")
  await page.waitForLoadState('networkidle')
}
async function openTechnique(page: Page) {
  await page.goto('/dashboard/my-game')
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await expect(page.getByTestId('technique-library')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER }).fill(SEARCH)
  const card = page.getByTestId('technique-card').filter({ hasText: SEARCH }).first()
  await card.getByRole('button', { name: COPY.VIEW_TECHNIQUE }).click()
  await expect(page.getByTestId('technique-detail')).toBeVisible()
}

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_tags']) await db('delete from public.' + t + ' where user_id = any($1)', [[USERS.A.id, USERS.B.id]])
})

test('UI-11 clear a note: confirm text, Keep it keeps, Delete removes only the note row, diary stays, reload shows empty', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  // a diary entry that must survive
  await page.getByRole('button', { name: COPY.DIARY_ADD }).first().click()
  await page.getByRole('textbox', { name: COPY.DIARY_INPUT_PLACEHOLDER }).fill('V2 diary survives note clear')
  await page.getByRole('button', { name: COPY.DIARY_SAVE }).click()
  await expect(page.getByTestId('diary-entry')).toHaveCount(1)
  await page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE }).fill('V2 note to clear')
  await page.getByRole('button', { name: COPY.PLACEHOLDER_NOTE_SAVE }).click()
  await expect(page.getByText(COPY.PLACEHOLDER_NOTE_SAVED)).toBeVisible()
  expect(await countA('bjj_technique_notes')).toBe(1)
  await page.getByTestId('clear-note').click()
  await expect(page.getByText("Clear your notes on this technique? Your diary entries stay. This can't be undone.")).toBeVisible()
  await page.screenshot({ path: SHOTS + 'ui-11a-note-clear-confirm.png', fullPage: true })
  await page.getByRole('button', { name: COPY.DIARY_DELETE_NO }).click()
  expect(await countA('bjj_technique_notes')).toBe(1)
  await page.getByTestId('clear-note').click()
  await page.getByTestId('clear-note-yes').click()
  await expect(page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE })).toHaveValue('')
  expect(await countA('bjj_technique_notes')).toBe(0)
  expect(await countA('bjj_technique_diary_entries')).toBe(1)
  await page.reload(); await openTechnique(page)
  await expect(page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE })).toHaveValue('')
  await expect(page.getByTestId('clear-note')).toHaveCount(0)
  await expect(page.getByTestId('diary-entry')).toHaveCount(1)
  await ctx.close()
})

test('UI-12 private tag: add, on the technique, never in share text or the public page, delete asks first and removes only the tag and its links', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  await page.getByTestId('add-tag-input').fill(SECRET)
  await page.getByTestId('add-tag').click()
  await expect(page.getByRole('button', { name: SECRET, pressed: true })).toBeVisible()
  expect(await countA('bjj_tags')).toBe(1)
  expect(await countA('bjj_technique_tags', 'and user_id is not null')).toBe(1)
  // share with everything on: private tag must not appear
  await page.getByRole('button', { name: COPY.SHARE, exact: true }).first().click()
  await page.getByLabel(COPY.SHARE_INCLUDE_DIARY).click()
  await page.getByRole('button', { name: COPY.SHARE_DIARY_PICK_SELECT_ALL }).click()
  await page.getByRole('button', { name: COPY.SHARE, exact: true }).last().click()
  const shared = await page.evaluate(() => JSON.stringify((window as unknown as { __shared: unknown[] }).__shared))
  expect(shared).toContain('Tags:')
  expect(shared).not.toContain(SECRET)
  await page.getByRole('button', { name: COPY.SHARE_DONE }).click()
  await expect(page.getByTestId('share-sheet')).toHaveCount(0)
  const pub = await ctx.newPage(); await pub.goto('/technique/' + CODE); await pub.waitForLoadState('networkidle')
  expect(await pub.locator('body').innerText()).not.toContain(SECRET)
  await pub.close()
  // delete: confirm first
  const techBefore = (await db<{ n: number }>('select count(*)::int n from public.techniques'))[0].n
  await page.locator('[data-testid^="delete-tag-"]').first().click()
  await expect(page.getByText("Delete this tag? It comes off every technique it's on. Your techniques stay.")).toBeVisible()
  await page.getByRole('button', { name: COPY.DIARY_DELETE_NO }).click()
  expect(await countA('bjj_tags')).toBe(1)
  await page.locator('[data-testid^="delete-tag-"]').first().click()
  await page.getByTestId('delete-tag-yes').click()
  await expect(page.getByRole('button', { name: SECRET })).toHaveCount(0)
  expect(await countA('bjj_tags')).toBe(0)
  expect(await countA('bjj_technique_tags', 'and user_id is not null')).toBe(0)
  expect((await db<{ n: number }>('select count(*)::int n from public.techniques'))[0].n).toBe(techBefore)
  expect(await countA('bjj_technique_diary_entries')).toBe(1)
  await page.screenshot({ path: SHOTS + 'ui-12-private-tag-deleted.png', fullPage: true })
  await ctx.close()
})
