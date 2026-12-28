import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Canonical Base-first explainer page. All public new-athlete acquisition and
// assessment/signup entry points route here so onboarding always starts on Base.
export const BASE_EXPLAINER_URL = 'https://romrx.io/bjj'


// Owned-site UTM tags on clickable links to the Base page (Growth, 2026-09-29).
// utm_term is the link placement. Redirects that forward an incoming query
// (/signup edge rule, the Base URL builder) stay untagged so a visitor's
// original campaign params are what reach romrx.io.
const OWNED_SITE_UTM =
  'utm_campaign=ROMRx_Base_Beta_2026&utm_source=owned&utm_medium=site&utm_content=20260929_owned_romrxbjj_site_utm'

export function ownedBaseUrl(placement: string): string {
  return `${BASE_EXPLAINER_URL}?${OWNED_SITE_UTM}&utm_term=${encodeURIComponent(placement)}`
}

// Builds the Base explainer URL, carrying over an incoming query string so
// campaign parameters survive the redirect. The target is an external origin,
// so there is no risk of a same-app redirect loop.
export function baseExplainerUrl(search = ''): string {
  const query = search.startsWith('?') ? search.slice(1) : search
  return query ? `${BASE_EXPLAINER_URL}?${query}` : BASE_EXPLAINER_URL
}

export function tierColor(tier: string | null): string {
  switch (tier) {
    case 'GREEN':  return 'tier-green'
    case 'YELLOW': return 'tier-yellow'
    case 'RED':    return 'tier-red'
    case 'UNRATED': return 'bg-slate-100 text-slate-700'
    default: return 'bg-gray-100 text-gray-600'
  }
}

// DELAY_TECHNIQUE is an internal flag — always surfaces as RED in the UI
export function tierLabel(tier: string | null, flag: string | null): string {
  // Decision 2: unrated (skipped required joints, or no tier) shows "Unrated", never a color tier.
  if (tier != null && tier.trim().toUpperCase() === 'UNRATED') return 'Unrated'
  if (tier == null || tier.trim() === '') return 'Unrated'
  if (flag === 'DELAY_TECHNIQUE') return 'RED'
  return tier
}

// Readable joint names, for example hip_ir_l -> "Hip internal rotation (L)".
const JOINT_NAMES: Record<string, string> = {
  hip_er: 'Hip external rotation', hip_ir: 'Hip internal rotation', hip_abd: 'Hip abduction',
  hip_flex: 'Hip flexion', hip_ext: 'Hip extension',
  shoulder_er: 'Shoulder external rotation', shoulder_ir: 'Shoulder internal rotation',
  shoulder_flex: 'Shoulder flexion', shoulder_ext: 'Shoulder extension',
  ankle_df: 'Ankle dorsiflexion', knee_flex: 'Knee flexion',
  cervical_rot: 'Cervical rotation', cervical_lat: 'Cervical lateral flexion',
  cervical_flex: 'Cervical flexion', cervical_ext: 'Cervical extension', cervical_flex_ext: 'Cervical flexion and extension',
  thoracic_rot: 'Thoracic rotation', lumbar_flex: 'Lumbar flexion', lumbar_ext: 'Lumbar extension',
}

export function formatJoint(key: string): string {
  const gate = /^\s*([a-z][a-z0-9_]*)\s*:\s*(.+?)\s*$/i.exec(key)
  if (gate) {
    const joint = gate[1].toLowerCase()
    const detail = gate[2]
    const label = formatJoint(joint)
    const isCm = joint === 'ankle_df' || joint.startsWith('ankle_df_')
    const value = (n: string) => isCm ? n + ' cm' : n + '°'
    const measured = /^(-?\d+(?:\.\d+)?)\s*vs\s*(min|max)\s*(-?\d+(?:\.\d+)?)$/i.exec(detail)
    if (measured) {
      const target = value(measured[3])
      return label + ': ' + value(measured[1]) + ' (target ' + (measured[2].toLowerCase() === 'min' ? target + '+' : 'up to ' + target) + ')'
    }
    const missing = /^(?:not_measured|skipped)(?:\s*\(\s*(?:min|max)\s*(-?\d+(?:\.\d+)?)\s*\))?$/i.exec(detail)
    if (missing) {
      return missing[1] != null ? label + ': Not measured (target ' + value(missing[1]) + '+)' : label + ': Not measured'
    }
    return label
  }
  const m = /^(.*)_(l|r)$/.exec(key)
  const base = m ? m[1] : key
  const side = m ? ' (' + m[2].toUpperCase() + ')' : ''
  const name = JOINT_NAMES[base] ?? (base.charAt(0).toUpperCase() + base.slice(1).replace(/_/g, ' '))
  return name + side
}

export function beltColor(belt: string): string {
  const map: Record<string, string> = {
    white: 'bg-gray-100 text-gray-700',
    blue:  'bg-blue-100 text-blue-800',
    purple:'bg-purple-100 text-purple-800',
    brown: 'bg-amber-900 text-white',
    black: 'bg-gray-900 text-white',
  }
  return map[belt] ?? 'bg-gray-100 text-gray-700'
}
