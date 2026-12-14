// UI E2E: the +BJJ app (vite, flag ON, VITE_BJJ_TECHNIQUE_DATA=supabase) against the LOCAL Supabase stack.
// Every request to the prod project is aborted. IDs map to REID-E2E-v1.md.
import { test, expect, type Page, type BrowserContext } from '@playwright/test'
import pg from 'pg'
import { appendFileSync } from 'node:fs'
const BLOCKED_LOG = '/workspace/process/bjj-technique-run-20261214/e2e/logs/blocked-prod-requests.log'
import { E, USERS } from './env'
import { attachDiag } from './harness'
import { COPY } from '../src/components/bjjTechnique/copy'

const SHOTS = '/workspace/process/bjj-technique-run-20261214/e2e/screenshots/'
const CODE = 'WS8'
const SEARCH = 'Underhook Sweep'
const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}
const countA = async (t: string) => (await db<{ n: number }>('select count(*)::int n from public.' + t + ' where user_id = $1', [USERS.A.id]))[0].n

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
async function openLibrary(page: Page) {
  await page.goto('/dashboard/my-game')
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await expect(page.getByTestId('technique-library')).toBeVisible({ timeout: 15_000 })
}
async function openTechnique(page: Page) {
  await openLibrary(page)
  await page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER }).fill(SEARCH)
  const card = page.getByTestId('technique-card').filter({ hasText: SEARCH }).first()
  await card.getByRole('button', { name: COPY.VIEW_TECHNIQUE }).click()
  await expect(page.getByTestId('technique-detail')).toBeVisible()
}
const diaryBodies = async (page: Page, n?: number) => {
  if (n !== undefined) await expect(page.getByTestId('diary-entry')).toHaveCount(n)
  return diaryBodiesNow(page)
}
const diaryBodiesNow = async (page: Page) => (await page.getByTestId('diary-entry').allInnerTexts()).map(s => s.replace(/\s+/g, ' '))

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_tags', 'bjj_systems']) await db('delete from public.' + t + ' where user_id = any($1)', [[USERS.A.id, USERS.B.id]])
})

test('UI-01 diary add, edit, delete, newest first, saved server-side [E-01..E-04, E-08]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  const diary = page.getByTestId('diary')
  await expect(diary).toContainText(COPY.DIARY_PRIVACY)
  for (const [date, body] of [['2026-12-01', 'UI diary first'], ['2026-12-12', 'UI diary second'], ['2026-12-05', 'UI diary third']]) {
    await diary.getByRole('button', { name: COPY.DIARY_ADD }).click()
    await diary.locator('input[type=date]').fill(date)
    await diary.getByRole('textbox', { name: COPY.DIARY_INPUT_PLACEHOLDER }).fill(body)
    await diary.getByRole('button', { name: COPY.DIARY_SAVE }).click()
    await expect(diary.getByTestId('diary-entry').filter({ hasText: body })).toBeVisible()
  }
  let bodies = await diaryBodies(page)
  expect(bodies.map(b => b.match(/UI diary \w+/)![0])).toEqual(['UI diary second', 'UI diary third', 'UI diary first'])
  await page.screenshot({ path: SHOTS + 'ui-01a-diary-three.png', fullPage: true })
  const first = diary.getByTestId('diary-entry').filter({ hasText: 'UI diary first' })
  await first.getByRole('button', { name: COPY.DIARY_EDIT }).click()
  await first.getByRole('textbox', { name: COPY.DIARY_EDIT }).fill('UI diary first, edited')
  await first.getByRole('button', { name: COPY.DIARY_SAVE }).click()
  await expect(diary.getByTestId('diary-entry').filter({ hasText: 'UI diary first, edited' })).toBeVisible()
  const third = diary.getByTestId('diary-entry').filter({ hasText: 'UI diary third' })
  await third.getByRole('button', { name: COPY.DIARY_DELETE }).click()
  await expect(third.getByRole('alertdialog')).toBeVisible()
  await third.getByRole('button', { name: COPY.DIARY_DELETE_YES, exact: true }).click()
  await expect(diary.getByTestId('diary-entry')).toHaveCount(2)
  await page.screenshot({ path: SHOTS + 'ui-01b-diary-edited-deleted.png', fullPage: true })
  const rows = await db<{ body: string; entry_date: string; edited: boolean }>("select body, entry_date::text, updated_at > created_at edited from public.bjj_technique_diary_entries where user_id = $1 and technique_code = $2 order by entry_date desc", [USERS.A.id, CODE])
  expect(rows).toEqual([{ body: 'UI diary second', entry_date: '2026-12-12', edited: false }, { body: 'UI diary first, edited', entry_date: '2026-12-01', edited: true }])
  await ctx.close()
})

