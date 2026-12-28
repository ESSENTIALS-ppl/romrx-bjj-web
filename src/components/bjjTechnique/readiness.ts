import { TAGS_BY_CODE, type Tag, type TechniqueSummary } from '../../lib/bjjTechnique'
import { readinessTier, titleCase } from '../../lib/readinessLabels'

export type ReadinessEntry = { tier: string | null; flag?: string | null; limiting_joints?: string[] | null }
export type ReadinessMap = ReadonlyMap<string, ReadinessEntry>

export function tierFor(readiness: ReadinessMap | undefined, code: string) {
  const e = readiness?.get(code)
  return readinessTier(e?.tier, e?.flag)
}

export function techniqueMetadata(t: TechniqueSummary, tags: Tag[]): string {
  const byId = new Map(tags.map(x => [x.id, x]))
  const parts: string[] = []
  for (const id of t.tagIds) {
    const tag = byId.get(id)
    if (!tag) continue
    const group = tag.isSystem ? tag.slug.split('-')[0] : 'custom'
    if (group === 'gi') {
      parts.push(t.ruleset === 'both' ? 'Gi & No-Gi' : t.ruleset === 'nogi' ? 'No-Gi' : 'Gi')
    } else if (group === 'belt') {
      const label = tag.label.trim()
      parts.push(/belt/i.test(label) ? titleCase(label) : label.toLowerCase() === 'all' ? 'All Belts' : titleCase(label) + ' Belt')
    } else {
      parts.push(tag.isSystem ? titleCase(tag.label) : tag.label)
    }
  }
  if (parts.length === 0) {
    const info = TAGS_BY_CODE[t.code]
    if (info?.position) parts.push(titleCase(info.position))
    else if (t.category) parts.push(titleCase(t.category))
    if (info?.type) parts.push(titleCase(info.type))
    parts.push(t.ruleset === 'both' ? 'Gi & No-Gi' : t.ruleset === 'nogi' ? 'No-Gi' : 'Gi')
    if (t.belt) parts.push(titleCase(t.belt) + ' Belt')
  }
  return [...new Set(parts)].join(' · ')
}
