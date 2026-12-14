// UI E2E, gap closers (E-49, E-23, E-52, E-28b). LOCAL stack, flag ON, VITE_BJJ_TECHNIQUE_DATA=supabase. Prod hosts are aborted.
import { test, expect, type Page } from '@playwright/test'
import { USERS } from './env'
import { COPY } from '../src/components/bjjTechnique/copy'
import { guard, login, db, SHOTS } from './harness'

const CODE = 'WS8'
const SEARCH = 'Underhook Sweep'
const SEARCH2 = 'Armbar from Closed Guard'
const A_TAGS = ['Zq1 private alpha', 'Zq1 private beta']
const B_TAG = 'Zq2 private bravo'
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

async function openLibrary(page: Page) {
  await page.goto('/dashboard/my-game')
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await expect(page.getByTestId('technique-library')).toBeVisible({ timeout: 15_000 })
}
async function openTechnique(page: Page, search = SEARCH) {
  await openLibrary(page)
  await page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER }).fill(search)
  const card = page.getByTestId('technique-card').filter({ hasText: search }).first()
  await card.getByRole('button', { name: COPY.VIEW_TECHNIQUE }).click()
  await expect(page.getByTestId('technique-detail')).toBeVisible()
}
async function openSystems(page: Page) {
  await openLibrary(page)
  await page.getByRole('button', { name: COPY.PLACEHOLDER_SYSTEMS_ENTRY }).click()
  const sv = page.getByTestId('systems-view')
  await expect(sv).toBeVisible()
  return sv
}
const myCount = async (u: string) => (await db<{ n: number }>('select count(*)::int n from public.bjj_systems where user_id = $1', [u]))[0].n
const clean = async () => { for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_tags', 'bjj_systems']) await db('delete from public.' + t + ' where user_id = any($1)', [[USERS.A.id, USERS.B.id]]) }

test.describe.configure({ mode: 'serial' })
test.beforeAll(clean)
test.afterAll(clean)

test('UI-13 (E-49) B browses library, technique pages, Systems, share and the public page: none of A\'s private tags appear, in the UI or in any response B receives', async ({ browser }) => {
  // fixtures: A has two private tags on two techniques; B has one private tag of its own (positive control: B does see its own)
  for (const label of A_TAGS) {
    const slug = label.toLowerCase().replace(/\W+/g, '-')
    await db("insert into public.bjj_tags (user_id, slug, label, kind) values ($1, $2, $3, 'custom')", [USERS.A.id, slug, label])
    for (const code of [CODE, 'WX4']) await db("insert into public.bjj_technique_tags (user_id, technique_code, tag_id) select $1, $2, id from public.bjj_tags where user_id = $1 and slug = $3", [USERS.A.id, code, slug])
  }
  await db("insert into public.bjj_tags (user_id, slug, label, kind) values ($1, 'zq2-private-bravo', $2, 'custom')", [USERS.B.id, B_TAG])
  await db("insert into public.bjj_technique_tags (user_id, technique_code, tag_id) select $1, $2, id from public.bjj_tags where user_id = $1 and slug = 'zq2-private-bravo'", [USERS.B.id, CODE])
  const aTagIds = (await db<{ id: string }>('select id::text id from public.bjj_tags where user_id = $1', [USERS.A.id])).map(r => r.id)
  expect(aTagIds.length).toBe(2)
  const leak = /zq1|private alpha|private beta/i

  const ctx = await browser.newContext(); await guard(ctx, 'UI-13')
  const bodies: string[] = []
  const pending: Promise<void>[] = []
  ctx.on('response', r => { if (/\/rest\/v1\//.test(r.url())) pending.push(r.text().then(t => { bodies.push(t) }, () => {})) })
  const page = await ctx.newPage()
  await login(page, USERS.B)
  const seen: string[] = []
  const check = async (what: string) => { const t = norm(await page.locator('body').innerText()); seen.push(what); expect(t, what).not.toMatch(leak) }

  // library: tag chips, group "My tags", search by A's label
  await openLibrary(page)
  await check('library')
  await expect(page.getByRole('button', { name: B_TAG })).toBeVisible() // B sees its own tag in the filter chips
  await page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER }).fill('Zq1')
  await expect(page.getByTestId('technique-card')).toHaveCount(0)
  await check('library search for A\'s tag text (no results)')
  await page.getByRole('searchbox', { name: COPY.SEARCH_PLACEHOLDER }).fill('')
  await page.screenshot({ path: SHOTS + 'ui-13a-B-library.png', fullPage: true })

  // technique pages A tagged: WS8 and WX4. B sees only its own tag on WS8.
  await openTechnique(page, SEARCH)
  await check('technique WS8 detail')
  await expect(page.getByTestId('my-tags')).toContainText(B_TAG)
  await page.screenshot({ path: SHOTS + 'ui-13b-B-technique-WS8.png', fullPage: true })
  // share sheet with everything on: text never has A's tags
  await page.getByRole('button', { name: COPY.SHARE, exact: true }).first().click()
  const sheet = page.getByTestId('share-sheet')
  await check('share sheet')
  await sheet.getByRole('button', { name: COPY.SHARE, exact: true }).click()
  const shared = await page.evaluate(() => JSON.stringify((window as unknown as { __shared: unknown[] }).__shared))
  expect(shared).toContain('Tags:')
  expect(shared).not.toMatch(leak)
  expect(shared).not.toContain(B_TAG) // B's own private tag never goes in a share either
  await sheet.getByRole('button', { name: COPY.SHARE_DONE }).click()
  await openTechnique(page, SEARCH2)
  await check('technique WX4 detail')
  // Systems
  const sv = await openSystems(page)
  await check('systems view')
  await expect(sv).toBeVisible()
  // public page: signed in as B, and signed out
  await page.goto('/technique/' + CODE); await page.waitForLoadState('networkidle')
  await expect(page.getByTestId('public-technique')).toBeVisible()
  await check('public page as B')
  const out = await browser.newContext(); await guard(out, 'UI-13-out')
  const po = await out.newPage(); await po.goto('/technique/' + CODE); await po.waitForLoadState('networkidle')
  expect(norm(await po.locator('body').innerText())).not.toMatch(leak)
  await po.close(); await out.close()
  await Promise.all(pending)
  // no response B received (library, tags, links, systems, techniques) ever carried A's tag text or ids
  const all = bodies.join('\n')
  expect(bodies.length, 'responses inspected').toBeGreaterThan(5)
  expect(all).not.toMatch(leak)
  for (const id of aTagIds) expect(all).not.toContain(id)
  console.log('UI-13 views checked: ' + seen.join(' | ') + ' ; REST responses inspected: ' + bodies.length)
  await ctx.close()
})

test('UI-14 (E-23) Systems: Save is refused with 0 or 1 techniques and nothing is stored; 2 saves', async ({ browser }) => {
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
  const ctx = await browser.newContext(); await guard(ctx, 'UI-14')
  const page = await ctx.newPage()
  await login(page, USERS.A)
  const sv = await openSystems(page)
  await sv.getByRole('button', { name: COPY.PLACEHOLDER_NEW_SYSTEM }).click()
  const b = page.getByTestId('system-builder')
  const save = b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM })
  await expect(save).toBeDisabled() // no name yet
  await b.getByRole('textbox', { name: COPY.PLACEHOLDER_SYSTEM_NAME }).fill('Min two rule')
  await expect(save).toBeEnabled()
  await save.click() // 0 techniques
  await expect(b.getByRole('alert')).toHaveText(COPY.PLACEHOLDER_NEED_TWO)
  expect(await myCount(USERS.A.id)).toBe(0)
  await page.screenshot({ path: SHOTS + 'ui-14a-zero-techniques-refused.png', fullPage: true })
  const pick = b.getByRole('combobox', { name: COPY.PLACEHOLDER_PICK_TECHNIQUE })
  await pick.selectOption({ value: 'WS8' }); await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click()
  await save.click() // 1 technique
  await expect(b.getByRole('alert')).toHaveText(COPY.PLACEHOLDER_NEED_TWO)
  expect(await myCount(USERS.A.id)).toBe(0)
  expect((await db<{ n: number }>('select count(*)::int n from public.bjj_system_nodes where user_id = $1', [USERS.A.id]))[0].n).toBe(0)
  await page.screenshot({ path: SHOTS + 'ui-14b-one-technique-refused.png', fullPage: true })
  await pick.selectOption({ value: 'WX4' }); await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click()
  await expect(b.getByRole('alert')).toHaveCount(0) // adding a step clears the message
  await save.click() // 2 techniques
  await expect(sv.getByTestId('mine-badge')).toBeVisible()
  const own = await db<{ n: number; nodes: number; edges: number }>("select (select count(*)::int from public.bjj_systems where user_id = $1) n, (select count(*)::int from public.bjj_system_nodes where user_id = $1) nodes, (select count(*)::int from public.bjj_system_edges where user_id = $1) edges", [USERS.A.id])
  expect(own[0]).toEqual({ n: 1, nodes: 2, edges: 1 })
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
  await ctx.close()
})

