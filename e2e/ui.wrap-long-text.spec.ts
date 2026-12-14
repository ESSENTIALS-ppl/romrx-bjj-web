// V4-L1 (Avery): long unbroken user text wraps instead of widening the page. LOCAL stack only.
// Diary entry and note: 4000 unbroken characters. Tag: 40 and System name: 80, the longest the inputs and DB allow (a 4000-character tag or System name cannot be saved).
import { test, expect, type Page, type BrowserContext } from '@playwright/test'
import pg from 'pg'
import { appendFileSync } from 'node:fs'
import { E, USERS } from './env'
import { attachDiag } from './harness'
import { COPY } from '../src/components/bjjTechnique/copy'

const BLOCKED_LOG = '/workspace/process/bjj-technique-run-20261214/e2e/logs/blocked-prod-requests.log'
const SHOTS = '/workspace/process/evidence/bjj-technique-20261214/screenshots/v5-wrap/'
const CODE = 'WS8'
const SEARCH = 'Underhook Sweep'
const LONG = 'https://example.test/' + 'a'.repeat(4000 - 'https://example.test/'.length)
const TAG = 'T' + 'g'.repeat(39)
const SYS = 'S' + 'y'.repeat(79)
const db = async (sql: string, params: unknown[] = []) => { const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect(); try { await c.query(sql, params) } finally { await c.end() } }

