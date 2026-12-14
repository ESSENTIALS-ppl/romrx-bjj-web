import { describe, expect, it } from 'vitest'
import { buildSharePayload, composeShareText, publicTechniqueUrl } from '../share'
import { createMockRepo } from '../mockRepo'

function memKV() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const NOW = new Date('2026-12-14T21:00:00Z')
const SECRET = 'Comp game zq9'

describe('private tags never leave the account', () => {
  it('share text (all toggles ON) and the public page carry seeded tags only', async () => {
    const kv = memKV()
    const repo = createMockRepo({ kv, now: () => NOW })
    const tag = await repo.createTag(SECRET)
    await repo.setMyTechniqueTags('WS8', [tag.id])
    const technique = (await repo.listTechniques()).find(t => t.code === 'WS8')!
    expect(technique.tagIds).toContain(tag.id) // the user really has it on this technique
    const args = { technique, tags: await repo.listTags(), systems: await repo.listSystems(), note: await repo.getNote('WS8'), diary: await repo.listDiary('WS8'), videos: await repo.listVideos('WS8') }
    const options = { includeNotes: true, includeDiary: true, includeVideos: true, pickedDiaryEntryIds: args.diary.map(d => d.id) }
    for (const o of [options, { ...options, includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] }]) {
      const p = buildSharePayload({ ...args, options: o })
      expect(p.tags).not.toContain(SECRET)
      const text = composeShareText(p, publicTechniqueUrl('WS8', 'https://example.test'))
      expect(text).not.toContain(SECRET)
      const tagsLine = text.split('\n').find(l => l.startsWith('Tags:'))!
      expect(tagsLine).toBeTruthy()
      expect(tagsLine).toContain('Half guard') // seeded tags still shown
    }
    const pub = await repo.getPublicTechnique('WS8')
    expect(JSON.stringify(pub)).not.toContain(SECRET)
    expect(pub!.tags.length).toBeGreaterThan(0)
    // a fresh repo with no private tags gives the same public page
    const clean = await createMockRepo({ kv: memKV(), now: () => NOW }).getPublicTechnique('WS8')
    expect(pub).toEqual(clean)
  })
  it('deleting a tag removes only its technique links: technique, note, diary stay', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW })
    const tag = await repo.createTag('temp tag')
    await repo.setMyTechniqueTags('WS8', [tag.id])
    const diaryBefore = (await repo.listDiary('WS8')).length
    const note = await repo.getNote('WS8')
    await repo.deleteTag(tag.id)
    const t = (await repo.listTechniques()).find(x => x.code === 'WS8')!
    expect(t.tagIds).not.toContain(tag.id)
    expect((await repo.listTags()).some(x => x.id === tag.id)).toBe(false)
    expect((await repo.listDiary('WS8')).length).toBe(diaryBefore)
    expect(await repo.getNote('WS8')).toEqual(note)
    expect((await repo.listTechniques()).length).toBeGreaterThan(100)
  })
})

describe('clear a note (hard delete, user initiated)', () => {
  it('removes only the note row; diary and other notes stay; empty save is still refused', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW })
    await repo.saveNote('WX4', 'my grips')
    expect(await repo.getNote('WS8')).not.toBeNull()
    const diary = (await repo.listDiary('WS8')).length
    await repo.deleteNote('WS8')
    expect(await repo.getNote('WS8')).toBeNull()
    expect((await repo.getNote('WX4'))!.body).toBe('my grips')
    expect((await repo.listDiary('WS8')).length).toBe(diary)
    await expect(repo.saveNote('WS8', '   ')).rejects.toThrow('empty')
    await repo.deleteNote('WS8') // idempotent
  })
})