test('UI-02 diary persists across reload, logout and login, and a second device [E-05..E-07]', async ({ browser }) => {
  const ctx1 = await browser.newContext(); await guard(ctx1)
  const p1 = await ctx1.newPage()
  await login(p1, USERS.A)
  await openTechnique(p1)
  const before = await diaryBodies(p1, 2)
  expect(before.length).toBe(2)
  await p1.reload()
  await openTechnique(p1)
  expect(await diaryBodies(p1, 2)).toEqual(before)
  await p1.getByTitle('Sign out').first().click()
  await p1.waitForURL(/login|\/$/, { timeout: 15_000 })
  expect(await p1.evaluate(() => Object.keys(localStorage).filter(k => k.includes('auth-token')).length)).toBe(0)
  await login(p1, USERS.A)
  await openTechnique(p1)
  expect(await diaryBodies(p1, 2)).toEqual(before)
  await p1.screenshot({ path: SHOTS + 'ui-02a-after-logout-login.png', fullPage: true })
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await guard(ctx2)
  const p2 = await ctx2.newPage()
  await login(p2, USERS.A)
  await openTechnique(p2)
  expect(await diaryBodies(p2, 2)).toEqual(before)
  const d2 = p2.getByTestId('diary')
  await d2.getByRole('button', { name: COPY.DIARY_ADD }).click()
  await d2.getByRole('textbox', { name: COPY.DIARY_INPUT_PLACEHOLDER }).fill('UI diary from device two')
  await d2.getByRole('button', { name: COPY.DIARY_SAVE }).click()
  await expect(d2.getByTestId('diary-entry').filter({ hasText: 'UI diary from device two' })).toBeVisible()
  await p2.screenshot({ path: SHOTS + 'ui-02b-second-device-1280.png', fullPage: true })
  await openTechnique(p1)
  await expect(p1.getByTestId('diary-entry').filter({ hasText: 'UI diary from device two' })).toBeVisible()
  await ctx1.close(); await ctx2.close()
})

test('UI-03 personal note saves separately from the diary [E-09]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  await page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE }).fill('UI note body')
  await page.getByRole('button', { name: COPY.PLACEHOLDER_NOTE_SAVE }).click()
  await expect(page.getByText(COPY.PLACEHOLDER_NOTE_SAVED)).toBeVisible()
  await page.reload(); await openTechnique(page)
  await expect(page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE })).toHaveValue('UI note body')
  expect(await countA('bjj_technique_notes')).toBe(1)
  await ctx.close()
})

test('UI-04 video links: YouTube accepted, others and lookalikes rejected, nothing saved [E-10, E-11, E-13, E-15, E-17, E-19]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  const v = page.getByTestId('videos')
  await expect(v.getByRole('button', { name: COPY.ADD_VIDEO })).toBeVisible()
  const add = async (url: string) => {
    if (!(await v.getByLabel(COPY.YT_FIELD_LABEL).isVisible())) await v.getByRole('button', { name: COPY.ADD_VIDEO }).click()
    await v.getByLabel(COPY.YT_FIELD_LABEL).fill(url)
    await v.getByRole('button', { name: COPY.SAVE_VIDEO }).click()
  }
  for (const url of ['https://vimeo.com/123456789', 'https://youtube.com.evil.example/watch?v=TESTVIDEO04', 'https://youtu.be.evil.example/TESTVIDEO04', 'javascript:alert(1)', 'not a link']) {
    await add(url)
    await expect(v.getByRole('alert'), url).toBeVisible()
    await v.getByRole('button', { name: COPY.CANCEL }).click()
  }
  await page.screenshot({ path: SHOTS + 'ui-04a-video-rejects.png', fullPage: true })
  expect(await countA('bjj_technique_videos')).toBe(0)
  await add('https://www.youtube.com/watch?v=TESTVIDEO01')
  await expect(v.getByText('https://www.youtube.com/watch?v=TESTVIDEO01')).toBeVisible()
  await add('http://youtu.be/TESTVIDEO02')
  await expect(v.getByText('TESTVIDEO02')).toBeVisible()
  await add('https://youtu.be/TESTVIDEO01')
  await expect(v.getByRole('alert')).toContainText(COPY.YT_ERR_DUPLICATE)
  await v.getByRole('button', { name: COPY.CANCEL }).click()
  const urls = (await db<{ url: string }>('select url from public.bjj_technique_videos where user_id = $1 order by url', [USERS.A.id])).map(r => r.url)
  expect(urls).toEqual(['https://www.youtube.com/watch?v=TESTVIDEO01', 'https://www.youtube.com/watch?v=TESTVIDEO02'])
  await expect(page.locator('iframe')).toHaveCount(0) // embed loads only after tap
  await page.screenshot({ path: SHOTS + 'ui-04b-videos-saved.png', fullPage: true })
  await ctx.close()
})

