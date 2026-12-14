import { defineConfig, devices } from '@playwright/test'
import { E, SUPA_URL, ANON } from './e2e/env'

// LOCAL ONLY. env.ts refuses any non-local Supabase or DB URL before a test runs.
const OUT = process.env.E2E_OUT || '/workspace/process/bjj-technique-run-20261214/e2e/playwright'
const PORT = Number(process.env.E2E_PORT || 5179)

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
  ],
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port ' + PORT + ' --strictPort',
    url: 'http://127.0.0.1:' + PORT,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: SUPA_URL,
      VITE_SUPABASE_ANON_KEY: ANON,
      VITE_BJJ_TECHNIQUE_LIBRARY: 'on',
      VITE_BJJ_TECHNIQUE_DATA: 'supabase',
      E2E_LOCAL_ONLY: E.LOCAL_SUPABASE_URL ? '1' : '0',
    },
  },
})
