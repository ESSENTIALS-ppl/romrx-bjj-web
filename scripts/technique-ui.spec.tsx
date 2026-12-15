// +BJJ Technique Library UI tests. Bundled and run by scripts/technique-ui.test.mjs (esbuild, node).
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMockRepo, filterByTagsAnd, freshShareOptions, buildSharePayload, composeShareText, shareTechnique, copyLink, computeTopAreas,
  parseYouTubeUrl, youTubeEmbedUrl, type KV, type TechniqueSummary, type DrillLite } from '../src/lib/bjjTechnique'
import { validateVideoInput, isEdited, isNewEscape } from '../src/components/bjjTechnique/helpers'
import { COPY } from '../src/components/bjjTechnique/copy'
import { layoutSystem } from '../src/components/bjjTechnique/systemsLayout'
import { SystemsView } from '../src/components/bjjTechnique/SystemsView'
import { TopAreasCard } from '../src/components/bjjTechnique/TopAreasCard'
import { DiarySection } from '../src/components/bjjTechnique/DiarySection'

let passed = 0
const test = async (name: string, fn: () => unknown) => { try { await fn(); passed++ } catch (e) { console.error('FAIL ' + name); throw e } }
const memKV = (): KV => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) } } }
const NOW = new Date('2026-12-14T17:00:00Z')
const fresh = () => createMockRepo({ kv: memKV(), now: () => NOW, seed: false })

