// My Body radar helpers.
// The radar plots the stiffer (lower) side as a percent of the Base target, floored like Base's
// per-joint % (floor, not round: 89.6 shows 89). A side that was not measured is skipped.

export function stifferSide(l: number | null | undefined, r: number | null | undefined): number {
  if (l == null && r == null) return 0
  if (l == null) return r as number
  if (r == null) return l as number
  return Math.min(l, r)
}

export function radarPercent(val: number, optimal: number): number {
  return Math.min(100, Math.floor((val / optimal) * 100))
}
