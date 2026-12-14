// Layered top-to-bottom layout for a System graph (mobile first). Pure, no imports.
export interface LayoutNode { id: string; level: number; index: number }

export function layoutSystem(nodeIds: string[], edges: { from: string; to: string }[]): { nodes: LayoutNode[]; levels: string[][] } {
  const incoming = new Map(nodeIds.map(c => [c, 0]))
  for (const l of edges) incoming.set(l.to, (incoming.get(l.to) ?? 0) + 1)
  const level = new Map<string, number>()
  const roots = nodeIds.filter(c => (incoming.get(c) ?? 0) === 0)
  const queue = (roots.length ? roots : nodeIds.slice(0, 1)).map(c => { level.set(c, 0); return c })
  while (queue.length) {
    const c = queue.shift()!
    for (const l of edges) if (l.from === c && !level.has(l.to)) { level.set(l.to, level.get(c)! + 1); queue.push(l.to) }
  }
  for (const c of nodeIds) if (!level.has(c)) level.set(c, 0)
  const levels: string[][] = []
  for (const c of nodeIds) { const lv = level.get(c)!; (levels[lv] ??= []).push(c) }
  const filled = levels.map(r => r ?? [])
  return { nodes: filled.flatMap((row, lv) => row.map((id, index) => ({ id, level: lv, index }))), levels: filled }
}
