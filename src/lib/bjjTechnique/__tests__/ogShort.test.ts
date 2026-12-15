import { describe, expect, it } from 'vitest'
import { shortTitle } from '../../../../netlify/edge-shared/og-short'
import { NAMES } from '../../../../netlify/edge-shared/technique-og-names'

describe('og title trim', () => {
  it('leaves short names alone', () => {
    expect(shortTitle('Half Guard Sweep (Underhook Sweep)')).toBe('Half Guard Sweep (Underhook Sweep)')
  })
  it('cuts at a word boundary, never mid-word', () => {
    const n = 'Armbar to Cross Collar Choke Combination from the Mount Position'
    const out = shortTitle(n)
    expect(out.endsWith('...')).toBe(true)
    const stem = out.slice(0, -3)
    expect(n.startsWith(stem)).toBe(true)
    expect(n.charAt(stem.length)).toMatch(/\s|$/)
    expect(out.length).toBeLessThanOrEqual(45)
  })
  it('every seeded name is trimmed at a word boundary', () => {
    for (const name of Object.values(NAMES)) {
      const out = shortTitle(name)
      if (out === name) continue
      expect(out.endsWith('...')).toBe(true)
      const stem = out.slice(0, -3)
      expect(name.startsWith(stem), name).toBe(true)
      expect(/\s/.test(name.charAt(stem.length)), name + ' -> ' + out).toBe(true)
    }
  })
})