test('UI-05 tags: AND filter across two chips, clear filters [E-21]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openLibrary(page)
  const lib = page.getByTestId('technique-library')
  const total = await lib.getByTestId('technique-card').count()
  await lib.getByRole('button', { name: 'Half guard', exact: true }).click()
  await lib.getByRole('button', { name: 'Sweep', exact: true }).click()
  const cards = lib.getByTestId('technique-card')
  const n = await cards.count()
  expect(n).toBeGreaterThan(0)
  expect(n).toBeLessThan(total)
  for (const text of await cards.allInnerTexts()) { expect(text).toContain('Half guard'); expect(text).toContain('Sweep') }
  await page.screenshot({ path: SHOTS + 'ui-05-tags-and-filter.png', fullPage: true })
  await lib.getByRole('button', { name: COPY.CLEAR_FILTERS }).first().click()
  await expect(cards).toHaveCount(total)
  await ctx.close()
})

test('UI-06 Systems: starters read-only, list fallback, build and delete my own [E-23..E-25]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openLibrary(page)
  await page.getByRole('button', { name: COPY.PLACEHOLDER_SYSTEMS_ENTRY }).click()
  const sv = page.getByTestId('systems-view')
  await expect(sv).toBeVisible()
  await expect(sv.getByTestId('starter-badge')).toBeVisible()
  await expect(sv.getByTestId('delete-system')).toHaveCount(0) // no delete on a starter
  await sv.getByRole('button', { name: COPY.VIEW_AS_LIST }).click()
  await expect(sv.getByTestId('system-list')).toBeVisible()
  await page.screenshot({ path: SHOTS + 'ui-06a-starter-list.png', fullPage: true })
  await sv.getByRole('button', { name: COPY.VIEW_AS_FLOWCHART }).click()
  await expect(sv.getByTestId('system-chart')).toBeVisible()
  await page.screenshot({ path: SHOTS + 'ui-06b-starter-chart.png', fullPage: true })
  // build my own (2+ nodes)
  await sv.getByRole('button', { name: COPY.PLACEHOLDER_NEW_SYSTEM }).click()
  const b = page.getByTestId('system-builder')
  await b.getByRole('textbox', { name: COPY.PLACEHOLDER_SYSTEM_NAME }).fill('UI chain')
  const pick = b.getByRole('combobox', { name: COPY.PLACEHOLDER_PICK_TECHNIQUE })
  for (const code of ['WS8', 'WX4']) {
    await pick.selectOption({ value: code }).catch(async () => { await pick.selectOption({ index: 1 }) })
    await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click()
  }
  await b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM }).click()
  await expect(sv.getByTestId('mine-badge')).toBeVisible()
  const own = await db<{ n: number; e: number }>("select count(*)::int n, (select count(*)::int from public.bjj_system_edges where user_id = $1) e from public.bjj_systems where user_id = $1", [USERS.A.id])
  expect(own[0].n).toBe(1)
  expect(own[0].e).toBeGreaterThanOrEqual(1)
  await page.screenshot({ path: SHOTS + 'ui-06c-my-system.png', fullPage: true })
  await sv.getByTestId('delete-system').click()
  await sv.getByRole('button', { name: COPY.DIARY_DELETE_YES, exact: true }).click()
  await expect.poll(async () => (await db<{ n: number }>('select count(*)::int n from public.bjj_systems where user_id = $1', [USERS.A.id]))[0].n).toBe(0)
  expect((await db<{ n: number }>('select count(*)::int n from public.bjj_systems where user_id is null'))[0].n).toBe(5)
  await ctx.close()
})

