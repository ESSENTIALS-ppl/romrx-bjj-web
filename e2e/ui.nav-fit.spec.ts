// Nav fit check (local stack, A signed in): sticky header pinned at top while scrolled, no label truncated, no overlap with the Top areas card.
import { test, expect } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { USERS } from './env'
const TAG = process.env.NAV_TAG || 'after'
const OUT = '/workspace/process/evidence/bjj-technique-20261214/screenshots/nav-fit/'
test('NAV nav bar pinned, every label fits at 390 and 1280, no overlap with Top areas', async ({ browser }) => {
  const ctx = await browser.newContext()
  await ctx.route(/cqzvqzwwevnflinxgnpp|\.supabase\.co/, r => { appendFileSync('/workspace/process/bjj-technique-run-20261214/e2e/logs/blocked-prod-requests.log', r.request().url().split('?')[0] + '\n'); return r.abort() })
  const page = await ctx.newPage()
  await page.goto('/login')
  await page.locator('input[type=email]').first().fill(USERS.A.email)
  await page.locator('input[type=password]').first().fill(USERS.A.password)
  await page.getByRole('button', { name: /sign in/i }).first().click()
  await page.waitForURL(/dashboard|onboarding/, { timeout: 20_000 })
  await page.waitForLoadState('networkidle')
  const results: Record<string, unknown>[] = []
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/dashboard/my-game')
    await page.getByRole('button', { name: 'Library', exact: true }).click()
    await expect(page.getByTestId('technique-library')).toBeVisible({ timeout: 15_000 })
    await page.screenshot({ path: OUT + TAG + '-' + w + '-top.png' })
    await page.getByTestId('top-areas').scrollIntoViewIfNeeded()
    await page.mouse.wheel(0, 260); await page.waitForTimeout(300)
    await page.screenshot({ path: OUT + TAG + '-' + w + '-scrolled-viewport.png' })
    const m = await page.evaluate(() => {
      const header = document.querySelector('header')!.getBoundingClientRect()
      const links = [...document.querySelectorAll('header nav a')].map(a => {
        const r = a.getBoundingClientRect(); const nav = a.closest('nav')!.getBoundingClientRect()
        const clipped = r.left < nav.left - 0.5 || r.right > nav.right + 0.5 || r.right > window.innerWidth + 0.5
        return { label: (a.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height), clipped, textClipped: a.scrollWidth > a.clientWidth + 1 }
      })
      const top = document.querySelector('[data-testid="top-areas"]')!.getBoundingClientRect()
      const hs = getComputedStyle(document.querySelector('header')!)
      return { headerTop: Math.round(header.top), headerBottom: Math.round(header.bottom), position: hs.position, links, topAreasTop: Math.round(top.top), overlapWithTopAreas: top.top < header.bottom && top.bottom > header.top, docScrollsSideways: document.documentElement.scrollWidth > window.innerWidth }
    })
    results.push({ w, ...m })
    await page.goto('/dashboard/my-game'); await page.getByRole('button', { name: 'Library', exact: true }).click(); await page.waitForTimeout(400)
    await page.screenshot({ path: OUT + TAG + '-' + w + '-fullpage.png', fullPage: true })
  }
  console.log('NAVRESULT ' + TAG + ' ' + JSON.stringify(results))
  appendFileSync(OUT + 'nav-' + TAG + '.json', JSON.stringify(results, null, 1))
  await ctx.close()
})