test('UI-15 (E-52) edit my own System through the UI: create, rename, add a step, reorder by remove and re-add, save, reload, it persists; starters stay read-only', async ({ browser }) => {
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
  const starterBefore = await db<{ h: string }>("select md5(string_agg(s.id::text || s.name || coalesce(s.description,''), ',' order by s.id)) || '/' || (select md5(string_agg(n.id::text || n.label || n.sort, ',' order by n.id)) from public.bjj_system_nodes n where n.user_id is null) || '/' || (select md5(string_agg(e.id::text || e.from_node_id || e.to_node_id, ',' order by e.id)) from public.bjj_system_edges e where e.user_id is null) h from public.bjj_systems s where s.user_id is null")
  const ctx = await browser.newContext(); await guard(ctx, 'UI-15')
  const page = await ctx.newPage()
  await login(page, USERS.A)
  let sv = await openSystems(page)
  const add = async (b: ReturnType<Page['getByTestId']>, code: string) => { await b.getByRole('combobox', { name: COPY.PLACEHOLDER_PICK_TECHNIQUE }).selectOption({ value: code }); await b.getByRole('button', { name: COPY.PLACEHOLDER_ADD_STEP }).click() }
  const chain = async () => (await db<{ technique_code: string }>("select n.technique_code from public.bjj_system_nodes n join public.bjj_systems s on s.id = n.system_id where s.user_id = $1 order by n.sort", [USERS.A.id])).map(r => r.technique_code)
  // create
  await sv.getByRole('button', { name: COPY.PLACEHOLDER_NEW_SYSTEM }).click()
  let b = page.getByTestId('system-builder')
  await b.getByRole('textbox', { name: COPY.PLACEHOLDER_SYSTEM_NAME }).fill('Edit flow one')
  await add(b, 'WS8'); await add(b, 'WX4')
  await b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM }).click()
  await expect(sv.getByTestId('mine-badge')).toBeVisible()
  expect(await chain()).toEqual(['WS8', 'WX4'])
  // reload: the System is still there before any edit
  await page.reload(); sv = await openSystems(page)
  await sv.getByRole('button', { name: 'Edit flow one', exact: true }).click()
  await expect(sv.getByTestId('mine-badge')).toBeVisible()
  // edit: opens prefilled
  await sv.getByTestId('edit-system').click()
  b = page.getByTestId('system-builder')
  await expect(b.getByRole('textbox', { name: COPY.PLACEHOLDER_SYSTEM_NAME })).toHaveValue('Edit flow one')
  await expect(b.getByRole('listitem')).toHaveCount(2)
  await page.screenshot({ path: SHOTS + 'ui-15a-edit-prefilled.png', fullPage: true })
  // under two steps: remove step 1 so one remains, Save is refused and nothing changes
  await b.getByRole('button', { name: COPY.PLACEHOLDER_REMOVE_STEP }).first().click()
  await expect(b.getByRole('listitem')).toHaveCount(1)
  await b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM }).click()
  await expect(b.getByRole('alert')).toHaveText(COPY.PLACEHOLDER_NEED_TWO)
  expect(await chain()).toEqual(['WS8', 'WX4'])
  expect((await db<{ name: string }>('select name from public.bjj_systems where user_id = $1', [USERS.A.id]))[0].name).toBe('Edit flow one')
  // rename, add a new step, and reorder: WS8 (was first) goes to the end => WX4, WX3, WS8
  await b.getByRole('textbox', { name: COPY.PLACEHOLDER_SYSTEM_NAME }).fill('Edit flow two')
  await add(b, 'WX3')
  await add(b, 'WS8')
  await expect(b.getByRole('listitem')).toHaveCount(3)
  await page.screenshot({ path: SHOTS + 'ui-15b-edit-before-save.png', fullPage: true })
  const want = (await b.getByRole('listitem').allInnerTexts()).map(norm)
  await b.getByRole('button', { name: COPY.PLACEHOLDER_SAVE_SYSTEM }).click()
  await expect(sv.getByTestId('mine-badge')).toBeVisible()
  // stored
  await expect.poll(chain, { timeout: 10_000 }).toEqual(['WX4', 'WX3', 'WS8'])
  const codes = await chain()
  await expect(page.getByTestId('system-builder')).toHaveCount(0)
  expect((await db<{ name: string }>('select name from public.bjj_systems where user_id = $1', [USERS.A.id]))[0].name).toBe('Edit flow two')
  const edges = (await db<{ n: number }>("select count(*)::int n from public.bjj_system_edges e join public.bjj_systems s on s.id = e.system_id where s.user_id = $1", [USERS.A.id]))[0].n
  expect(edges).toBe(codes.length - 1)
  // the edges chain the nodes in order
  const chained = await db<{ ok: boolean }>("select bool_and(f.sort + 1 = t.sort) ok from public.bjj_system_edges e join public.bjj_system_nodes f on f.id = e.from_node_id join public.bjj_system_nodes t on t.id = e.to_node_id join public.bjj_systems s on s.id = e.system_id where s.user_id = $1", [USERS.A.id])
  expect(chained[0].ok).toBe(true)
  // reload: persisted, same order
  await page.reload(); sv = await openSystems(page)
  await expect(sv.getByRole('button', { name: 'Edit flow one', exact: true })).toHaveCount(0)
  await sv.getByRole('button', { name: 'Edit flow two', exact: true }).click()
  await sv.getByRole('button', { name: COPY.VIEW_AS_LIST }).click()
  await expect(sv.getByTestId('system-list')).toBeVisible()
  await page.screenshot({ path: SHOTS + 'ui-15c-after-reload.png', fullPage: true })
  await sv.getByTestId('edit-system').click()
  const after = (await page.getByTestId('system-builder').getByRole('listitem').allInnerTexts()).map(norm)
  expect(after, 'builder after reload shows the saved chain in the saved order').toEqual(want)
  await page.getByTestId('system-builder').getByRole('button', { name: COPY.CANCEL }).click()
  // starters: read-only in the UI (no edit, no delete), and unchanged in the DB after all of the above
  const names = (await db<{ name: string }>('select name from public.bjj_systems where user_id is null order by name')).map(r => r.name)
  expect(names.length).toBe(5)
  for (const n of names) {
    await sv.getByRole('button', { name: n, exact: true }).click()
    await expect(sv.getByTestId('starter-badge')).toBeVisible()
    await expect(sv.getByTestId('edit-system')).toHaveCount(0)
    await expect(sv.getByTestId('delete-system')).toHaveCount(0)
  }
  const starterAfter = await db<{ h: string }>("select md5(string_agg(s.id::text || s.name || coalesce(s.description,''), ',' order by s.id)) || '/' || (select md5(string_agg(n.id::text || n.label || n.sort, ',' order by n.id)) from public.bjj_system_nodes n where n.user_id is null) || '/' || (select md5(string_agg(e.id::text || e.from_node_id || e.to_node_id, ',' order by e.id)) from public.bjj_system_edges e where e.user_id is null) h from public.bjj_systems s where s.user_id is null")
  expect(starterAfter[0].h).toBe(starterBefore[0].h)
  await page.screenshot({ path: SHOTS + 'ui-15d-starter-read-only.png', fullPage: true })
  await db('delete from public.bjj_systems where user_id = $1', [USERS.A.id])
  await ctx.close()
})

