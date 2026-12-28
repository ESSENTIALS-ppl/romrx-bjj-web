import { cn, tierColor, tierLabel } from '../../lib/utils'

interface Props {
  tier: string | null
  flag?: string | null
  size?: 'sm' | 'md'
}

export function TierBadge({ tier, flag, size = 'md' }: Props) {
  // Decision 2: Unrated (skipped required joints, or no tier) wins over the DELAY flag and is never GREEN / Ready.
  const unrated = tier == null || tier.trim() === '' || tier.trim().toUpperCase() === 'UNRATED'
  // DELAY_TECHNIQUE is an internal flag, display as RED
  const effectiveTier = unrated ? 'UNRATED' : flag === 'DELAY_TECHNIQUE' ? 'RED' : tier
  const label = tierLabel(effectiveTier, flag ?? null)
  const color = tierColor(effectiveTier)
  return (
    <span
      data-tier={effectiveTier ?? ''}
      className={cn(
        'inline-flex items-center rounded-full px-2.5 font-semibold tracking-wide',
        unrated ? 'normal-case' : 'uppercase',
        size === 'sm' ? 'text-xs py-0.5' : 'text-xs py-1',
        color
      )}>
      {label}
    </span>
  )
}
