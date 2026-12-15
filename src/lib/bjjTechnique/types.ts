// +BJJ Technique Library data contract (v1). See DATA-CONTRACT-v1.md in the run folder.
// Every technique is keyed on the client by its seeded techniques.code (stable, unique for sport 'bjj').

export type CompetencyState = 'none' | 'learning' | 'drilled' | 'rolling' | 'taught'
export type TagKind = 'position' | 'type' | 'game' | 'custom'

export interface Tag {
  id: string
  slug: string
  label: string
  kind: TagKind
  /** true for seeded/system tags (read-only), false for the user's own custom tags */
  isSystem: boolean
}

export interface TechniqueSummary {
  /** techniques.id in Supabase; null in mock mode */
  id: string | null
  code: string
  name: string
  category: string
  belt: string | null
  ruleset: 'gi' | 'nogi' | 'both'
  /** system tag ids plus the user's own tag ids */
  tagIds: string[]
  /** NEW seed row (Quinn v2 escapes, draft migration) */
  isNew: boolean
}

/** One pinned "key details" note per user per technique. Separate store from the diary. */
export interface TechniqueNote {
  techniqueCode: string
  body: string
  updatedAt: string
}

/** Dated diary entry. Unlimited per user per technique. Newest first in lists. */
export interface DiaryEntry {
  // edit keeps entryDate and bumps updatedAt; UI shows 'edited' when updatedAt > createdAt
  id: string
  techniqueCode: string
  /** snapshot of the technique name at write time, kept even if the seed row is removed */
  techniqueName: string
  /** YYYY-MM-DD (local date the user picked) */
  entryDate: string
  body: string
  createdAt: string
  updatedAt: string
}

export type VideoKind = 'watch' | 'short'

export interface VideoLink {
  id: string
  techniqueCode: string
  /** canonical https://www.youtube.com/watch?v=ID or https://www.youtube.com/shorts/ID */
  url: string
  videoId: string
  kind: VideoKind
  title: string | null
  createdAt: string
}

export interface SystemNode {
  id: string
  /** seeded technique code, or null for a pure position node */
  techniqueCode: string | null
  label: string
}

export interface SystemEdge {
  id: string
  fromNodeId: string
  toNodeId: string
  label: string | null
}

export interface BjjSystem {
  id: string
  name: string
  description: string | null
  isStarter: boolean
  nodes: SystemNode[]
  edges: SystemEdge[]
}

/** All three default to OFF and reset to OFF every time the share sheet opens. */
export interface ShareOptions {
  includeNotes: boolean
  includeDiary: boolean
  includeVideos: boolean
  /** diary entries the user picked for THIS share. Starts empty; only picked entries are shared. */
  pickedDiaryEntryIds: string[]
}

export const DEFAULT_SHARE_OPTIONS: Readonly<ShareOptions> = Object.freeze({
  includeNotes: false,
  includeDiary: false,
  includeVideos: false,
  pickedDiaryEntryIds: Object.freeze([]) as unknown as string[],
})

export interface SystemLink {
  systemName: string
  from: string | null
  to: string | null
}

/** Share snapshot. Personal fields exist only if that share's toggle was on. */
export interface SharedTechniquePayload {
  technique: { code: string; name: string; category: string; belt: string | null }
  tags: string[]
  systemLinks: SystemLink[]
  notes?: string
  diary?: { entryDate: string; body: string }[]
  videos?: { videoId: string; kind: VideoKind }[]
}

export interface DrillLite {
  techniqueName: string
  category: string
  drilledAt: string
}

export interface CompetencyLite {
  techniqueCode: string
  state: CompetencyState
}

export interface TopArea {
  key: string
  /** e.g. 'Half guard sweeps' or 'Half guard' (rolled up) */
  label: string
  /** drills logged in the last 30 days */
  drillCount: number
  techniqueCodes: string[]
  /** most common competency label among rated techniques in the area, or null if none rated */
  ratedWord: string | null
  /** exact UI sentence (Quinn 3.4) */
  line: string
}

export type TopAreasResult =
  | { status: 'empty' }
  /** below Quinn 3.4 minimum (3 drills, 2 days, 2 techniques in 30 days) */
  | { status: 'not_enough'; drillCount: number }
  /** minimum met but no area has 2+ logged drills */
  | { status: 'no_area'; drillCount: number }
  | { status: 'ready'; areas: TopArea[] }

/** Public technique page data (no account, no user data). */
export interface PublicTechnique {
  technique: { code: string; name: string; category: string; belt: string | null }
  tags: string[]
  systemLinks: SystemLink[]
}