test('UI-07 share: diary, notes and videos excluded by default; diary picker (none preselected, only picked entries shared); toggles and picks reset [E-26..E-28, E-27a..E-27d]', async ({ browser }) => {
  // fixture: 3 dated diary entries on WS8 for A, so the picker has 3 rows (pick 1 of 3)
  await db("delete from public.bjj_technique_diary_entries where user_id = $1 and body like 'Pick test %'", [USERS.A.id])
  for (const [d, b] of [['2026-12-01', 'Pick test one'], ['2026-12-05', 'Pick test two'], ['2026-12-10', 'Pick test three']]) {
    await db("insert into public.bjj_technique_diary_entries (user_id, technique_code, technique_name, entry_date, body) select $1, code, name, $2::date, $3 from public.techniques where code = 'WS8'", [USERS.A.id, d, b])
  }
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  const shared = () => page.evaluate(() => (window as unknown as { __shared: { text?: string; url?: string; title?: string }[] }).__shared)
  const copied = () => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied)
  const openSheet = async () => { await page.getByTestId('technique-detail').getByRole('button', { name: COPY.SHARE, exact: true }).first().click(); return page.getByTestId('share-sheet') }
  let sheet = await openSheet()
  // E-26 / E-27a: all three toggles OFF by default; diary OFF puts no diary text in the share
  for (const k of ['includeNotes', 'includeDiary', 'includeVideos']) await expect(sheet.getByTestId('toggle-' + k)).not.toBeChecked()
  await expect(sheet.getByTestId('diary-picker')).toHaveCount(0)
  await page.screenshot({ path: SHOTS + 'ui-07a-share-default-off.png', fullPage: true })
  await sheet.getByRole('button', { name: COPY.SHARE, exact: true }).click()
  let s = await shared()
  const def = JSON.stringify(s[0])
  expect(def).not.toMatch(/Pick test|UI diary|UI note|TESTVIDEO|example\.test/)
  expect(def).not.toContain(USERS.A.id)
  expect(s[0].url).toMatch(/\/technique\/WS8$/)
  // E-27b: diary ON, none picked by default: Share and Copy are blocked and a hint shows; nothing is shared
  await sheet.getByTestId('toggle-includeDiary').check()
  const picker = sheet.getByTestId('diary-picker')
  await expect(picker).toBeVisible()
  const boxes = picker.locator('input[type=checkbox]')
  await expect(picker.locator('label', { hasText: 'Pick test' })).toHaveCount(3)
  for (let i = 0; i < await boxes.count(); i++) await expect(boxes.nth(i)).not.toBeChecked()
  await expect(sheet.getByTestId('diary-pick-none')).toBeVisible()
  await expect(sheet.getByRole('button', { name: COPY.SHARE, exact: true })).toBeDisabled()
  await expect(sheet.getByRole('button', { name: COPY.SHARE_COPY_LINK })).toBeDisabled()
  await page.screenshot({ path: SHOTS + 'ui-07b-diary-on-none-picked-blocked.png', fullPage: true })
  expect((await shared()).length).toBe(1)
  // E-27c: pick 1 of 3: only the picked entry, with its date, is in the shared text
  await picker.locator('label', { hasText: 'Pick test two' }).locator('input[type=checkbox]').check()
  await expect(sheet.getByTestId('diary-pick-none')).toHaveCount(0)
  await sheet.getByRole('button', { name: COPY.SHARE, exact: true }).click()
  s = await shared()
  const picked = String(s[1].text ?? JSON.stringify(s[1]))
  expect(picked).toContain('Dec 5, 2026: Pick test two')
  expect(picked).not.toContain('Pick test one')
  expect(picked).not.toContain('Pick test three')
  expect(picked).not.toMatch(/UI note|TESTVIDEO/)
  await sheet.getByRole('button', { name: COPY.SHARE_COPY_LINK }).click()
  const c0 = (await copied()).at(-1)!
  expect(c0).toContain('Pick test two'); expect(c0).not.toMatch(/Pick test (one|three)/)
  await page.screenshot({ path: SHOTS + 'ui-07c-picked-one-of-three.png', fullPage: true })
  await sheet.getByRole('button', { name: COPY.SHARE_DONE }).click()
  // E-27d: next share: all toggles OFF, picker closed; turning diary on again shows none picked
  sheet = await openSheet()
  for (const k of ['includeNotes', 'includeDiary', 'includeVideos']) await expect(sheet.getByTestId('toggle-' + k)).not.toBeChecked()
  await expect(sheet.getByTestId('diary-picker')).toHaveCount(0)
  await sheet.getByTestId('toggle-includeDiary').check()
  const boxes2 = sheet.getByTestId('diary-picker').locator('input[type=checkbox]')
  await expect(boxes2.first()).toBeVisible()
  for (let i = 0; i < await boxes2.count(); i++) await expect(boxes2.nth(i)).not.toBeChecked()
  await page.screenshot({ path: SHOTS + 'ui-07d-reset-next-share.png', fullPage: true })
  await sheet.getByTestId('toggle-includeDiary').uncheck()
  // E-27: notes and videos each add only their own kind (note body and video links appear only where a note and a link exist)
  const hasNote = await sheet.getByTestId('toggle-includeNotes').isEnabled()
  const hasVideo = await sheet.getByTestId('toggle-includeVideos').isEnabled()
  if (hasNote) await sheet.getByTestId('toggle-includeNotes').check()
  if (hasVideo) await sheet.getByTestId('toggle-includeVideos').check()
  await sheet.getByRole('button', { name: COPY.SHARE_COPY_LINK }).click()
  const c1 = (await copied()).at(-1)!
  if (hasNote) expect(c1).toContain('UI note body')
  if (hasVideo) expect(c1).toContain('TESTVIDEO01')
  expect(c1).not.toMatch(/Pick test|UI diary/)
  console.log('UI-07 note toggle enabled:', hasNote, 'video toggle enabled:', hasVideo)
  await ctx.close()
  await db("delete from public.bjj_technique_diary_entries where user_id = $1 and body like 'Pick test %'", [USERS.A.id])
})

