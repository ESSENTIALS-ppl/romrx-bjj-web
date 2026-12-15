import { describe, expect, it } from 'vitest'
import { DISPLAY_NAMES, LEG_LOCK_CODES, LEG_LOCK_NOTE, NEW_ESCAPES, NEW_ESCAPE_CODE_MAP, STARTER_SYSTEMS, STARTER_LINK_COUNT, TAGS_BY_CODE } from '../content'
import { CATALOG } from '../mockData'
import { LIVE_CATALOG } from '../catalog'
import { createMockRepo } from '../mockRepo'
import { filterByTagsAnd } from '../repo'
import { techniqueDataMode, isTechniqueLibraryOn } from '../flag'
import { starterSystems, systemTagIdsFor, systemTags } from '../systemContent'
import { isNewTechnique, noteTagFor } from '../content'
import { VideoUrlError } from '../youtube'

function memKV() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const codes = new Set(CATALOG.map(c => c.code))

describe('content (Quinn v2)', () => {
  it('132 live + 7 new escapes, codes unique', () => {
    expect(LIVE_CATALOG.length).toBe(132)
    expect(NEW_ESCAPES.map(e => e.code)).toEqual(['WE1', 'WE2', 'WE3', 'WE4', 'WE5', 'WE6', 'WE7'])
    expect(Object.values(NEW_ESCAPE_CODE_MAP)).toEqual(NEW_ESCAPES.map(e => e.code))
    expect(codes.size).toBe(139)
    for (const e of NEW_ESCAPES) expect(LIVE_CATALOG.some(l => l.code === e.code)).toBe(false)
  })
  it('all 48 starter System links (Quinn v5, 6 starters) resolve to real techniques or a start node, no self links', () => {
    let n = 0
    for (const s of STARTER_SYSTEMS) for (const st of s.steps) {
      n++
      if (st.code.startsWith('start:')) expect(st.code.length).toBeGreaterThan('start:'.length)
      else expect(codes.has(st.code), st.code).toBe(true)
      expect(codes.has(st.toCode), st.toCode).toBe(true)
      expect(st.code).not.toBe(st.toCode)
      expect(st.ifThey.startsWith('If ')).toBe(true)
    }
    expect(n).toBe(48); expect(STARTER_LINK_COUNT).toBe(48); expect(STARTER_SYSTEMS.length).toBe(6)
    // Quinn v5: Systems 4 and 5 are top only and hold no escape rows, so no per-starter escape check.
    expect(STARTER_SYSTEMS.some(s => s.steps.some(st => st.code === 'WG6' && st.toCode === 'WE7'))).toBe(true)
  })
  it('Quinn v5: Escapes from Underneath has 3 start nodes with no technique code; other starters have none', () => {
    const sys = starterSystems(c => c)
    const esc = sys.find(x => x.id === 'starter-6')!
    expect(esc.name).toBe('Escapes from Underneath')
    expect(esc.description).toBe('Get out from under mount, side control or a back take. From mount you can come up on top or get back to your guard, from side control you can get back to your guard or up to your knees, and from the back you work until you are facing them.')
    const starts = esc.nodes.filter(n => n.techniqueCode === null)
    expect(starts.map(n => n.label)).toEqual(['Stuck under Mount', 'Stuck under Side Control', 'Back taken'])
    expect(new Set(starts.map(n => n.id)).size).toBe(3)
    const startIds = new Set(starts.map(n => n.id))
    expect(esc.edges.filter(e => startIds.has(e.fromNodeId)).length).toBe(5)
    expect(esc.edges.filter(e => startIds.has(e.toNodeId)).length).toBe(0)
    expect(esc.edges.length).toBe(9)
    for (const x of sys.filter(x => x.id !== 'starter-6')) expect(x.nodes.filter(n => n.techniqueCode === null).length, x.id).toBe(0)
    expect(sys.reduce((n, x) => n + x.nodes.length, 0)).toBe(53)
    for (const x of sys) for (const n of x.nodes) expect(n.techniqueCode ?? '').not.toMatch(/^start:/)
    const mount = sys.find(x => x.id === 'starter-4')!
    expect(mount.nodes.some(n => (n.techniqueCode ?? '').startsWith('WE'))).toBe(false)
    expect(sys.find(x => x.id === 'starter-5')!.nodes.some(n => (n.techniqueCode ?? '').startsWith('WE'))).toBe(false)
  })
  it('every technique has tags; leg locks show with the rules line', () => {
    for (const c of codes) expect(TAGS_BY_CODE[c], c).toBeDefined()
    expect([...LEG_LOCK_CODES].sort()).toEqual(['BC1', 'BG4', 'BP16', 'BX19', 'BX20', 'BX21'])
    expect(LEG_LOCK_NOTE).toBe('Rules vary by ruleset and gym.')
    expect(TAGS_BY_CODE.BX20.belts).toEqual(['brown', 'black'])
    expect(TAGS_BY_CODE.BX19.belts).toEqual(['all'])
    expect(systemTagIdsFor('BX19')).toContain('sys:belt:all')
    expect(noteTagFor('BX20')).toBe('Rules vary by ruleset and gym.'); expect(noteTagFor('WS8')).toBeNull()
    expect(isNewTechnique('WE1')).toBe(true); expect(isNewTechnique('WS8')).toBe(false)
    const labels = new Map(systemTags().map(t => [t.id, t.label]))
    expect(labels.get('sys:gi:both')).toBe('Both'); expect(labels.get('sys:belt:white')).toBe('White'); expect(labels.get('sys:belt:all')).toBe('All belts')
    expect(systemTagIdsFor('BX20')).toContain('sys:belt:brown')
  })
  it('no em dashes, en dashes or arrows in any user-facing string', () => {
    const strings = [
      ...STARTER_SYSTEMS.flatMap(s => [s.name, s.goal, s.startPosition, ...s.steps.map(x => x.ifThey)]),
      ...NEW_ESCAPES.flatMap(e => [e.name, e.description]), ...Object.values(DISPLAY_NAMES), LEG_LOCK_NOTE,
    ]
    for (const s of strings) expect(s, s).not.toMatch(/[\u2013\u2014\u2192]|coach|improve/i)
  })
})

