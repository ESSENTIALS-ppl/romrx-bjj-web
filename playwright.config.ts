import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'
import { E, SUPA_URL, ANON } from './e2e/env'

// LOCAL ONLY. env.ts refuses any non-local Supabase or DB URL before a test runs.
const OUT = process.env.E2E_OUT || '/workspace/process/bjj-technique-run-20261214/e2e/playwright'
const PORT = Number(process.env.E2E_PORT || 5179)
const OFF_PORT = Number(process.env.E2E_FLAGOFF_PORT || 5180)
const BASE_PORT = Number(process.env.E2E_BASELINE_PORT || 5182)
// E-44: the flag-OFF project runs against a local flag-off BUILD (vite build + vite preview) unless E2E_FLAGOFF_URL points at a flag-off draft deploy.
const FLAGOFF_URL = process.env.E2E_FLAGOFF_URL || ''
// E-44 "looks unchanged": optional baseline = the code before the +BJJ library (fcf0ef5), served by vite dev. Skipped when the folder is absent.
const BASELINE_DIR = process.env.E2E_BASELINE_DIR || (existsSync('/workspace/bjj-baseline-fcf0ef5/package.json') ? '/workspace/bjj-baseline-fcf0ef5' : '')
const OFF_DIST = process.env.E2E_FLAGOFF_DIST || '/workspace/bjj-e2e-local/flagoff-dist'
const localEnv = { VITE_SUPABASE_URL: SUPA_URL, VITE_SUPABASE_ANON_KEY: ANON }

export default defineConfig({
  testDir: './e2e',
  outputDir: OUT + '/test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['json', { outputFile: OUT + '/results.json' }], ['html', { outputFolder: OUT + '/html-report', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:' + PORT,
    trace: 'on',
    screenshot: 'on',
    viewport: { width: 390, height: 844 },
  },
  projects: [
    { name: 'api', testMatch: /api\..*spec\.ts/ },
    { name: 'ui', testMatch: /ui\..*spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
    { name: 'flagoff', testMatch: /flagoff\..*spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, baseURL: FLAGOFF_URL || 'http://127.0.0.1:' + OFF_PORT } },
  ],
  webServer: [
    {
      command: 'npx vite --host 127.0.0.1 --port ' + PORT + ' --strictPort',
      url: 'http://127.0.0.1:' + PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...localEnv, VITE_BJJ_TECHNIQUE_LIBRARY: 'on', VITE_BJJ_TECHNIQUE_DATA: 'supabase', E2E_LOCAL_ONLY: E.LOCAL_SUPABASE_URL ? '1' : '0' },
    },
    ...(FLAGOFF_URL ? [] : [{
      command: 'npx vite build --outDir ' + OFF_DIST + ' --emptyOutDir && npx vite preview --outDir ' + OFF_DIST + ' --host 127.0.0.1 --port ' + OFF_PORT + ' --strictPort',
      url: 'http://127.0.0.1:' + OFF_PORT,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { ...localEnv, VITE_BJJ_TECHNIQUE_LIBRARY: 'off' },
    }]),
    ...(BASELINE_DIR && !FLAGOFF_URL ? [{
      command: 'npx vite --host 127.0.0.1 --port ' + BASE_PORT + ' --strictPort',
      cwd: BASELINE_DIR,
      url: 'http://127.0.0.1:' + BASE_PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: localEnv,
    }] : []),
  ],
})
