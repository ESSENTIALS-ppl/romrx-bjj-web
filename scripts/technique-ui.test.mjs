// Bundles scripts/technique-ui.spec.tsx with rolldown (vite 8's bundler) and runs it in node.
import { rolldown } from 'rolldown'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
// Output inside the repo (node_modules/.tmp, git-ignored) so node resolves react from node_modules.
const root = new URL('../node_modules/.tmp/', import.meta.url).pathname
mkdirSync(root, { recursive: true })
const dir = mkdtempSync(join(root, 'techui-'))
const out = join(dir, 'spec.mjs')
const bundle = await rolldown({
  input: new URL('./technique-ui.spec.tsx', import.meta.url).pathname,
  platform: 'node',
  external: [/^node:/, 'react', 'react-dom', 'react-dom/server', 'react/jsx-runtime', '@supabase/supabase-js'],
  transform: { jsx: 'react-jsx', define: { 'import.meta.env': '{}' } },
  logLevel: 'warn',
})
await bundle.write({ file: out, format: 'esm' })
try { await import(pathToFileURL(out).href) } finally { rmSync(dir, { recursive: true, force: true }) }
