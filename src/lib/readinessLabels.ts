// Display vocabulary only. Stored tier values and scoring are unchanged.
export function readinessLabel(tier: string | null | undefined, flag?: string | null): string {
  if (tier == null || tier.trim() === '' || tier.trim().toUpperCase() === 'UNRATED') return 'Unrated'
  if (flag === 'DELAY_TECHNIQUE') return 'At Risk'
  switch (tier.trim().toUpperCase()) {
    case 'GREEN': return 'Ready'
    case 'YELLOW': return 'Developing'
    case 'RED': return 'At Risk'
    default: return tier
  }
}

export function readinessTier(tier: string | null | undefined, flag?: string | null): 'GREEN' | 'YELLOW' | 'RED' | 'UNRATED' {
  if (tier == null || tier.trim() === '' || tier.trim().toUpperCase() === 'UNRATED') return 'UNRATED'
  if (flag === 'DELAY_TECHNIQUE') return 'RED'
  const t = tier.trim().toUpperCase()
  return t === 'GREEN' || t === 'YELLOW' || t === 'RED' ? t : 'UNRATED'
}

export function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bAnd\b/g, 'and').replace(/\bOr\b/g, 'or')
}

export const READINESS_DISCLAIMER = 'Readiness colors compare your range of motion to what a position needs. They are not medical clearance and do not say whether a move is safe for you.'
