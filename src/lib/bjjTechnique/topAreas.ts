// Top areas to work on. Rules from QUINN-CONTENT-v1.md Section 3, BJJ-only (no joint line, per Jim).
// Internal sort keys are never shown, named or saved. No score, no grade, no diagnosis.
import type { CompetencyLite, CompetencyState, DrillLite, TechniqueSummary, TopArea, TopAreasResult } from './types'
import { POSITIONS, TAGS_BY_CODE, capitalize } from './content'
import { normalizeJudoName } from '../judoNames'

const DAY = 86400000
export const COMPETENCY_WORD: Record<Exclude<CompetencyState, 'none'>, string> = {
  learning: 'Learning', drilled: 'Drilled', rolling: 'Rolling', taught: 'Taught',
}
const NEED: Record<CompetencyState, number> = { none: 3, learning: 3, drilled: 2, rolling: 1, taught: 1 }
const TYPE_PLURAL: Record<string, string> = {
  takedown: 'takedowns', pass: 'passes', sweep: 'sweeps', submission: 'submissions',
  transition: 'transitions', escape: 'escapes',
}

export function areaFor(code: string, rollUp: boolean): { key: string; label: string } {
  const t = TAGS_BY_CODE[code]
  if (!t) return { key: 'other', label: 'Other' }
  if (!t.position) return { key: 'type:' + t.type, label: capitalize(TYPE_PLURAL[t.type] ?? t.type) }
  if (rollUp || t.type === 'guard' || t.type === 'control') return { key: 'pos:' + t.position, label: capitalize(t.position) }
  return { key: 'pos:' + t.position + ':' + t.type, label: capitalize(t.position) + ' ' + (TYPE_PLURAL[t.type] ?? t.type) }
}

export function topAreaLine(n: number, word: string | null, thisMonth = true): string {
  const drills = n === 1 ? '1 drill' : n + ' drills'
  const when = thisMonth ? 'this month' : 'in the last 3 months'
  return word
    ? 'You logged ' + drills + ' ' + when + ' and rated most of them ' + word + '.'
    : 'You logged ' + drills + ' ' + when + '. Rate them to sharpen this card.'
}

export function computeTopAreas(args: {
  drills: DrillLite[]
  competency: CompetencyLite[]
  techniques: TechniqueSummary[]
  now?: Date
}): TopAreasResult {
  const now = (args.now ?? new Date()).getTime()
  const byName = new Map(args.techniques.map(t => [t.name, t.code]))
  const comp = new Map(args.competency.map(c => [c.techniqueCode, c.state]))
  const dated = args.drills
    .map(d => ({ code: byName.get(normalizeJudoName(d.techniqueName)) ?? byName.get(normalizeJudoName(d.techniqueName).replace(/\s*\u2192\s*/g, ' to ')) ?? null, t: Date.parse(d.drilledAt) }))
    .filter((d): d is { code: string; t: number } => d.code !== null && Number.isFinite(d.t) && d.t <= now + DAY)
  if (args.drills.length === 0) return { status: 'empty' }
  const last30 = dated.filter(d => d.t >= now - 30 * DAY)
  const days = new Set(last30.map(d => new Date(d.t).toISOString().slice(0, 10)))
  const techs30 = new Set(last30.map(d => d.code))
  if (last30.length < 3 || days.size < 2 || techs30.size < 2) return { status: 'not_enough', drillCount: last30.length }

  const last90 = dated.filter(d => d.t >= now - 90 * DAY)
  type Tech = { code: string; weight: number; n30: number; n90: number; lastT: number }
  const techs = new Map<string, Tech>()
  for (const d of last90) {
    const x = techs.get(d.code) ?? { code: d.code, weight: 0, n30: 0, n90: 0, lastT: 0 }
    x.n90 += 1
    if (d.t >= now - 30 * DAY) x.n30 += 1
    x.lastT = Math.max(x.lastT, d.t)
    techs.set(d.code, x)
  }
  for (const x of techs.values()) {
    const need = NEED[comp.get(x.code) ?? 'none']
    const exposure = Math.min(x.n30, 6)
    const freshness = Math.pow(0.5, Math.max(0, now - x.lastT) / DAY / 21)
    x.weight = need * (1 + exposure / 3) * freshness
  }
  // group by position+type, roll up to position when an area has fewer than 2 techniques
  const fine = new Map<string, Tech[]>()
  for (const x of techs.values()) { const k = areaFor(x.code, false).key; fine.set(k, [...(fine.get(k) ?? []), x]) }
  const groups = new Map<string, { label: string; techs: Tech[] }>()
  for (const [, list] of fine) {
    const roll = list.length < 2
    for (const x of list) {
      const a = areaFor(x.code, roll)
      const g = groups.get(a.key) ?? { label: a.label, techs: [] }
      g.techs.push(x)
      groups.set(a.key, g)
    }
  }
  const posIndex = (key: string) => { const p = key.split(':')[1] ?? ''; const i = (POSITIONS as readonly string[]).indexOf(p); return i < 0 ? 99 : i }
  const ranked = [...groups.entries()]
    .map(([key, g]) => {
      const sorted = [...g.techs].sort((a, b) => b.weight - a.weight)
      const n90 = g.techs.reduce((s, x) => s + x.n90, 0)
      const n30 = g.techs.reduce((s, x) => s + x.n30, 0)
      const lastT = Math.max(...g.techs.map(x => x.lastT))
      const sum = sorted.slice(0, 3).reduce((s, x) => s + x.weight, 0)
      const counts = new Map<string, number>()
      for (const x of g.techs) { const st = comp.get(x.code); if (st && st !== 'none') counts.set(COMPETENCY_WORD[st], (counts.get(COMPETENCY_WORD[st]) ?? 0) + 1) }
      const ratedWord = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
      return { key, label: g.label, sum, n30, n90, lastT, ratedWord, codes: sorted.map(x => x.code) }
    })
    .filter(a => a.n90 >= 2)
    .sort((a, b) => b.sum - a.sum || b.n30 - a.n30 || b.lastT - a.lastT || posIndex(a.key) - posIndex(b.key))
  if (!ranked.length) return { status: 'no_area', drillCount: last30.length }
  const areas: TopArea[] = ranked.slice(0, 3).map(a => ({
    key: a.key,
    label: a.label,
    drillCount: a.n30,
    techniqueCodes: a.codes,
    ratedWord: a.ratedWord,
    line: a.n30 > 0 ? topAreaLine(a.n30, a.ratedWord, true) : topAreaLine(a.n90, a.ratedWord, false),
  }))
  return { status: 'ready', areas }
}