describe('mock repo', () => {
  const NOW = new Date('2026-12-14T21:00:00Z')
  it('display names applied; arrows never reach the list', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW })
    const list = await repo.listTechniques()
    expect(list.find(t => t.code === 'BX13')!.name).toBe('Armbar to Collar Choke Combo from KOB')
    expect(list.some(t => /\u2192/.test(t.name))).toBe(false)
    expect(list.length).toBe(139)
  })
  it('diary: newest first, unlimited, edit keeps date and bumps updatedAt, delete one', async () => {
    let t = NOW.getTime()
    const repo = createMockRepo({ kv: memKV(), now: () => new Date(t), seed: false })
    for (let i = 0; i < 50; i++) { t += 1000; await repo.addDiaryEntry('WX4', { entryDate: '2026-12-' + String((i % 14) + 1).padStart(2, '0'), body: 'entry ' + i }) }
    const list = await repo.listDiary('WX4')
    expect(list.length).toBe(50)
    expect(list[0].entryDate).toBe('2026-12-14')
    const target = list[10]
    t += 60000
    const edited = await repo.updateDiaryEntry(target.id, 'changed')
    expect(edited.entryDate).toBe(target.entryDate)
    expect(edited.updatedAt > edited.createdAt).toBe(true)
    await repo.deleteDiaryEntry(list[0].id)
    expect((await repo.listDiary('WX4')).length).toBe(49)
    expect((await repo.listDiary('WS8')).length).toBe(0)
    await expect(repo.addDiaryEntry('WX4', { entryDate: '14/12/2026', body: 'x' })).rejects.toThrow('bad_date')
    await expect(repo.addDiaryEntry('WX4', { entryDate: '2026-12-14', body: '   ' })).rejects.toThrow('empty')
  })
  it('diary survives a reload (same storage)', async () => {
    const kv = memKV()
    const a = createMockRepo({ kv, now: () => NOW, seed: false })
    await a.addDiaryEntry('WX4', { entryDate: '2026-12-14', body: 'kept' })
    const b = createMockRepo({ kv, now: () => NOW, seed: false })
    expect((await b.listDiary('WX4'))[0].body).toBe('kept')
  })
  it('videos: invalid, not YouTube, duplicate (http and youtu.be forms of the same id)', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW, seed: false })
    const v = await repo.addVideo('WX4', 'http://www.youtube.com/watch?v=TESTTEST123')
    expect(v.url).toBe('https://www.youtube.com/watch?v=TESTTEST123')
    await expect(repo.addVideo('WX4', 'https://youtu.be/TESTTEST123')).rejects.toMatchObject({ reason: 'duplicate' })
    await expect(repo.addVideo('WX4', 'https://vimeo.com/1')).rejects.toBeInstanceOf(VideoUrlError)
    await expect(repo.addVideo('WX4', 'https://www.youtube.com/watch?v=bad')).rejects.toMatchObject({ reason: 'invalid' })
    expect((await repo.addVideo('WS8', 'https://youtu.be/TESTTEST123')).techniqueCode).toBe('WS8')
  })
  it('private tags and AND filter', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW, seed: false })
    const tag = await repo.createTag('Competition')
    await repo.setMyTechniqueTags('WS8', [tag.id, 'sys:type:sweep'])
    const list = await repo.listTechniques()
    const ws8 = list.find(t => t.code === 'WS8')!
    expect(ws8.tagIds).toContain(tag.id)
    const both = filterByTagsAnd(list, ['sys:position:half-guard', 'sys:type:sweep'])
    expect(both.length).toBeGreaterThan(1)
    expect(both.every(t => t.tagIds.includes('sys:position:half-guard') && t.tagIds.includes('sys:type:sweep'))).toBe(true)
    expect(filterByTagsAnd(list, ['sys:position:half-guard', 'sys:type:sweep', tag.id]).map(t => t.code)).toEqual(['WS8'])
  })
  it('own Systems: update (owner only), starters read-only', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW, seed: false })
    const s = await repo.createSystem({ name: 'My chain', nodes: [{ techniqueCode: 'WG7', label: 'a' }, { techniqueCode: 'WS8', label: 'b' }] })
    const u = await repo.updateSystem(s.id, { name: 'Renamed', nodes: [{ techniqueCode: 'WG7', label: 'a' }, { techniqueCode: 'WS8', label: 'b' }, { techniqueCode: 'BS13', label: 'c' }] })
    expect(u.name).toBe('Renamed'); expect(u.edges.length).toBe(2)
    await expect(repo.updateSystem('starter-1', { name: 'x', nodes: [{ techniqueCode: 'WG7', label: 'a' }, { techniqueCode: 'WS8', label: 'b' }] })).rejects.toThrow('read_only')
  })
  it('logDrill adds to drills (library, no tab jump)', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW, seed: false })
    await repo.logDrill('WS8')
    expect((await repo.listDrills())[0].techniqueName).toBe('Half Guard Sweep (Underhook Sweep)')
    expect((await repo.listTechniques()).find(t => t.code === 'WE3')!.isNew).toBe(true)
  })
  it('own Systems: create and delete; starters stay', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW, seed: false })
    const s = await repo.createSystem({ name: 'My chain', nodes: [{ techniqueCode: 'WG7', label: 'Half guard' }, { techniqueCode: 'WS8', label: 'Underhook sweep' }] })
    expect(s.edges.length).toBe(1)
    expect((await repo.listSystems()).length).toBe(7)
    await repo.deleteSystem(s.id)
    expect((await repo.listSystems()).filter(x => x.isStarter).length).toBe(6)
  })
  it('public technique page never carries user data', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW })
    const p = await repo.getPublicTechnique('WS8')
    expect(Object.keys(p!).sort()).toEqual(['systemLinks', 'tags', 'technique'])
    expect(JSON.stringify(p)).not.toMatch(/Key details|underhook twice/)
    expect(await repo.getPublicTechnique('NOPE1')).toBeNull()
  })
})

