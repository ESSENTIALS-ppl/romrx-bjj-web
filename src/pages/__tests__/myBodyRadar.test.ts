import { describe, expect, it } from 'vitest'
import { radarPercent, stifferSide } from '../../lib/radarSide'

describe('My Body radar stiffer side', () => {
  it('uses the lower of the two sides', () => {
    expect(stifferSide(40, 55)).toBe(40)
    expect(stifferSide(55, 40)).toBe(40)
    expect(stifferSide(30, 30)).toBe(30)
  })
  it('skips a side that was not measured', () => {
    expect(stifferSide(null, 42)).toBe(42)
    expect(stifferSide(42, null)).toBe(42)
    expect(stifferSide(undefined, 42)).toBe(42)
    expect(stifferSide(null, null)).toBe(0)
  })
  it('keeps a measured 0 as the stiffer side', () => {
    expect(stifferSide(0, 42)).toBe(0)
  })
  it('floors the percent, caps at 100, and plots the stiffer side lower than the better side', () => {
    expect(radarPercent(35.9, 40)).toBe(89)
    expect(radarPercent(50, 40)).toBe(100)
    expect(radarPercent(stifferSide(30, 38), 40)).toBe(75)
    expect(radarPercent(stifferSide(30, 38), 40)).toBeLessThan(radarPercent(Math.max(30, 38), 40))
  })
})