// 1. YouTube validator + inline errors
await test('youtube accepts youtube.com and youtu.be only', () => {
  for (const ok of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30', 'https://youtube.com/shorts/dQw4w9WgXcQ', 'youtu.be/dQw4w9WgXcQ'])
    assert.equal(validateVideoInput(ok, []), null, ok)
  for (const bad of ['https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://evilyoutube.com/watch?v=dQw4w9WgXcQ', 'https://vimeo.com/12345', 'https://user@youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ'])
    assert.equal(validateVideoInput(bad, []), COPY.YT_ERR_NOT_YOUTUBE, bad)
  for (const bad of ['', 'not a link', 'https://www.youtube.com/watch', 'https://youtu.be/short', 'javascript:alert(1)'])
    assert.ok([COPY.YT_ERR_INVALID, COPY.YT_ERR_NOT_YOUTUBE].includes(validateVideoInput(bad, ['x'].map(() => ({ videoId: 'zzzzzzzzzzz' })))!), bad)
  assert.equal(validateVideoInput('https://youtu.be/dQw4w9WgXcQ', [{ videoId: 'dQw4w9WgXcQ' }]), COPY.YT_ERR_DUPLICATE)
  const p = parseYouTubeUrl('https://youtu.be/dQw4w9WgXcQ'); assert.ok(p.ok)
  assert.ok(youTubeEmbedUrl('dQw4w9WgXcQ').startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'))
})

// 2. Share: three toggles OFF by default, reset on every open, Web Share then copy fallback
await test('share toggles default OFF and reset each open', () => {
  const a = freshShareOptions(); assert.deepEqual(a, { includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] })
  a.includeDiary = true; a.includeNotes = true
  assert.deepEqual(freshShareOptions(), { includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] }, 'a new open never remembers the last share')
})
await test('share excludes notes, diary and videos unless toggled', async () => {
  const repo = fresh()
  const t = (await repo.listTechniques()).find(x => x.code === 'WS8')!
  await repo.saveNote('WS8', 'PRIVATE NOTE TEXT'); await repo.addDiaryEntry('WS8', { entryDate: '2026-12-10', body: 'PRIVATE DIARY TEXT' })
  const args = { technique: t, tags: await repo.listTags(), systems: await repo.listSystems(), note: await repo.getNote('WS8'), diary: await repo.listDiary('WS8'),
    videos: [{ id: 'v', techniqueCode: 'WS8', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ', kind: 'watch' as const, title: null, createdAt: '' }] }
  const off = composeShareText(buildSharePayload({ ...args, options: freshShareOptions() }), 'https://x/technique/WS8')
  assert.ok(!off.includes('PRIVATE NOTE TEXT') && !off.includes('PRIVATE DIARY TEXT') && !off.includes('dQw4w9WgXcQ'))
  // Picker: diary toggle on with nothing picked shares no diary text
  const diaryNone = composeShareText(buildSharePayload({ ...args, options: { ...freshShareOptions(), includeDiary: true } }), 'u')
  assert.ok(!diaryNone.includes('PRIVATE DIARY TEXT'), 'diary on, none picked: no diary text')
  const diaryOn = composeShareText(buildSharePayload({ ...args, options: { ...freshShareOptions(), includeDiary: true, pickedDiaryEntryIds: args.diary.map(d => d.id) } }), 'u')
  assert.ok(diaryOn.includes('PRIVATE DIARY TEXT') && !diaryOn.includes('PRIVATE NOTE TEXT') && !diaryOn.includes('dQw4w9WgXcQ'))
})
await test('share uses Web Share, falls back to copy', async () => {
  let copied = ''
  const clip = { writeText: async (s: string) => { copied = s } }
  assert.equal(await shareTechnique('t', 'text', 'u', { share: async () => {}, clipboard: clip } as unknown as Navigator), 'shared')
  assert.equal(await shareTechnique('t', 'text', 'u', { share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e }, clipboard: clip } as unknown as Navigator), 'cancelled')
  assert.equal(await shareTechnique('t', 'text1', 'u', { clipboard: clip } as unknown as Navigator), 'copied'); assert.equal(copied, 'text1')
  assert.equal(await shareTechnique('t', 'text2', 'u', { share: async () => { throw new Error('boom') }, clipboard: clip } as unknown as Navigator), 'copied'); assert.equal(copied, 'text2')
  assert.equal(await copyLink('x', {} as Navigator), 'failed')
})

// 3. AND tag filter
await test('tag filter is AND', async () => {
  const repo = fresh(); const techs = await repo.listTechniques()
  const pos = 'sys:position:half-guard', typ = 'sys:type:sweep'
  const both = filterByTagsAnd(techs, [pos, typ])
  assert.ok(both.length > 0 && both.every(t => t.tagIds.includes(pos) && t.tagIds.includes(typ)))
  assert.ok(filterByTagsAnd(techs, [pos]).length > both.length)
  assert.equal(filterByTagsAnd(techs, [pos, 'sys:position:mount']).length, 0, 'two positions: nothing has both')
})

// 4. Diary: newest first, edit keeps date and marks edited, delete one at a time
await test('diary order, edit, delete', async () => {
  let clock = new Date('2026-12-14T17:00:00Z')
  const repo = createMockRepo({ kv: memKV(), now: () => clock, seed: false })
  const a = await repo.addDiaryEntry('WS8', { entryDate: '2026-12-01', body: 'A' })
  clock = new Date('2026-12-14T17:01:00Z'); const b = await repo.addDiaryEntry('WS8', { entryDate: '2026-12-10', body: 'B' })
  clock = new Date('2026-12-14T17:02:00Z'); const c = await repo.addDiaryEntry('WS8', { entryDate: '2026-12-10', body: 'C' })
  assert.deepEqual((await repo.listDiary('WS8')).map(e => e.body), ['C', 'B', 'A'])
  assert.equal(isEdited(a), false)
  clock = new Date('2026-12-14T18:00:00Z'); const a2 = await repo.updateDiaryEntry(a.id, 'A edited')
  assert.equal(a2.entryDate, '2026-12-01', 'edit keeps the original date'); assert.equal(a2.body, 'A edited'); assert.equal(isEdited(a2), true)
  assert.deepEqual((await repo.listDiary('WS8')).map(e => e.body), ['C', 'B', 'A edited'], 'order unchanged by edit')
  await repo.deleteDiaryEntry(b.id)
  assert.deepEqual((await repo.listDiary('WS8')).map(e => e.id), [c.id, a.id])
  const html = renderToStaticMarkup(<DiarySection repo={repo} code="WS8" entries={await repo.listDiary('WS8')} reload={() => {}} />)
  assert.equal((html.match(/data-testid="edited"/g) ?? []).length, 1, 'edited marker only on the edited entry')
  assert.ok(html.includes('Dec 1, 2026') && html.includes(COPY.PLACEHOLDER_EDITED))
})

// 5. Top areas threshold edges (3 drills, 2 distinct days, 2 distinct techniques, last 30 days)
const tech = async () => (await fresh().listTechniques())
const nm = (techs: TechniqueSummary[], code: string) => techs.find(t => t.code === code)!.name
const d = (techs: TechniqueSummary[], code: string, daysAgo: number): DrillLite => ({ techniqueName: nm(techs, code), category: '', drilledAt: new Date(NOW.getTime() - daysAgo * 86400000).toISOString() })
await test('top areas threshold edges', async () => {
  const techs = await tech()
  const run = (drills: DrillLite[]) => computeTopAreas({ drills, competency: [{ techniqueCode: 'WS8', state: 'learning' }], techniques: techs, now: NOW }).status
  assert.equal(run([]), 'empty')
  assert.notEqual(run([d(techs, 'WS8', 1), d(techs, 'BS13', 2)]), 'ready', '2 drills')
  assert.notEqual(run([d(techs, 'WS8', 1), d(techs, 'BS13', 1), d(techs, 'WS8', 1)]), 'ready', '3 drills on one day')
  assert.notEqual(run([d(techs, 'WS8', 1), d(techs, 'WS8', 2), d(techs, 'WS8', 3)]), 'ready', '3 drills on one technique')
  assert.notEqual(run([d(techs, 'WS8', 40), d(techs, 'BS13', 41), d(techs, 'WS8', 45)]), 'ready', 'older than 30 days')
  const ok = computeTopAreas({ drills: [d(techs, 'WS8', 1), d(techs, 'BS13', 2), d(techs, 'WS8', 3)], competency: [{ techniqueCode: 'WS8', state: 'learning' }], techniques: techs, now: NOW })
  assert.equal(ok.status, 'ready', 'qualifying: 3 drills, 2 days, 2 techniques')
  const locked = renderToStaticMarkup(<TopAreasCard result={{ status: 'not_enough', drillCount: 2 }} onLogDrill={() => {}} />)
  assert.ok(locked.includes(COPY.Q_TOP_NOT_ENOUGH) && !locked.includes(COPY.Q_TOP_NEW_USER) && locked.includes(COPY.LOG_A_DRILL) && !locked.includes('<ul'), 'below minimum: Not enough data message')
  const fresh = renderToStaticMarkup(<TopAreasCard result={{ status: 'empty' }} onLogDrill={() => {}} />)
  assert.ok(fresh.includes(COPY.Q_TOP_NEW_USER) && !fresh.includes(COPY.Q_TOP_NOT_ENOUGH), 'no logs: New user message')
  const noArea = renderToStaticMarkup(<TopAreasCard result={{ status: 'no_area', drillCount: 4 }} onLogDrill={() => {}} />)
  assert.ok(noArea.includes(COPY.Q_TOP_NOT_ENOUGH) && noArea.includes('top-areas-no_area'), 'no area: its own status')
  if (ok.status === 'ready') {
    const html = renderToStaticMarkup(<TopAreasCard result={ok} />)
    assert.ok(html.includes(ok.areas[0].label + '. ' + ok.areas[0].line))
    assert.ok(!/\d+\s*(\/|out of)\s*10/.test(html) && !/%/.test(html), 'no score or percent')
  }
})

// 6. Starter Systems read-only, 7. user System CRUD
await test('starter systems are read-only', async () => {
  const repo = fresh(); const systems = await repo.listSystems()
  const starter = systems.find(s => s.isStarter)!
  assert.ok(starter && systems.filter(s => s.isStarter).length === 6)
  await repo.deleteSystem(starter.id)
  assert.ok((await repo.listSystems()).some(s => s.id === starter.id), 'starter survives delete')
  const html = renderToStaticMarkup(<SystemsView repo={repo} systems={systems} techniques={await repo.listTechniques()} onOpen={() => {}} onBack={() => {}} reload={() => {}} selectedId={starter.id} mode="chart" onSelect={() => {}} onMode={() => {}} />)
  assert.ok(!html.includes('data-testid="delete-system"') && html.includes('data-testid="starter-badge"'))
})
await test('user system create, list, delete', async () => {
  const repo = fresh()
  await assert.rejects(repo.createSystem({ name: 'One', nodes: [{ techniqueCode: 'WS8', label: 'x' }] }))
  const s = await repo.createSystem({ name: 'Mine', nodes: [{ techniqueCode: 'WG7', label: 'a' }, { techniqueCode: 'WS8', label: 'b' }, { techniqueCode: 'BS13', label: 'c' }] })
  assert.equal(s.isStarter, false); assert.equal(s.edges.length, 2)
  const all = await repo.listSystems(); assert.ok(all.some(x => x.id === s.id))
  const html = renderToStaticMarkup(<SystemsView repo={repo} systems={all} techniques={await repo.listTechniques()} onOpen={() => {}} onBack={() => {}} reload={() => {}} selectedId={s.id} mode="chart" onSelect={() => {}} onMode={() => {}} />)
  assert.ok(html.includes('data-testid="delete-system"') && html.includes('data-testid="mine-badge"'))
  await repo.deleteSystem(s.id); assert.ok(!(await repo.listSystems()).some(x => x.id === s.id))
})

// 8. Flowchart layout includes the guard-passed branch
await test('flowchart places every node incl. guard-passed escape', async () => {
  const systems = await fresh().listSystems()
  for (const s of systems.filter(x => x.isStarter)) {
    const { nodes } = layoutSystem(s.nodes.map(n => n.id), s.edges.map(e => ({ from: e.fromNodeId, to: e.toNodeId })))
    assert.equal(nodes.length, s.nodes.length, s.name)
    if (s.id === 'starter-4' || s.id === 'starter-5') assert.ok(!s.nodes.some(n => n.techniqueCode && isNewEscape(n.techniqueCode)), s.name + ' is top only (Quinn v5), no NEW escape branch')
    else assert.ok(s.nodes.some(n => n.techniqueCode && isNewEscape(n.techniqueCode)), s.name + ' has a NEW escape branch')
  }
})

// 9. Copy rules
await test('copy has no em or en dash, no coach', () => {
  for (const [k, v] of Object.entries(COPY)) { assert.ok(!/[\u2013\u2014]/.test(v), k); assert.ok(!/coach/i.test(v), k) }
})

await test('no [PLACEHOLDER] string remains in copy.ts and clear-note / delete-tag confirms use Kai v3', async () => {
  const bad = Object.entries(COPY).filter(([, v]) => typeof v === 'string' && v.includes('[PLACEHOLDER]'))
  assert.deepEqual(bad, [])
  assert.equal(COPY.PLACEHOLDER_NOTE_CLEAR_CONFIRM, "Clear your notes on this technique? Your diary entries stay. This can't be undone.")
  assert.equal(COPY.PLACEHOLDER_DELETE_TAG_CONFIRM, "Delete this tag? It comes off every technique it's on. Your techniques stay.")
  assert.equal(COPY.PLACEHOLDER_MY_TAGS_PRIVATE, 'Only you see your tags. They never go in a share.')
})
console.log('technique-ui tests: ' + passed + ' passed')
