// Quinn v3 starter flowcharts, local stack, signed in as A, at 390 and 1280.
// For each of the 5 starter Systems, in chart view: every node label is fully shown (not clipped, no ellipsis clamp),
// every node is drawn, and every link is drawn (a link whose end node is missing is skipped by the chart, so fewer paths means a dangling link).
// Every node touches at least one link (no orphan node). In list view there is one row per link.
import { test, expect, type Page, type BrowserContext } from '@playwright/test'
import pg from 'pg'
import { appendFileSync } from 'node:fs'
import { E, USERS } from './env'
import { attachDiag } from './harness'
import { COPY } from '../src/components/bjjTechnique/copy'

const BLOCKED_LOG = '/workspace/process/bjj-technique-run-20261214/e2e/logs/blocked-prod-requests.log'
const SHOTS = '/workspace/process/evidence/bjj-technique-20261214/screenshots/v7-starters/'

const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}

async function guard(ctx: BrowserContext) {
  attachDiag(ctx, test.info().title.slice(0, 6))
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

type Starter = { key: string; name: string; nodes: number; edges: number; orphans: number; dangling: number }
const starters = () => db<Starter>(
  "select s.starter_key key, s.name, " +
  "(select count(*)::int from public.bjj_system_nodes n where n.system_id = s.id) nodes, " +
  "(select count(*)::int from public.bjj_system_edges e where e.system_id = s.id) edges, " +
  "(select count(*)::int from public.bjj_system_nodes n where n.system_id = s.id and not exists (select 1 from public.bjj_system_edges e where e.system_id = s.id and (e.from_node_id = n.id or e.to_node_id = n.id))) orphans, " +
  "(select count(*)::int from public.bjj_system_edges e where e.system_id = s.id and (not exists (select 1 from public.bjj_system_nodes n where n.id = e.from_node_id and n.system_id = s.id) or not exists (select 1 from public.bjj_system_nodes n where n.id = e.to_node_id and n.system_id = s.id))) dangling " +
  "from public.bjj_systems s where s.user_id is null order by s.starter_key")

for (const width of [390, 1280]) {
  test('FLOW-v3 starter flowcharts at ' + width + ': no clipped labels, no orphan nodes, no dangling links (Quinn v3: 50 nodes, 46 links)', async ({ browser }) => {
    const rows = await starters()
    expect(rows.length).toBe(5)
    expect(rows.reduce((n, r) => n + r.nodes, 0)).toBe(50)
    expect(rows.reduce((n, r) => n + r.edges, 0)).toBe(46)
    for (const r of rows) { expect(r.orphans, r.key + ' orphan nodes').toBe(0); expect(r.dangling, r.key + ' dangling links').toBe(0) }
    const mount = rows.find(r => r.key === 'starter-4')!
    expect(mount.edges, 'Mount Submission Flow links').toBe(10)

    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } }); await guard(ctx)
    const page = await ctx.newPage()
    await login(page)
    await page.goto('/dashboard/my-game')
    await page.getByRole('button', { name: 'Library', exact: true }).click()
    await expect(page.getByTestId('technique-library')).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: COPY.PLACEHOLDER_SYSTEMS_ENTRY }).click()
    const sv = page.getByTestId('systems-view')
    await expect(sv).toBeVisible()

    for (const r of rows) {
      await sv.getByRole('button', { name: r.name }).first().click()
      const chartBtn = sv.getByRole('button', { name: COPY.VIEW_AS_FLOWCHART })
      if (await chartBtn.count()) await chartBtn.click()
      const chart = sv.getByTestId('system-chart')
      await expect(chart).toBeVisible()
      await page.waitForTimeout(300)
      const m = await chart.evaluate((el) => {
        const boxes = [...el.querySelectorAll(':scope > div')] as HTMLElement[]
        const clipped: string[] = []
        for (const b of boxes) {
          const inner = (b.querySelector('button') || b.firstElementChild) as HTMLElement
          const label = (b.textContent || '').trim()
          if (b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1) clipped.push(label)
          else if (inner && (inner.scrollHeight > inner.clientHeight + 1 || inner.scrollWidth > inner.clientWidth + 1)) clipped.push(label)
          for (const s of [...b.querySelectorAll('span')] as HTMLElement[]) {
            const cs = getComputedStyle(s)
            if (s.scrollWidth > s.clientWidth + 1 && cs.overflow !== 'visible') clipped.push(label)
            if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none')) clipped.push(label)
          }
        }
        const cr = el.getBoundingClientRect()
        const outside = boxes.filter(b => { const q = b.getBoundingClientRect(); return q.left < cr.left - 1 || q.right > cr.right + 1 || q.bottom > cr.bottom + 1 }).map(b => (b.textContent || '').trim())
        // F-03 v6 P2: a line break inside a word. Read each character's line from its rect, rebuild the rendered lines,
        // and check that every rendered line is made of whole words of the label (a break after a hyphen already in the word is allowed).
        const midword: string[] = []
        for (const b of boxes) {
          const lab = ([...b.querySelectorAll('span')] as HTMLElement[]).filter(x => !x.children.length && (x.textContent || '').trim()).pop() || null
          const tn = lab && [...lab.childNodes].find(c => c.nodeType === 3) as Text | undefined
          if (!lab || !tn) { midword.push('no label text node: ' + (b.textContent || '').trim()); continue }
          const text = tn.textContent || ''
          const lines: string[] = []
          let top: number | null = null, cur = ''
          for (let k = 0; k < text.length; k++) {
            const rg = document.createRange(); rg.setStart(tn, k); rg.setEnd(tn, k + 1)
            const rc = rg.getBoundingClientRect()
            if (top === null || Math.abs(rc.top - top) < 3) { cur += text[k]; if (top === null) top = rc.top }
            else { lines.push(cur); cur = text[k]; top = rc.top }
          }
          lines.push(cur)
          const words = text.trim().split(/\s+/)
          // allowed line contents: any run of consecutive words, and any word split only after its own hyphens
          const okPieces = new Set<string>()
          for (const w of words) {
            const parts = w.split(/(?<=-)/)
            for (let i = 0; i < parts.length; i++) for (let j = i; j < parts.length; j++) okPieces.add(parts.slice(i, j + 1).join(''))
          }
          for (const raw of lines) {
            const line = raw.trim()
            if (!line) continue
            const lw = line.split(/\s+/)
            const whole = lw.every(x => okPieces.has(x)) && words.join(' ').includes(lw.join(' '))
            if (!whole) midword.push(text.trim() + ' => ' + lines.map(l => l.trim()).join(' / '))
          }
          const cs = getComputedStyle(lab)
          if (cs.overflowWrap === 'anywhere' || cs.overflowWrap === 'break-word' || cs.wordBreak === 'break-all' || (cs.hyphens !== 'none' && cs.hyphens !== 'manual')) midword.push('wrap style on ' + text.trim() + ': ' + cs.overflowWrap + ' ' + cs.wordBreak + ' ' + cs.hyphens)
        }
        return { nodes: boxes.length, paths: el.querySelectorAll('svg path').length, clipped, outside, midword, labels: boxes.map(b => (b.textContent || '').trim()) }
      })
      expect(m.nodes, r.key + ' chart nodes drawn').toBe(r.nodes)
      expect(m.paths, r.key + ' chart links drawn').toBe(r.edges)
      expect(m.clipped, r.key + ' clipped labels').toEqual([])
      expect(m.outside, r.key + ' nodes outside the chart').toEqual([])
      expect(m.midword, r.key + ' mid-word breaks in node labels').toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      if (r.key === 'starter-4') {
        expect(m.labels.some(l => /Rear Naked/.test(l)), 'WX7 not in Mount').toBe(false)
        expect(m.labels.some(l => /Back Control/.test(l)), 'Back Control not in Mount').toBe(false)
        expect(m.labels.some(l => /Shrimp to Guard/.test(l)), 'Side Control Shrimp not in Mount').toBe(false)
      }
      await chart.scrollIntoViewIfNeeded()
      await page.screenshot({ path: SHOTS + r.key + '-chart-' + width + '.png', fullPage: true })
      await sv.getByRole('button', { name: COPY.VIEW_AS_LIST }).click()
      const list = sv.getByTestId('system-list')
      await expect(list).toBeVisible()
      await expect(list.locator(':scope > li'), r.key + ' list rows').toHaveCount(r.edges)
      await page.screenshot({ path: SHOTS + r.key + '-list-' + width + '.png', fullPage: true })
      await sv.getByRole('button', { name: COPY.VIEW_AS_FLOWCHART }).click()
    }
    await ctx.close()
  })
}