test('UI-16 (E-28b) public page CTA goes to romrx.io/bjj (stubbed, no live call), on a technique page and on the unavailable page', async ({ browser }) => {
  const ctx = await browser.newContext(); await guard(ctx, 'UI-16')
  const stubbed: string[] = []
  await ctx.route(/^https?:\/\/(www\.)?romrx\.io\//, r => { stubbed.push(r.request().method() + ' ' + r.request().url()); return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub romrx.io/bjj</title><p>stub</p>' }) })
  const page = await ctx.newPage()
  for (const [path, id] of [['/technique/' + CODE, 'public-technique'], ['/technique/NOPE1', 'public-unavailable']] as const) {
    await page.goto(path); await page.waitForLoadState('networkidle')
    await expect(page.getByTestId(id)).toBeVisible()
    const cta = page.getByTestId('public-cta')
    await expect(cta).toHaveText(COPY.SHARED_CTA_BUTTON)
    await expect(cta).toHaveAttribute('href', 'https://romrx.io/bjj')
    await page.screenshot({ path: SHOTS + 'ui-16-' + id + '.png', fullPage: true })
    await cta.click()
    await page.waitForURL('https://romrx.io/bjj')
    expect(page.url()).toBe('https://romrx.io/bjj')
    await expect(page).toHaveTitle('stub romrx.io/bjj')
  }
  expect(stubbed.length, 'every romrx.io request was served by the stub').toBe(2)
  expect(stubbed.every(s => s === 'GET https://romrx.io/bjj')).toBe(true)
  await ctx.close()
})
