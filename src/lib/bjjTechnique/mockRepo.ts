// Mock adapter: localStorage when available, else in-memory. Never calls Supabase.
import type { NewSystemInput, TechniqueRepo } from './repo'
import { DIARY_MAX, NOTE_MAX, TAG_LABEL_MAX, cleanText, isYmd, sortDiary } from './repo'
import type { BjjSystem, CompetencyLite, DiaryEntry, DrillLite, PublicTechnique, Tag, TechniqueNote, TechniqueSummary, VideoLink } from './types'
import { CATALOG, MOCK_COMPETENCY, mockDiary, mockDrills, mockNotes } from './mockData'
import { slugify, starterSystems, systemTagIdsFor, systemTags } from './systemContent'
import { VideoUrlError, parseYouTubeUrl } from './youtube'
import { systemLinksFor } from './share'
import { displayName, isNewTechnique } from './content'
import { normalizeJudoName } from '../judoNames'

export const MOCK_STORAGE_KEY = 'romrx.bjjTechnique.mock.v1'

interface MockState {
  notes: TechniqueNote[]
  diary: DiaryEntry[]
  videos: VideoLink[]
  userTags: Tag[]
  userTagLinks: Record<string, string[]>
  userSystems: BjjSystem[]
  loggedDrills?: DrillLite[]
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

function memoryKV(): KV {
  const m = new Map<string, string>()
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) } }
}

function defaultKV(): KV {
  try {
    if (typeof localStorage !== 'undefined') { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage }
  } catch { /* private mode */ }
  return memoryKV()
}

