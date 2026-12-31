// Usage: node scripts/readiness-result-browser.mjs [--screenshots <directory>]
// Renders the real BJJ check-in and gauge with local data. No network or sign-in is used.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const requireRoot = createRequire(path.join(root, 'package.json'))

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, 'playwright', '@playwright/test'].filter(Boolean)
  const searchPaths = [root, ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)]
  // Shared development checkouts may keep the browser test dependency in a sibling checkout.
  const parent = path.dirname(root)
  if (fs.existsSync(parent)) {
    for (const sibling of fs.readdirSync(parent).sort()) {
      const modules = path.join(parent, sibling, 'node_modules')
      if (fs.existsSync(path.join(modules, 'playwright', 'package.json'))) searchPaths.push(modules)
    }
  }
  for (const candidate of candidates) {
    try {
      return requireRoot(requireRoot.resolve(candidate, { paths: searchPaths }))
    } catch {
      // Try the next available installation.
    }
  }
  throw new Error('Playwright is required. Install playwright or set PLAYWRIGHT_MODULE to its module path.')
}

const outputIndex = process.argv.indexOf('--screenshots')
const screenshots = outputIndex >= 0 ? path.resolve(process.argv[outputIndex + 1]) : null
if (screenshots) fs.mkdirSync(screenshots, { recursive: true })

const { chromium } = loadPlaywright()
const vite = await import(pathToFileURL(requireRoot.resolve('vite')).href)
process.chdir(root)
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'bjj-readiness-result-'))
let browser
let server

const entry = [
  "import React from 'react'",
  "import { createRoot } from 'react-dom/client'",
  "import { MemoryRouter } from 'react-router-dom'",
  "import './index.css'",
  "import { BjjReadinessCheckin } from './components/BjjReadinessCheckin'",
  "import { BjjReadinessGaugeCard } from './components/BjjReadinessGaugeCard'",
  "import { createLocalReadinessAdapter } from './lib/unifiedReadiness'",
  "const adapter = createLocalReadinessAdapter('bjj')",
  "const view = new URLSearchParams(location.search).get('view')",
  "createRoot(document.getElementById('root')).render(<MemoryRouter><main className='flex-1 max-w-5xl w-full mx-auto px-4 py-6'>{view === 'gauge' ? <BjjReadinessGaugeCard userId='bjj-browser-test' adapter={adapter} /> : <BjjReadinessCheckin userId='bjj-browser-test' adapter={adapter} />}</main></MemoryRouter>)",
].join('\n')

const mocks = new Map()

