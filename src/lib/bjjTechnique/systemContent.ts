// Builds system tags and starter Systems (read-only) from content.ts. Shared by both adapters' fallbacks and the migration generator.
import type { BjjSystem, Tag, TagKind } from './types'
import { BELTS, POSITIONS, STARTER_SYSTEMS, TAGS_BY_CODE, TYPES, capitalize, displayName } from './content'

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

// Labels follow Quinn v2 exactly.
const GI_LABEL: Record<string, string> = { gi: 'Gi', 'no-gi': 'No-gi', both: 'Both' }
const BELT_LABEL: Record<string, string> = { white: 'White', blue: 'Blue', purple: 'Purple', brown: 'Brown', black: 'Black', all: 'All belts' }

export function systemTags(): Tag[] {
  const out: Tag[] = []
  const add = (kind: TagKind, group: string, value: string, label: string) =>
    out.push({ id: 'sys:' + group + ':' + slugify(value), slug: group + '-' + slugify(value), label, kind, isSystem: true })
  for (const p of POSITIONS) add('position', 'position', p, capitalize(p))
  for (const t of TYPES) add('type', 'type', t, capitalize(t))
  for (const g of ['gi', 'no-gi', 'both']) add('game', 'gi', g, GI_LABEL[g])
  for (const b of BELTS) add('game', 'belt', b, BELT_LABEL[b])
  return out
}

export function systemTagIdsFor(code: string): string[] {
  const t = TAGS_BY_CODE[code]
  if (!t) return []
  const ids = ['sys:type:' + slugify(t.type), 'sys:gi:' + slugify(t.gi), ...t.belts.map(b => 'sys:belt:' + slugify(b))]
  if (t.position) ids.unshift('sys:position:' + slugify(t.position))
  return ids
}

export function starterSystems(nameOf: (code: string) => string): BjjSystem[] {
  return STARTER_SYSTEMS.map(s => {
    const codes: string[] = []
    for (const st of s.steps) for (const c of [st.code, st.toCode]) if (!codes.includes(c)) codes.push(c)
    return {
      id: s.id,
      name: s.name,
      description: s.goal,
      isStarter: true,
      // Quinn v5: a "start:<label>" key is a position start node with no technique (techniqueCode null).
      nodes: codes.map(c => c.startsWith('start:')
        ? { id: s.id + ':' + c, techniqueCode: null, label: c.slice('start:'.length) }
        : { id: s.id + ':' + c, techniqueCode: c, label: displayName(c, nameOf(c)) }),
      edges: s.steps.map((st, i) => ({ id: s.id + ':e' + (i + 1), fromNodeId: s.id + ':' + st.code, toNodeId: s.id + ':' + st.toCode, label: st.ifThey })),
    }
  })
}
