import { describe, expect, it } from 'vitest'
import { computeTopAreas, topAreaLine } from '../topAreas'
import { createMockRepo } from '../mockRepo'
import type { DrillLite } from '../types'

function memKV() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const NOW = new Date('2026-12-14T21:00:00Z')
const day = (n: number) => new Date(NOW.getTime() - n * 86400000).toISOString()

describe('computeTopAreas (Quinn v2 rules, BJJ only)', async () => {
  const repo = createMockRepo({ kv: memKV(), now: () => NOW })
  const techniques = await repo.listTechniques()
  const nameOf = (c: string) => techniques.find(t => t.code === c)!.name
  const d = (code: string, n: number): DrillLite => ({ techniqueName: nameOf(code), category: '', drilledAt: day(n) })

  it('empty with no drills', () => {
    expect(computeTopAreas({ drills: [], competency: [], techniques, now: NOW })).toEqual({ status: 'empty' })
  })
  it('not enough below 3 drills / 2 days / 2 techniques', () => {
    expect(computeTopAreas({ drills: [d('WS8', 1), d('WS8', 2), d('WS8', 3)], competency: [], techniques, now: NOW }).status).toBe('not_enough')
    expect(computeTopAreas({ drills: [d('WS8', 1), d('WX4', 1), d('WX3', 1)], competency: [], techniques, now: NOW }).status).toBe('not_enough')
  })
  it('ranks shaky, repeated work first and uses "you logged" lines only', () => {
    const r = computeTopAreas({
      drills: [d('WS8', 1), d('WS8', 2), d('BS13', 3), d('BS13', 4), d('WX4', 2), d('WX4', 9)],
      competency: [{ techniqueCode: 'WS8', state: 'learning' }, { techniqueCode: 'BS13', state: 'learning' }, { techniqueCode: 'WX4', state: 'taught' }],
      techniques, now: NOW,
    })
    expect(r.status).toBe('ready')
    if (r.status !== 'ready') return
    expect(r.areas[0].label).toBe('Half guard sweeps')
    expect(r.areas[0].line).toBe('You logged 4 drills this month and rated most of them Learning.')
    for (const a of r.areas) {
      expect(a.line.startsWith('You logged ')).toBe(true)
      expect(a.line).not.toMatch(/\d+\s*(\/|out of)\s*10|%|score|grade|stiff|joint|hurt|injur/i)
    }
  })
  it('rolls up to the position when an area has one technique, needs 2 drills, max 3 areas', () => {
    const r = computeTopAreas({
      drills: [d('WX4', 1), d('WX4', 2), d('WT3', 1), d('WT3', 3), d('WC3', 2), d('WC3', 4), d('BX10', 5), d('BX10', 6), d('BS1', 7)],
      competency: [], techniques, now: NOW,
    })
    expect(r.status).toBe('ready')
    if (r.status !== 'ready') return
    expect(r.areas.length).toBe(3)
    expect(r.areas.map(a => a.label)).not.toContain('Closed guard sweeps')
    expect(r.areas.every(a => a.line.endsWith('Rate them to sharpen this card.'))).toBe(true)
  })
  it('no_area when the minimum is met but no area has 2 drills', () => {
    const r = computeTopAreas({ drills: [d('WS8', 1), d('WX4', 2), d('WT3', 3)], competency: [], techniques, now: NOW })
    expect(r.status).toBe('no_area')
  })
  it('BX13 drills (seed name with arrow) still map', () => {
    const seed = 'Armbar \u2192 Collar Choke Combo from KOB'
    const r = computeTopAreas({ drills: [{ techniqueName: seed, category: '', drilledAt: day(1) }, { techniqueName: seed, category: '', drilledAt: day(2) }, d('BX12', 2), d('BX12', 3)], competency: [], techniques, now: NOW })
    expect(r.status).toBe('ready')
    if (r.status === 'ready') expect(r.areas[0].techniqueCodes).toContain('BX13')
  })
  it('line wording', () => {
    expect(topAreaLine(1, 'Drilled')).toBe('You logged 1 drill this month and rated most of them Drilled.')
  })
  it('mock preview data produces a ready card', async () => {
    const r = computeTopAreas({ drills: await repo.listDrills(), competency: await repo.listCompetency(), techniques, now: NOW })
    expect(r.status).toBe('ready')
  })
})
