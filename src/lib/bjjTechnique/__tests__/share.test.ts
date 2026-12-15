import { describe, expect, it, vi } from 'vitest'
import { buildSharePayload, composeShareText, freshShareOptions, shareBlocked, publicTechniqueUrl, shareTechnique, shareText, shareTitle, formatEntryDate } from '../share'
import { createMockRepo } from '../mockRepo'
import { DEFAULT_SHARE_OPTIONS } from '../types'

function memKV() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const NOW = new Date('2026-12-14T21:00:00Z')

async function fixture() {
  const repo = createMockRepo({ kv: memKV(), now: () => NOW })
  const techs = await repo.listTechniques()
  const technique = techs.find(t => t.code === 'WS8')!
  await repo.addVideo('WS8', 'https://youtu.be/TESTTEST123')
  return { technique, tags: await repo.listTags(), systems: await repo.listSystems(), note: await repo.getNote('WS8'), diary: await repo.listDiary('WS8'), videos: await repo.listVideos('WS8') }
}

describe('share content', () => {
  it('defaults: every toggle OFF and a fresh object each time', () => {
    const a = freshShareOptions(); a.includeDiary = true
    expect(freshShareOptions()).toEqual({ includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] })
    expect(Object.isFrozen(DEFAULT_SHARE_OPTIONS)).toBe(true)
  })
  it('default share has no notes, diary or video links', async () => {
    const f = await fixture()
    expect(f.note).not.toBeNull(); expect(f.diary.length).toBeGreaterThan(0); expect(f.videos.length).toBe(1)
    const p = buildSharePayload({ ...f, options: freshShareOptions() })
    expect(p.notes).toBeUndefined(); expect(p.diary).toBeUndefined(); expect(p.videos).toBeUndefined()
    const text = composeShareText(p, publicTechniqueUrl('WS8', 'https://example.test'))
    expect(text).not.toContain(f.note!.body)
    for (const d of f.diary) expect(text).not.toContain(d.body)
    expect(text).not.toContain('TESTTEST123')
    expect(text).toContain('Check out Half Guard Sweep (Underhook Sweep) from my +BJJ library.')
    expect(text).toContain('https://example.test/technique/WS8')
  })
  it('each toggle adds only its own section; diary is all entries newest first', async () => {
    const f = await fixture()
    const onlyNotes = buildSharePayload({ ...f, options: { includeNotes: true, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] } })
    expect(onlyNotes.notes).toBe(f.note!.body); expect(onlyNotes.diary).toBeUndefined(); expect(onlyNotes.videos).toBeUndefined()
    const nonePicked = buildSharePayload({ ...f, options: { includeNotes: false, includeDiary: true, includeVideos: false, pickedDiaryEntryIds: [] } })
    expect(nonePicked.diary).toBeUndefined()
    expect(shareBlocked({ includeNotes: false, includeDiary: true, includeVideos: false, pickedDiaryEntryIds: [] })).toBe(true)
    const two = [f.diary[0].id, f.diary[2].id]
    const picked = buildSharePayload({ ...f, options: { includeNotes: false, includeDiary: true, includeVideos: false, pickedDiaryEntryIds: two } })
    expect(picked.diary!.length).toBe(2)
    const txt = composeShareText(picked, 'u')
    expect(txt).toContain(f.diary[0].body); expect(txt).toContain(f.diary[2].body); expect(txt).not.toContain(f.diary[1].body)
    const pickedButOff = buildSharePayload({ ...f, options: { includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: two } })
    expect(pickedButOff.diary).toBeUndefined()
    const onlyDiary = buildSharePayload({ ...f, options: { includeNotes: false, includeDiary: true, includeVideos: false, pickedDiaryEntryIds: f.diary.map(d => d.id) } })
    expect(onlyDiary.notes).toBeUndefined(); expect(onlyDiary.diary!.length).toBe(f.diary.length)
    const dates = onlyDiary.diary!.map(d => d.entryDate)
    expect([...dates].sort().reverse()).toEqual(dates)
    const onlyVideos = buildSharePayload({ ...f, options: { includeNotes: false, includeDiary: false, includeVideos: true, pickedDiaryEntryIds: [] } })
    expect(onlyVideos.videos).toEqual([{ videoId: 'TESTTEST123', kind: 'watch' }]); expect(onlyVideos.notes).toBeUndefined()
  })
  it('only system tags go in a share, never private tags', async () => {
    const repo = createMockRepo({ kv: memKV(), now: () => NOW })
    const mine = await repo.createTag('Secret plan')
    await repo.setMyTechniqueTags('WS8', [mine.id])
    const technique = (await repo.listTechniques()).find(t => t.code === 'WS8')!
    const p = buildSharePayload({ technique, tags: await repo.listTags(), systems: await repo.listSystems(), options: freshShareOptions(), note: null, diary: [], videos: [] })
    expect(p.tags).not.toContain('Secret plan')
    expect(p.tags).toContain('Half guard')
  })
  it('share text and title carry no personal data', () => {
    expect(shareText('Knee Cut Pass')).toBe('Check out Knee Cut Pass from my +BJJ library.')
    expect(shareTitle('Knee Cut Pass')).toBe('Knee Cut Pass | ROMRx +BJJ')
    expect(shareTitle('x'.repeat(60)).length).toBeLessThanOrEqual(60)
    expect(formatEntryDate('2026-12-14')).toBe('Dec 14, 2026')
  })
  it('uses Web Share when present, else copies the text', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    expect(await shareTechnique('t', 'body', 'u', { share } as unknown as Navigator)).toBe('shared')
    const writeText = vi.fn().mockResolvedValue(undefined)
    expect(await shareTechnique('t', 'body', 'u', { clipboard: { writeText } } as unknown as Navigator)).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('body')
    const abort = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }))
    expect(await shareTechnique('t', 'b', 'u', { share: abort } as unknown as Navigator)).toBe('cancelled')
  })
})