function uid(prefix: string): string {
  return prefix + '-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function createMockRepo(opts: { kv?: KV; now?: () => Date; seed?: boolean } = {}): TechniqueRepo {
  const kv = opts.kv ?? defaultKV()
  const now = opts.now ?? (() => new Date())
  const nameOf = (code: string) => CATALOG.find(c => c.code === code)?.name ?? code
  const load = (): MockState => {
    const raw = kv.getItem(MOCK_STORAGE_KEY)
    if (raw) { try { return JSON.parse(raw) as MockState } catch { /* reset */ } }
    const n = now()
    const s: MockState = opts.seed === false
      ? { notes: [], diary: [], videos: [], userTags: [], userTagLinks: {}, userSystems: [] }
      : { notes: mockNotes(n), diary: mockDiary(n), videos: [], userTags: [], userTagLinks: {}, userSystems: [] }
    kv.setItem(MOCK_STORAGE_KEY, JSON.stringify(s))
    return s
  }
  const save = (s: MockState) => kv.setItem(MOCK_STORAGE_KEY, JSON.stringify(s))
  const known = (code: string) => { if (!CATALOG.some(c => c.code === code)) throw new Error('unknown_technique') }
  const allSystems = (s: MockState) => [...starterSystems(nameOf), ...s.userSystems]

  const repo: TechniqueRepo = {
    mode: 'mock',
    async listTechniques(): Promise<TechniqueSummary[]> {
      const s = load()
      return CATALOG.map(c => ({
        id: null, code: c.code, name: displayName(c.code, c.name), category: c.category, belt: c.belt, ruleset: c.ruleset,
        tagIds: [...systemTagIdsFor(c.code), ...(s.userTagLinks[c.code] ?? [])],
        isNew: isNewTechnique(c.code),
      }))
    },
    async listTags() { return [...systemTags(), ...load().userTags] },
    async createTag(label) {
      const s = load()
      const clean = cleanText(label, TAG_LABEL_MAX)
      const existing = s.userTags.find(t => t.label.toLowerCase() === clean.toLowerCase())
      if (existing) return existing
      const t: Tag = { id: uid('tag'), slug: slugify(clean), label: clean, kind: 'custom', isSystem: false }
      s.userTags.push(t); save(s); return t
    },
    async deleteTag(tagId) {
      const s = load()
      s.userTags = s.userTags.filter(t => t.id !== tagId)
      for (const k of Object.keys(s.userTagLinks)) s.userTagLinks[k] = s.userTagLinks[k].filter(id => id !== tagId)
      save(s)
    },
    async setMyTechniqueTags(code, tagIds) {
      known(code)
      const s = load()
      const mine = new Set(s.userTags.map(t => t.id))
      s.userTagLinks[code] = [...new Set(tagIds.filter(id => mine.has(id)))]
      save(s)
    },
    async getNote(code) { return load().notes.find(n => n.techniqueCode === code) ?? null },
    async saveNote(code, body) {
      known(code)
      const s = load()
      const note: TechniqueNote = { techniqueCode: code, body: cleanText(body, NOTE_MAX), updatedAt: now().toISOString() }
      s.notes = [...s.notes.filter(n => n.techniqueCode !== code), note]; save(s); return note
    },
    async listDiary(code) { return sortDiary(load().diary.filter(d => d.techniqueCode === code).map(d => ({ ...d, techniqueName: normalizeJudoName(d.techniqueName) }))) },
    async addDiaryEntry(code, input) {
      known(code)
      if (!isYmd(input.entryDate)) throw new Error('bad_date')
      const s = load()
      const ts = now().toISOString()
      const e: DiaryEntry = { id: uid('entry'), techniqueCode: code, techniqueName: nameOf(code), entryDate: input.entryDate, body: cleanText(input.body, DIARY_MAX), createdAt: ts, updatedAt: ts }
      s.diary.push(e); save(s); return e
    },
    async updateDiaryEntry(id, body) {
      const s = load()
      const e = s.diary.find(d => d.id === id)
      if (!e) throw new Error('not_found')
      e.body = cleanText(body, DIARY_MAX)
      e.updatedAt = now().toISOString()
      save(s); return { ...e }
    },
    async deleteNote(code) { const s = load(); s.notes = s.notes.filter(n => n.techniqueCode !== code); save(s) },
    async deleteDiaryEntry(id) { const s = load(); s.diary = s.diary.filter(d => d.id !== id); save(s) },
    async listVideos(code) { return load().videos.filter(v => v.techniqueCode === code).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) },
    async addVideo(code, url, title) {
      known(code)
      const p = parseYouTubeUrl(url)
      if (!p.ok) throw new VideoUrlError(p.reason)
      const s = load()
      if (s.videos.some(v => v.techniqueCode === code && v.videoId === p.videoId)) throw new VideoUrlError('duplicate')
      const v: VideoLink = { id: uid('video'), techniqueCode: code, url: p.canonicalUrl, videoId: p.videoId, kind: p.kind, title: title?.trim() ? title.trim().slice(0, 120) : null, createdAt: now().toISOString() }
      s.videos.push(v); save(s); return v
    },
    async removeVideo(id) { const s = load(); s.videos = s.videos.filter(v => v.id !== id); save(s) },
    async listSystems() { return allSystems(load()).map(sys => ({ ...sys, nodes: sys.nodes.map(n => ({ ...n, label: normalizeJudoName(n.label) })) })) },
    async createSystem(input: NewSystemInput) {
      const s = load()
      const name = cleanText(input.name, 80)
      if (input.nodes.length < 2) throw new Error('need_two_nodes')
      for (const n of input.nodes) if (n.techniqueCode) known(n.techniqueCode)
      const id = uid('system')
      const nodes = input.nodes.map((n, i) => ({ id: id + ':n' + i, techniqueCode: n.techniqueCode, label: cleanText(n.label, 80) }))
      const sys: BjjSystem = { id, name, description: input.description?.trim() || null, isStarter: false, nodes, edges: nodes.slice(1).map((n, i) => ({ id: id + ':e' + i, fromNodeId: nodes[i].id, toNodeId: n.id, label: null })) }
      s.userSystems.push(sys); save(s); return sys
    },
    async updateSystem(id, input: NewSystemInput) {
      const s = load()
      const i = s.userSystems.findIndex(x => x.id === id)
      if (i < 0) throw new Error(starterSystems(nameOf).some(x => x.id === id) ? 'read_only' : 'not_found')
      const name = cleanText(input.name, 80)
      if (input.nodes.length < 2) throw new Error('need_two_nodes')
      for (const n of input.nodes) if (n.techniqueCode) known(n.techniqueCode)
      const stamp = Date.now().toString(36)
      const nodes = input.nodes.map((n, k) => ({ id: id + ':n' + stamp + k, techniqueCode: n.techniqueCode, label: cleanText(n.label, 80) }))
      const sys: BjjSystem = { id, name, description: input.description?.trim() || null, isStarter: false, nodes, edges: nodes.slice(1).map((n, k) => ({ id: id + ':e' + stamp + k, fromNodeId: nodes[k].id, toNodeId: n.id, label: null })) }
      s.userSystems[i] = sys; save(s); return sys
    },
    async deleteSystem(id) { const s = load(); s.userSystems = s.userSystems.filter(x => x.id !== id); save(s) },
    async listDrills(): Promise<DrillLite[]> { return [...(load().loggedDrills ?? []), ...(opts.seed === false ? [] : mockDrills(now()))].map(d => ({ ...d, techniqueName: normalizeJudoName(d.techniqueName) })) },
    async logDrill(code) {
      known(code)
      const s = load()
      const c = CATALOG.find(x => x.code === code)!
      const d: DrillLite = { techniqueName: c.name, category: c.category, drilledAt: now().toISOString() }
      s.loggedDrills = [d, ...(s.loggedDrills ?? [])]; save(s); return d
    },
    async listCompetency(): Promise<CompetencyLite[]> { return opts.seed === false ? [] : MOCK_COMPETENCY },
    async getPublicTechnique(code): Promise<PublicTechnique | null> {
      const c = CATALOG.find(x => x.code === code)
      if (!c) return null
      const tags = systemTags().filter(t => systemTagIdsFor(code).includes(t.id)).map(t => t.label)
      return { technique: { code, name: displayName(code, c.name), category: c.category, belt: c.belt }, tags, systemLinks: systemLinksFor(code, starterSystems(nameOf)) }
    },
  }
  return repo
}