describe('flag and data mode', () => {
  it('only "on" turns it on', () => {
    expect(isTechniqueLibraryOn({})).toBe(false)
    expect(isTechniqueLibraryOn({ VITE_BJJ_TECHNIQUE_LIBRARY: 'true' })).toBe(false)
    expect(isTechniqueLibraryOn({ VITE_BJJ_TECHNIQUE_LIBRARY: 'on' })).toBe(true)
  })
  it('mock unless supabase is asked for, and never prod without ALLOW_PROD', () => {
    expect(techniqueDataMode({})).toBe('mock')
    expect(techniqueDataMode({ VITE_BJJ_TECHNIQUE_DATA: 'supabase' })).toBe('mock')
    expect(techniqueDataMode({ VITE_BJJ_TECHNIQUE_DATA: 'supabase', VITE_SUPABASE_URL: 'https://cqzvqzwwevnflinxgnpp.supabase.co' })).toBe('mock')
    expect(techniqueDataMode({ VITE_BJJ_TECHNIQUE_DATA: 'supabase', VITE_SUPABASE_URL: 'http://127.0.0.1:54321' })).toBe('supabase')
    expect(techniqueDataMode({ VITE_BJJ_TECHNIQUE_DATA: 'supabase', VITE_BJJ_TECHNIQUE_ALLOW_PROD: 'on' }, 'https://cqzvqzwwevnflinxgnpp.supabase.co')).toBe('supabase')
  })
})
