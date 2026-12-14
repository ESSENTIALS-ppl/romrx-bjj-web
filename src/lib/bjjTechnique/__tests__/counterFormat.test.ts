import { describe, expect, it } from 'vitest'
import { COPY, fill, fmtCount } from '../../../components/bjjTechnique/copy'
import noteSrc from '../../../components/bjjTechnique/NoteSection.tsx?raw'
import diarySrc from '../../../components/bjjTechnique/DiarySection.tsx?raw'

// V4-N1: the My notes counter shows thousands commas, the same way the diary counter does.
describe('counter numbers use a thousands comma', () => {
  it('formats with en-US grouping', () => {
    expect(fmtCount(4000)).toBe('4,000')
    expect(fmtCount(4008)).toBe('4,008')
    expect(fmtCount(7)).toBe('7')
  })
  it('the note counter text reads "4,008 of 4,000 characters"', () => {
    expect(fill(COPY.DIARY_COUNTER, { n: fmtCount(4008), max: fmtCount(4000) })).toBe('4,008 of 4,000 characters')
  })
  it('NoteSection and DiarySection both format n and max with fmtCount', () => {
    expect(noteSrc).toContain('n: fmtCount(charCount(body.trim())), max: fmtCount(NOTE_MAX)')
    expect(noteSrc).not.toMatch(/n: charCount\(body\.trim\(\)\), max: NOTE_MAX/)
    expect(diarySrc).toContain('n: fmtCount(n), max: fmtCount(DIARY_MAX)')
  })
})