try {
  await vite.build({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    base: '/',
    logLevel: 'error',
    plugins: [{
      name: 'readiness-result-test',
      enforce: 'pre',
      load(id) {
        const file = id.split('?')[0]
        if (file === path.join(root, 'src/main.tsx')) return entry
        for (const [suffix, code] of mocks) {
          if (file === root + suffix) return code
        }
      },
    }],
    build: { outDir: temp, emptyOutDir: true, copyPublicDir: true },
  })

  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' }
  server = http.createServer((req, res) => {
    let file = path.join(temp, decodeURIComponent(new URL(req.url, 'http://localhost').pathname))
    if (!file.startsWith(temp) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(temp, 'index.html')
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  browser = await chromium.launch()
  const failures = []


  for (const width of [320, 375, 414, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'America/New_York' })
    await context.route('**/*', route => {
      const target = new URL(route.request().url())
      if (target.hostname === '127.0.0.1') return route.continue()
      if (['fonts.googleapis.com','fonts.gstatic.com'].includes(target.hostname)) return route.continue()
      return route.abort()
    })
    await context.addInitScript(() => {
      const map = {}
      for (let i = 3; i >= 1; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
        map[day] = { app: 'bjj', checkin_date: day, body_score: 4, energy_score: 4, sleep_score: 4, focus_score: 4, overall_level: 4, driver: 'none', result_id: 'l4-none', score: 100, saved_at: d.toISOString() }
      }
      localStorage.setItem('romrx_readiness_v2:bjj:bjj-browser-test', JSON.stringify(map))
    })
    const page = await context.newPage()
    page.on('pageerror', error => failures.push(width + ': ' + error.message))
    await page.goto(url)
    const card = page.locator('[data-testid="bjj-readiness-checkin"]')
    await card.waitFor()
    const groups = card.locator('[role="radiogroup"]')
    for (let i = 0; i < 4; i++) await groups.nth(i).getByRole('radio').nth(3).click()
    await page.locator('[data-testid="bjj-readiness-submit"]').click()
    const footer = page.locator('[data-testid="bjj-readiness-result-skip"]')
    await footer.waitFor()
    await page.evaluate(() => document.fonts.ready)

    const data = await footer.evaluate(element => {
      const lines = []
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        for (let i = 0; i < node.textContent.length; i++) {
          const range = document.createRange()
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          const rect = range.getBoundingClientRect()
          if (!rect.width && !rect.height) continue
          const ch = node.textContent[i]
          const middle = (rect.top + rect.bottom) / 2
          let line = lines.find(l => Math.abs(l.middle - middle) < 6)
          if (!line) {
            line = { middle, text: '', left: rect.left, right: rect.right }
            lines.push(line)
          }
          line.text += ch
          if (ch.trim()) {
            line.left = Math.min(line.left, rect.left)
            line.right = Math.max(line.right, rect.right)
          }
        }
      }
      lines.sort((a, b) => a.middle - b.middle)
      const chars = []
      const walker2 = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      while ((node = walker2.nextNode())) {
        for (let i = 0; i < node.textContent.length; i++) {
          const range = document.createRange()
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          const rect = range.getBoundingClientRect()
          if (node.textContent[i].trim() && (rect.width || rect.height)) chars.push({ ch: node.textContent[i], middle: (rect.top + rect.bottom) / 2, left: rect.left, right: rect.right })
        }
      }
      for (const line of lines) {
        const own = chars.filter(c => Math.abs(c.middle - line.middle) < 6)
        line.left = Math.min(...own.map(c => c.left))
        line.right = Math.max(...own.map(c => c.right))
        line.text = line.text.replace(/\s+/g, ' ').trim()
      }
      const parent = element.parentElement.getBoundingClientRect()
      const rect = element.getBoundingClientRect()
      return {
        lines: lines.map(({ text, left, right }) => ({ text, left: +left.toFixed(1), right: +right.toFixed(1) })),
        footerWidth: +rect.width.toFixed(1),
        availableWidth: +parent.width.toFixed(1),
        fontSize: getComputedStyle(element).fontSize,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        resultIcons: document.querySelectorAll('[data-testid="bjj-readiness-result"] [data-tip-topic]').length,
      }
    })

    for (const line of data.lines) {
      if (/^[·•]/.test(line.text) || /[·•]$/.test(line.text)) failures.push(width + ': separator at line edge: ' + JSON.stringify(line.text))
    }
    const normalized = data.lines.map(l => l.text).join(' | ')
    if (normalized.replace("Skip·", "Skip ·") !== "Skip · Your coach's plan comes first.") {
      failures.push(width + ': expected footer on one line: ' + normalized)
    }
    if (normalized.includes('·') && data.lines.length !== 1) failures.push(width + ': separated footer wraps')
    if (data.overflow) failures.push(width + ': horizontal overflow')
    if (data.lines.some(l => l.right - l.left > data.availableWidth + 0.5)) failures.push(width + ': footer exceeds available width')
    if (data.resultIcons !== 0) failures.push(width + ': result tips should not have icons')

    if (screenshots) {
      await footer.screenshot({ path: path.join(screenshots, 'bjj-result-footer-' + width + '.png') })
      await page.locator('[data-testid="bjj-readiness-result"]').screenshot({ path: path.join(screenshots, 'bjj-result-' + width + '.png') })
    }

    await page.goto(url + '/?view=gauge')
    const tips = page.locator('[data-testid="bjj-readiness-suggestions"]')
    await tips.waitFor()
    await page.evaluate(() => document.fonts.ready)
    const rendered = await tips.locator(':scope > ul > li').evaluateAll(rows => rows.map(row => {
      const icon = row.querySelector('[data-tip-topic]')
      const svg = icon?.querySelector('svg')
      return { topic: icon?.getAttribute('data-tip-topic'), icon: svg?.getAttribute('data-icon'), markup: svg?.innerHTML, text: row.textContent.trim() }
    }))
    if (rendered.length !== 3 || rendered.some(t => !t.icon)) failures.push(width + ': gauge tips are missing topic icons')
    const uniqueTopics = new Set(rendered.map(t => t.topic))
    const uniqueDrawings = new Set(rendered.map(t => t.markup))
    if (uniqueTopics.size !== uniqueDrawings.size) failures.push(width + ': different tip topics share an icon')

    if (screenshots) await tips.screenshot({ path: path.join(screenshots, 'bjj-gauge-tips-' + width + '.png') })
    console.log(JSON.stringify({ width, ...data, tips: rendered.map(({ markup, ...tip }) => tip) }))
    await context.close()
  }
  assert.deepEqual(failures, [], failures.join('\n'))
  console.log('BJJ readiness footer and tip checks passed at all 5 widths.')
} finally {
  if (browser) await browser.close()
  if (server) await new Promise(resolve => server.close(resolve))
  fs.rmSync(temp, { recursive: true, force: true })
}
