// E-44: flag OFF. Runs in the 'flagoff' project against a LOCAL flag-off BUILD (vite build + preview, VITE_BJJ_TECHNIQUE_LIBRARY=off),
// or against a flag-off draft deploy: E2E_FLAGOFF_URL=https://<draft> npx playwright test --project=flagoff
// Signed-out tests (OFF-01) run in both modes. Signed-in tests (OFF-02, OFF-03) need the local stack, so they are skipped for a remote URL.
// OFF-03 compares against the code from before the library (baseline fcf0ef5 served by vite dev) when /workspace/bjj-baseline-fcf0ef5 exists.
// Every request to supabase.co is aborted and logged; local requests are recorded and checked.
import { test, expect, type Page, type BrowserContext } from '@playwright/test'
import { existsSync } from 'node:fs'
import { USERS } from './env'
import { COPY } from '../src/components/bjjTechnique/copy'
import { MOCK_STORAGE_KEY } from '../src/lib/bjjTechnique/mockRepo'
import { guard, db, SHOTS } from './harness'

const REMOTE = !!process.env.E2E_FLAGOFF_URL
const BASELINE = process.env.E2E_BASELINE_URL || (!REMOTE && existsSync('/workspace/bjj-baseline-fcf0ef5/package.json') ? 'http://127.0.0.1:' + (process.env.E2E_BASELINE_PORT || 5182) : '')
const LIB_REQ = /bjj_technique|bjj_tags|bjj_system|bjj_diary/
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

function watch(ctx: BrowserContext) {
  const urls: string[] = []
  ctx.on('request', r => urls.push(r.method() + ' ' + r.url()))
  return urls
}
async function loginAt(page: Page, base: string, u: { email: string; password: string }) {
  await page.goto(base + '/login')
  await page.locator('input[type=email]').first().fill(u.email)
  await page.locator('input[type=password]').first().fill(u.password)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.waitForURL(/dashboard|onboarding/, { timeout: 20_000 })
  await page.waitForLoadState('networkidle')
}
// A dev server finishes 'networkidle' before a tab's data request starts, so read the text only once it has stopped changing (same text 3 reads in a row, 400 ms apart).
async function settled(page: Page): Promise<string> {
  let prev = '', same = 0
  for (let i = 0; i < 40 && same < 3; i++) {
    const cur = norm(await page.locator('body').innerText())
    same = cur === prev ? same + 1 : 0
    prev = cur
    await page.waitForTimeout(400)
  }
  return prev
}
const TABS = ['Game Plan', 'My Flows', 'Library', 'My Full Plan']
async function tabTexts(page: Page, base: string, tag: string): Promise<Record<string, string>> {
  await page.goto(base + '/dashboard/my-game')
  await page.waitForLoadState('networkidle')
  const out: Record<string, string> = {}
  for (const t of TABS) {
    await page.getByRole('button', { name: t, exact: true }).click()
    await page.waitForLoadState('networkidle')
    out[t] = await settled(page)
    await page.screenshot({ path: SHOTS + 'off-' + tag + '-' + t.replace(/\s+/g, '-').toLowerCase() + '.png', fullPage: true })
  }
  return out
}

test.describe.configure({ mode: 'serial' })

test('OFF-01 (E-44) signed out: library routes are not mounted and no library request is made', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext(); await guard(ctx, 'OFF-01')
  const urls = watch(ctx)
  const page = await ctx.newPage()
  for (const path of ['/technique/WS8', '/technique/NOPE1', '/demo/techniques']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    // flag OFF: the route does not exist, so the app's catch-all sends the visitor to /login
    await expect(page).toHaveURL(/\/login$/)
    for (const id of ['public-technique', 'public-unavailable', 'public-cta', 'technique-library', 'technique-detail']) await expect(page.getByTestId(id)).toHaveCount(0)
    const body = norm(await page.locator('body').innerText())
    expect(body).not.toContain(COPY.SHARED_CTA_BUTTON)
    expect(body).not.toContain(COPY.SHARED_CTA_LINE)
    expect(body).not.toContain(COPY.SHARED_UNAVAILABLE_HEADLINE)
    await page.screenshot({ path: SHOTS + 'off-01-' + path.replace(/\W+/g, '-').slice(1) + '.png', fullPage: true })
  }
  expect(urls.filter(u => LIB_REQ.test(u)), 'no request to a library table or function').toEqual([])
  expect(await page.evaluate(k => localStorage.getItem(k), MOCK_STORAGE_KEY)).toBeNull()
  console.log('OFF-01 base=' + baseURL + ' requests=' + urls.length + ' library requests=0')
  await ctx.close()
})

