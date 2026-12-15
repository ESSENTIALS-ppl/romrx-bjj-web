// Title trim for the per-technique link preview. Cuts at a word boundary, never mid-word. Pure, shared with the unit test.
export function shortTitle(n: string, max = 45, keep = 42): string {
  if (n.length <= max) return n
  const cut = n.slice(0, keep)
  // If the character right after the cut is a space, the cut already ends on a whole word.
  const whole = /\s/.test(n.charAt(keep)) ? cut : cut.replace(/\s+\S*$/, '')
  const base = (whole.trim() ? whole : cut).trimEnd().replace(/[\s,;:.-]+$/, '')
  return base + '...'
}
