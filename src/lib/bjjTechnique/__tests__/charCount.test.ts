import { describe, expect, it } from 'vitest'
import { DIARY_MAX, NOTE_MAX, charCount, cleanText } from '../repo'
import { createMockRepo } from '../mockRepo'

function memKV() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }

// The DB CHECK is char_length(btrim(body)) between 1 and 4000, and Postgres char_length counts code points.
// An emoji such as the grinning face is one code point but two UTF-16 units, so String.length would count it as 2.
describe('character limit counts code points, like the DB CHECK', () => {
  const emoji = '\u{1F600}'
  const at4000 = 'a'.repeat(3999) + emoji
  const at4001 = 'a'.repeat(4000) + emoji

  it('counts an emoji as one character', () => {
    expect(emoji.length).toBe(2)
    expect(charCount(emoji)).toBe(1)
    expect(charCount(at4000)).toBe(4000)
    expect(charCount(at4001)).toBe(4001)
  })

  it('allows 4000 code points including an emoji and blocks 4001', () => {
    expect(cleanText(at4000, DIARY_MAX)).toBe(at4000)
    expect(cleanText(at4000, NOTE_MAX)).toBe(at4000)
    expect(() => cleanText(at4001, DIARY_MAX)).toThrow('too_long')
    expect(() => cleanText(at4001, NOTE_MAX)).toThrow('too_long')
  })

  it('the mock repo saves a 4000 code point diary entry and note, and refuses 4001', async () => {
    const repo = createMockRepo({ kv: memKV() })
    const e = await repo.addDiaryEntry('WS8', { entryDate: '2026-12-14', body: at4000 })
    expect(charCount(e.body)).toBe(4000)
    await expect(repo.addDiaryEntry('WS8', { entryDate: '2026-12-14', body: at4001 })).rejects.toThrow('too_long')
    await repo.saveNote('WS8', at4000)
    expect(charCount((await repo.getNote('WS8'))!.body)).toBe(4000)
    await expect(repo.saveNote('WS8', at4001)).rejects.toThrow('too_long')
  })
})
