// Groups the lib's tags for the filter chips. Group labels are Quinn's (QUINN-CONTENT-v2.md).
import type { Tag } from '../../lib/bjjTechnique'
import { COPY } from './copy'

export interface TagGroupView { id: string; label: string; tags: Tag[] }

export function groupTags(tags: Tag[]): TagGroupView[] {
  const order: [string, string][] = [['position', COPY.Q_GROUP_POSITION], ['type', COPY.Q_GROUP_TYPE], ['gi', COPY.Q_GROUP_GI], ['belt', COPY.Q_GROUP_BELT]]
  const groups: TagGroupView[] = order.map(([id, label]) => ({ id, label, tags: tags.filter(t => t.isSystem && t.slug.split('-')[0] === id) }))
  const mine = tags.filter(t => !t.isSystem)
  if (mine.length) groups.push({ id: 'custom', label: COPY.PLACEHOLDER_MY_TAGS, tags: mine })
  return groups.filter(g => g.tags.length)
}