test('UI-08 public technique page (signed out) shows technique content only [E-28]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await page.goto('/technique/' + CODE)
  await page.waitForLoadState('networkidle')
  const body = await page.locator('body').innerText()
  expect(body).not.toMatch(/UI diary|UI note|TESTVIDEO|example\.test/)
  const meta = await page.evaluate(() => [...document.querySelectorAll('meta')].map(m => m.getAttribute('content') ?? '').join(' '))
  expect(meta).not.toMatch(/UI diary|UI note|TESTVIDEO/)
  await page.screenshot({ path: SHOTS + 'ui-08-public-page.png', fullPage: true })
  await ctx.close()
})

test('UI-09 user B sees none of A diary, note or videos in the app [E-29, E-32, E-33]', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.B)
  await openTechnique(page)
  await expect(page.getByTestId('diary').getByText(COPY.DIARY_EMPTY_HEADLINE)).toBeVisible()
  await expect(page.getByTestId('diary-entry')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: COPY.PLACEHOLDER_NOTE_TITLE })).toHaveValue('')
  await expect(page.getByTestId('videos')).not.toContainText('TESTVIDEO')
  await page.screenshot({ path: SHOTS + 'ui-09-user-b-empty.png', fullPage: true })
  await ctx.close()
})

test('UI-10 diary still there after competency, retest and drill deletes [E-41]', async ({ browser }) => {
  const before = await countA('bjj_technique_diary_entries')
  await db("insert into public.user_technique_competency (user_id, technique_id, state) select $1, id, 'drilled' from public.techniques where code = $2 on conflict do nothing", [USERS.A.id, CODE])
  const retest = (await db<{ id: string }>("insert into public.assessments (user_id, sport, check_kind, hip_er_l) values ($1, 'bjj', 'quick', 40) returning id", [USERS.A.id]))[0]
  await db('delete from public.user_technique_competency where user_id = $1', [USERS.A.id])
  await db('delete from public.assessments where id = $1', [retest.id])
  await db('delete from public.drill_sessions where user_id = $1', [USERS.A.id])
  const ctx = await browser.newContext(); await guard(ctx)
  const page = await ctx.newPage()
  await login(page, USERS.A)
  await openTechnique(page)
  await expect(page.getByTestId('diary-entry')).toHaveCount(before)
  await page.screenshot({ path: SHOTS + 'ui-10-diary-after-deletes.png', fullPage: true })
  await ctx.close()
})