async function guard(ctx: BrowserContext) {
  attachDiag(ctx, 'wrap')
  await ctx.route(/cqzvqzwwevnflinxgnpp|\.supabase\.co/, r => { appendFileSync(BLOCKED_LOG, new Date().toISOString() + ' ' + r.request().url().split('?')[0] + '\n'); return r.abort() })
}
async function login(page: Page) {
  await page.goto('/login')
  await page.locator('input[type=email]').first().fill(USERS.A.email)
  await page.locator('input[type=password]').first().fill(USERS.A.password)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.waitForURL(/dashboard|onboarding/, { timeout: 20_000 })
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
const widths = (page: Page) => page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth, body: document.body.scrollWidth }))
async function noOverflow(page: Page, where: string) {
  const w = await widths(page)
  expect(w.scroll, where + ' document scrollWidth ' + w.scroll + ' vs viewport ' + w.view).toBeLessThanOrEqual(w.view)
  expect(w.body, where + ' body scrollWidth').toBeLessThanOrEqual(w.view)
}
async function visibleAndTappable(page: Page, loc: ReturnType<Page['locator']>, name: string) {
  await expect(loc, name + ' visible').toBeVisible()
  const box = await loc.boundingBox()
  const vw = page.viewportSize()!.width
  expect(box, name + ' has a box').not.toBeNull()
  expect(box!.x, name + ' left edge inside viewport').toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width, name + ' right edge inside viewport (' + Math.round(box!.x + box!.width) + ' vs ' + vw + ')').toBeLessThanOrEqual(vw + 0.5)
  await loc.scrollIntoViewIfNeeded()
  const hit = await loc.evaluate(el => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === el || el.contains(t)) })
  expect(hit, name + ' is tappable (not covered)').toBe(true)
}

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_tags']) await db('delete from public.' + t + ' where user_id = $1', [USERS.A.id])
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
})
test.afterAll(async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_tags']) await db('delete from public.' + t + ' where user_id = $1', [USERS.A.id])
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
})

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test('V4-L1 long unbroken text wraps at ' + w, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await guard(ctx)
    const page = await ctx.newPage()
    await login(page)
    await openTechnique(page)

    // diary entry with 4000 unbroken characters
    if (await page.getByTestId('diary-entry').count() === 0) {
      await page.getByRole('button', { name: COPY.DIARY_ADD }).first().click()
      await page.getByRole('textbox', { name: COPY.DIARY_INPUT_PLACEHOLDER }).fill(LONG)
      await page.getByRole('button', { name: COPY.DIARY_SAVE }).click()
    }
    await expect(page.getByTestId('diary-entry').first()).toBeVisible()
    await noOverflow(page, w + ' diary entry')
    const cancelAdd = page.getByTestId('diary-add').getByRole('button', { name: COPY.CANCEL })
    await page.screenshot({ path: SHOTS + 'diary-' + w + '.png', fullPage: false })

    // edit mode shows Cancel next to the entry
    await page.getByRole('button', { name: COPY.DIARY_EDIT, exact: true }).first().click()
    const cancelEdit = page.getByTestId('diary-entry').getByRole('button', { name: COPY.CANCEL })
    await noOverflow(page, w + ' diary edit')
    await visibleAndTappable(page, cancelEdit, w + ' diary edit Cancel')
    await cancelEdit.click()

    // note with 4000 unbroken characters
    const note = page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE })
    if ((await note.inputValue()) !== LONG) {
      await note.fill(LONG)
      await page.getByRole('button', { name: COPY.PLACEHOLDER_NOTE_SAVE }).click()
      await expect(page.getByText(COPY.PLACEHOLDER_NOTE_SAVED)).toBeVisible()
    }
    await expect(note).toHaveValue(LONG)
    await noOverflow(page, w + ' note')
    await expect(page.getByTestId('note-counter')).toHaveText('4,000 of 4,000 characters')

    // private tag, 40 unbroken characters
    if (await page.getByRole('button', { name: TAG }).count() === 0) {
      await page.getByTestId('add-tag-input').fill(TAG)
      await page.getByTestId('add-tag').click()
    }
    await expect(page.getByRole('button', { name: TAG }).first()).toBeVisible()
    await noOverflow(page, w + ' tag chip')

    // share sheet: toggles and diary picker rows
    await page.getByRole('button', { name: COPY.SHARE, exact: true }).first().click()
    const sheet = page.getByTestId('share-sheet')
    await expect(sheet).toBeVisible()
    await noOverflow(page, w + ' share sheet')
    await page.getByLabel(COPY.SHARE_INCLUDE_DIARY).click()
    await expect(page.getByTestId('diary-picker')).toBeVisible()
    await noOverflow(page, w + ' share diary picker')
    for (const label of [COPY.SHARE_INCLUDE_NOTES, COPY.SHARE_INCLUDE_DIARY, COPY.SHARE_INCLUDE_VIDEOS]) {
      const t = sheet.getByRole('switch', { name: label }).or(sheet.getByLabel(label)).first()
      await t.scrollIntoViewIfNeeded()
      await visibleAndTappable(page, t, w + ' toggle ' + label)
    }
    const done = sheet.getByRole('button', { name: COPY.SHARE_DONE })
    await done.scrollIntoViewIfNeeded()
    await visibleAndTappable(page, done, w + ' share Done')
    await page.screenshot({ path: SHOTS + 'share-picker-' + w + '.png' })
    await done.click()
    await expect(sheet).toHaveCount(0)

    // System with an 80-character unbroken name
    await page.getByRole('button', { name: COPY.PLACEHOLDER_BACK, exact: true }).first().click()
    await page.getByRole('button', { name: COPY.PLACEHOLDER_SYSTEMS_ENTRY }).first().click()
    await expect(page.getByTestId('systems-view')).toBeVisible()
    if (await page.getByRole('button', { name: SYS }).count() === 0) {
      await page.getByRole('button', { name: COPY.PLACEHOLDER_NEW_SYSTEM }).click()
      const b = page.getByTestId('system-builder')
      await b.getByLabel(COPY.PLACEHOLDER_SYSTEM_NAME).fill(SYS)
      const sel = b.getByLabel(COPY.PLACEHOLDER_PICK_TECHNIQUE)
      const opts = await sel.locator('option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value).filter(Boolean))
      await sel.selectOption(opts[0]); await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click()
      await sel.selectOption(opts[1]); await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click()
      await b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM }).click()
    }
    await expect(page.getByRole('button', { name: SYS }).first()).toBeVisible()
    await page.getByRole('button', { name: SYS }).first().click()
    await noOverflow(page, w + ' system name')
    await page.screenshot({ path: SHOTS + 'system-' + w + '.png' })
    void cancelAdd; void CODE
    await ctx.close()
  })
}
