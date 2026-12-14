// Data-access API for the +BJJ Technique Library. UI imports ONLY getTechniqueRepo() from './index'.
import type { BjjSystem, CompetencyLite, DiaryEntry, DrillLite, PublicTechnique, Tag, TechniqueNote, TechniqueSummary, VideoLink } from './types'

export interface NewSystemInput {
  name: string
  description?: string | null
  /** ordered chain of nodes; each edge links node i to node i+1 */
  nodes: { techniqueCode: string | null; label: string }[]
}

export interface TechniqueRepo {
  readonly mode: 'mock' | 'supabase'
  listTechniques(): Promise<TechniqueSummary[]>
  /** system tags plus the current user's private tags */
  listTags(): Promise<Tag[]>
  createTag(label: string): Promise<Tag>
  deleteTag(tagId: string): Promise<void>
  /** replaces the user's own tag links on a technique (system tag links are read-only) */
  setMyTechniqueTags(code: string, tagIds: string[]): Promise<void>

  getNote(code: string): Promise<TechniqueNote | null>
  saveNote(code: string, body: string): Promise<TechniqueNote>
  /** hard delete of the user's own note row, user-initiated only. Diary entries are untouched. */
  deleteNote(code: string): Promise<void>

  /** newest first: entryDate desc, then createdAt desc. Unlimited entries. */
  listDiary(code: string): Promise<DiaryEntry[]>
  addDiaryEntry(code: string, input: { entryDate: string; body: string }): Promise<DiaryEntry>
  /** body only; entryDate is kept; updatedAt bumps */
  updateDiaryEntry(id: string, body: string): Promise<DiaryEntry>
  /** the only delete path besides account erase */
  deleteDiaryEntry(id: string): Promise<void>

  listVideos(code: string): Promise<VideoLink[]>
  /** validates with parseYouTubeUrl; throws VideoUrlError('invalid' | 'not_youtube' | 'duplicate') */
  addVideo(code: string, url: string, title?: string | null): Promise<VideoLink>
  removeVideo(id: string): Promise<void>

  /** starter systems (read-only) plus the user's own */
  listSystems(): Promise<BjjSystem[]>
  createSystem(input: NewSystemInput): Promise<BjjSystem>
  /** own Systems only; starters throw 'read_only'. Replaces name, description and the node chain. */
  updateSystem(id: string, input: NewSystemInput): Promise<BjjSystem>
  deleteSystem(id: string): Promise<void>

  /** existing My Game data (drill_sessions, user_technique_competency) */
  listDrills(): Promise<DrillLite[]>
  listCompetency(): Promise<CompetencyLite[]>
  /** Log a Drill from the library (existing drill_sessions table; mock in preview) */
  logDrill(code: string, notes?: string | null): Promise<DrillLite>

  /** public page data; never includes user data */
  getPublicTechnique(code: string): Promise<PublicTechnique | null>
}

export const DIARY_MAX = 4000
export const NOTE_MAX = 4000
export const TAG_LABEL_MAX = 40

export function sortDiary(entries: DiaryEntry[]): DiaryEntry[] {
  return [...entries].sort((a, b) =>
    a.entryDate < b.entryDate ? 1 : a.entryDate > b.entryDate ? -1 : a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)
}

// Counts the way the DB CHECK does: char_length counts Unicode code points, so an emoji counts as 1 (String.length counts UTF-16 units, so 2).
export const charCount = (s: string): number => Array.from(s).length

export function cleanText(body: string, max: number): string {
  const t = (body ?? '').replace(/\r\n/g, '\n').trim()
  if (!t) throw new Error('empty')
  if (charCount(t) > max) throw new Error('too_long')
  return t
}

export function isYmd(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'))
}

export function filterByTagsAnd(techs: TechniqueSummary[], tagIds: string[], query = ''): TechniqueSummary[] {
  const q = query.trim().toLowerCase()
  return techs.filter(t => tagIds.every(id => t.tagIds.includes(id)) && (!q || t.name.toLowerCase().includes(q) || t.code.toLowerCase() === q))
}
