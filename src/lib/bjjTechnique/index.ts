// Entry point for UI code. Import from 'src/lib/bjjTechnique' only.
import { supabase, SUPABASE_URL } from '../supabase'
import { isTechniqueLibraryOn, readEnv, techniqueDataMode } from './flag'
import { createMockRepo } from './mockRepo'
import type { TechniqueRepo } from './repo'
import { createSupabaseRepo } from './supabaseRepo'

export * from './types'
export * from './repo'
export * from './youtube'
export * from './share'
export * from './topAreas'
export { isTechniqueLibraryOn, techniqueDataMode, FLAG_NAME } from './flag'
export { DISPLAY_NAMES, LEG_LOCK_CODES, LEG_LOCK_NOTE, POSITIONS, TYPES, TAGS_BY_CODE, NEW_TECHNIQUE_CODES, displayName, capitalize, isNewTechnique, noteTagFor } from './content'
export { MOCK_STORAGE_KEY, createMockRepo } from './mockRepo'

let repo: TechniqueRepo | null = null

/** null when the flag is off. Mock unless a real non-prod backend is configured (see flag.ts). */
export function getTechniqueRepo(): TechniqueRepo | null {
  const env = readEnv()
  if (!isTechniqueLibraryOn(env)) return null
  if (!repo) repo = techniqueDataMode(env, SUPABASE_URL) === 'supabase' ? createSupabaseRepo(supabase) : createMockRepo()
  return repo
}

let demoRepo: TechniqueRepo | null = null

/** Public demo always uses local sample data, even when the signed-in library uses Supabase. */
export function getTechniqueDemoRepo(): TechniqueRepo | null {
  if (!isTechniqueLibraryOn(readEnv())) return null
  if (!demoRepo) demoRepo = createMockRepo()
  return demoRepo
}

/** test hook */
export function __resetTechniqueRepo(): void { repo = null; demoRepo = null }