test('OFF-02 (E-44) signed in with library data on the account: My Game has no library entry points, routes or requests', async ({ browser, baseURL }) => {
  test.skip(REMOTE, 'needs the local stack (sign-in); run locally')
  // the account has diary, note, video, tag and System rows: if the flag leaked, they would show
  await db("delete from public.bjj_technique_diary_entries where user_id = $1", [USERS.A.id])
  await db("insert into public.bjj_technique_diary_entries (user_id, technique_code, technique_name, body) values ($1, 'WS8', 'Half Guard Sweep', 'OFF flag diary must stay hidden')", [USERS.A.id])
  const ctx = await browser.newContext(); await guard(ctx, 'OFF-02')
  const urls = watch(ctx)
  const page = await ctx.newPage()
  await loginAt(page, baseURL!, USERS.A)
  const texts = await tabTexts(page, baseURL!, 'flagoff')
  for (const [tab, t] of Object.entries(texts)) {
    expect(t, tab).not.toContain('OFF flag diary must stay hidden')
    expect(t, tab).not.toContain(COPY.PLACEHOLDER_SYSTEMS_ENTRY + ' ')
  }
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  for (const id of ['technique-library', 'technique-detail', 'technique-card', 'systems-view', 'share-sheet', 'my-tags']) await expect(page.getByTestId(id)).toHaveCount(0)
  await expect(page.getByRole('button', { name: COPY.PLACEHOLDER_SYSTEMS_ENTRY })).toHaveCount(0)
  await expect(page.getByRole('button', { name: COPY.DIARY_ADD })).toHaveCount(0)
  await expect(page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER })).toHaveCount(0)
  await expect(page.getByPlaceholder('Search techniques...')).toBeVisible() // the existing library is still there
  // direct URLs are not routes
  for (const path of ['/technique/WS8', '/demo/techniques']) { await page.goto(path); await page.waitForLoadState('networkidle'); await expect(page.getByTestId('public-technique')).toHaveCount(0) }
  expect(urls.filter(u => LIB_REQ.test(u)), 'no request to a library table').toEqual([])
  expect(await page.evaluate(k => localStorage.getItem(k), MOCK_STORAGE_KEY)).toBeNull()
  console.log('OFF-02 base=' + baseURL + ' requests=' + urls.length + ' library requests=0')
  await db("delete from public.bjj_technique_diary_entries where user_id = $1", [USERS.A.id])
  await ctx.close()
})

test('OFF-03 (E-44) looks unchanged: flag-OFF build shows the same My Game text on every tab as the code from before the library (fcf0ef5)', async ({ browser, baseURL }) => {
  test.skip(REMOTE || !BASELINE, 'needs the local stack and the baseline folder /workspace/bjj-baseline-fcf0ef5')
  const run = async (base: string, tag: string) => {
    const ctx = await browser.newContext(); await guard(ctx, 'OFF-03')
    const page = await ctx.newPage()
    await loginAt(page, base, USERS.A)
    const t = await tabTexts(page, base, tag)
    await ctx.close()
    return t
  }
  const off = await run(baseURL!, 'off-build')
  const base = await run(BASELINE, 'baseline')
  for (const tab of TABS) {
    expect(off[tab].length, tab + ' has content').toBeGreaterThan(50)
    expect(off[tab], 'My Game tab "' + tab + '" text, flag-off build vs baseline').toBe(base[tab])
  }
  // control: the comparison can see a difference. Flag ON (the main server) must NOT match the baseline on the Library tab.
  const on = await run('http://127.0.0.1:' + (process.env.E2E_PORT || 5179), 'flagon-control')
  expect(on['Library'], 'control: flag-ON Library tab differs from baseline, so this comparison can detect a leak').not.toBe(base['Library'])
  console.log('OFF-03 compared tabs: ' + TABS.map(t => t + '=' + off[t].length + ' chars').join(', ') + ' (identical)')
})
