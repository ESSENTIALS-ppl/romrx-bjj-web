// Real adapter: Supabase tables from migration 20261214170000_bjj_technique_library.sql.
// Used ONLY when the flag is on AND VITE_BJJ_TECHNIQUE_DATA='supabase' AND the backend is not prod
// (or VITE_BJJ_TECHNIQUE_ALLOW_PROD='on' after the migration is applied with Jim's yes). See flag.ts.
// Never selects techniques.notes.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { NewSystemInput, TechniqueRepo } from './repo'
import { DIARY_MAX, NOTE_MAX, TAG_LABEL_MAX, cleanText, isYmd, sortDiary } from './repo'
import type { BjjSystem, CompetencyLite, CompetencyState, DiaryEntry, Tag, TagKind, TechniqueNote, TechniqueSummary, VideoLink, VideoKind } from './types'
import { VideoUrlError, parseYouTubeUrl } from './youtube'
import { systemLinksFor } from './share'
import { displayName, isNewTechnique } from './content'
import { normalizeJudoName } from '../judoNames'
import { slugify } from './systemContent'

type Row = Record<string, unknown>
const s = (v: unknown) => (v == null ? '' : String(v))

function fail(error: { message: string; code?: string } | null): void {
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
}

export function createSupabaseRepo(sb: SupabaseClient): TechniqueRepo {
  const userId = async (): Promise<string> => {
    const { data, error } = await sb.auth.getUser()
    if (error || !data.user) throw new Error('not_signed_in')
    return data.user.id
  }
  let techCache: { id: string; code: string; name: string; category: string; belt: string | null; ruleset: 'gi' | 'nogi' | 'both' }[] | null = null
  const techs = async () => {
    if (techCache) return techCache
    const { data, error } = await sb.from('techniques').select('id, code, name, category, belt, ruleset').eq('sport', 'bjj')
    fail(error)
    techCache = (data ?? []) as typeof techCache & object
    return techCache
  }
  const tech = async (code: string) => {
    const t = (await techs()).find(x => x.code === code)
    if (!t) throw new Error('unknown_technique')
    return t
  }
  const toTag = (r: Row): Tag => ({ id: s(r.id), slug: s(r.slug), label: s(r.label), kind: s(r.kind) as TagKind, isSystem: r.user_id == null })
  const toEntry = (r: Row): DiaryEntry => ({ id: s(r.id), techniqueCode: s(r.technique_code), techniqueName: normalizeJudoName(s(r.technique_name)), entryDate: s(r.entry_date), body: s(r.body), createdAt: s(r.created_at), updatedAt: s(r.updated_at) })
  const toVideo = (r: Row): VideoLink => ({ id: s(r.id), techniqueCode: s(r.technique_code), url: s(r.url), videoId: s(r.video_id), kind: s(r.kind) as VideoKind, title: r.title == null ? null : s(r.title), createdAt: s(r.created_at) })

  const loadSystems = async (): Promise<BjjSystem[]> => {
    const [{ data: sys, error: e1 }, { data: nodes, error: e2 }, { data: edges, error: e3 }] = await Promise.all([
      sb.from('bjj_systems').select('id, user_id, name, description').order('created_at'),
      sb.from('bjj_system_nodes').select('id, system_id, technique_code, label, sort').order('sort'),
      sb.from('bjj_system_edges').select('id, system_id, from_node_id, to_node_id, label'),
    ])
    fail(e1); fail(e2); fail(e3)
    return (sys ?? []).map((x: Row) => ({
      id: s(x.id), name: s(x.name), description: x.description == null ? null : s(x.description), isStarter: x.user_id == null,
      nodes: (nodes ?? []).filter((n: Row) => n.system_id === x.id).map((n: Row) => ({ id: s(n.id), techniqueCode: n.technique_code == null ? null : s(n.technique_code), label: normalizeJudoName(s(n.label)) })),
      edges: (edges ?? []).filter((e: Row) => e.system_id === x.id).map((e: Row) => ({ id: s(e.id), fromNodeId: s(e.from_node_id), toNodeId: s(e.to_node_id), label: e.label == null ? null : s(e.label) })),
    }))
  }

  return {
    mode: 'supabase',
    async listTechniques(): Promise<TechniqueSummary[]> {
      const [list, links] = await Promise.all([techs(), sb.from('bjj_technique_tags').select('technique_code, tag_id')])
      fail(links.error)
      const byCode = new Map<string, string[]>()
      for (const l of (links.data ?? []) as Row[]) byCode.set(s(l.technique_code), [...(byCode.get(s(l.technique_code)) ?? []), s(l.tag_id)])
      return list.map(t => ({ id: t.id, code: t.code, name: displayName(t.code, t.name), category: t.category, belt: t.belt, ruleset: t.ruleset, tagIds: byCode.get(t.code) ?? [], isNew: isNewTechnique(t.code) }))
    },
    async listTags() {
      const { data, error } = await sb.from('bjj_tags').select('id, user_id, slug, label, kind').order('sort').order('label')
      fail(error)
      return ((data ?? []) as Row[]).map(toTag)
    },
    async createTag(label) {
      const user_id = await userId()
      const clean = cleanText(label, TAG_LABEL_MAX)
      const { data, error } = await sb.from('bjj_tags').insert({ user_id, label: clean, slug: slugify(clean), kind: 'custom' }).select('id, user_id, slug, label, kind').single()
      fail(error)
      return toTag(data as Row)
    },
    async deleteTag(tagId) {
      const { error } = await sb.from('bjj_tags').delete().eq('id', tagId).not('user_id', 'is', null)
      fail(error)
    },
    async setMyTechniqueTags(code, tagIds) {
      const user_id = await userId()
      const t = await tech(code)
      const del = await sb.from('bjj_technique_tags').delete().eq('user_id', user_id).eq('technique_code', code)
      fail(del.error)
      if (tagIds.length) {
        const ins = await sb.from('bjj_technique_tags').insert(tagIds.map(tag_id => ({ user_id, tag_id, technique_id: t.id, technique_code: code })))
        fail(ins.error)
      }
    },
    async getNote(code) {
      const { data, error } = await sb.from('bjj_technique_notes').select('technique_code, body, updated_at').eq('technique_code', code).maybeSingle()
      fail(error)
      return data ? { techniqueCode: s(data.technique_code), body: s(data.body), updatedAt: s(data.updated_at) } : null
    },
    async saveNote(code, body): Promise<TechniqueNote> {
      const user_id = await userId()
      const t = await tech(code)
      const { data, error } = await sb.from('bjj_technique_notes')
        .upsert({ user_id, technique_id: t.id, technique_code: code, body: cleanText(body, NOTE_MAX) }, { onConflict: 'user_id,technique_code' })
        .select('technique_code, body, updated_at').single()
      fail(error)
      return { techniqueCode: s(data!.technique_code), body: s(data!.body), updatedAt: s(data!.updated_at) }
    },
    async listDiary(code) {
      const { data, error } = await sb.from('bjj_technique_diary_entries').select('*').eq('technique_code', code)
        .order('entry_date', { ascending: false }).order('created_at', { ascending: false })
      fail(error)
      return sortDiary(((data ?? []) as Row[]).map(toEntry))
    },
    async addDiaryEntry(code, input) {
      if (!isYmd(input.entryDate)) throw new Error('bad_date')
      const user_id = await userId()
      const t = await tech(code)
      const { data, error } = await sb.from('bjj_technique_diary_entries')
        .insert({ user_id, technique_id: t.id, technique_code: code, technique_name: t.name, entry_date: input.entryDate, body: cleanText(input.body, DIARY_MAX) })
        .select('*').single()
      fail(error)
      return toEntry(data as Row)
    },
    async updateDiaryEntry(id, body) {
      const { data, error } = await sb.from('bjj_technique_diary_entries').update({ body: cleanText(body, DIARY_MAX) }).eq('id', id).select('*').single()
      fail(error)
      return toEntry(data as Row)
    },
    async deleteNote(code) {
      const { error } = await sb.from('bjj_technique_notes').delete().eq('technique_code', code)
      fail(error)
    },
    async deleteDiaryEntry(id) {
      const { error } = await sb.from('bjj_technique_diary_entries').delete().eq('id', id)
      fail(error)
    },
    async listVideos(code) {
      const { data, error } = await sb.from('bjj_technique_videos').select('*').eq('technique_code', code).order('created_at', { ascending: false })
      fail(error)
      return ((data ?? []) as Row[]).map(toVideo)
    },
    async addVideo(code, url, title) {
      const p = parseYouTubeUrl(url)
      if (!p.ok) throw new VideoUrlError(p.reason)
      const user_id = await userId()
      const t = await tech(code)
      const { data, error } = await sb.from('bjj_technique_videos')
        .insert({ user_id, technique_id: t.id, technique_code: code, url: p.canonicalUrl, video_id: p.videoId, kind: p.kind, title: title?.trim() ? title.trim().slice(0, 120) : null })
        .select('*').single()
      if (error && error.code === '23505') throw new VideoUrlError('duplicate')
      if (error && error.code === '23514') throw new VideoUrlError('not_youtube')
      fail(error)
      return toVideo(data as Row)
    },
    async removeVideo(id) {
      const { error } = await sb.from('bjj_technique_videos').delete().eq('id', id)
      fail(error)
    },
    listSystems: loadSystems,
    async createSystem(input: NewSystemInput) {
      const user_id = await userId()
      if (input.nodes.length < 2) throw new Error('need_two_nodes')
      const list = await techs()
      const { data: sys, error } = await sb.from('bjj_systems').insert({ user_id, name: cleanText(input.name, 80), description: input.description?.trim() || null }).select('id').single()
      fail(error)
      const sid = s(sys!.id)
      const { data: nodes, error: e2 } = await sb.from('bjj_system_nodes').insert(input.nodes.map((n, i) => ({
        system_id: sid, user_id, sort: i, label: cleanText(n.label, 80), technique_code: n.techniqueCode,
        technique_id: n.techniqueCode ? list.find(t => t.code === n.techniqueCode)?.id ?? null : null,
      }))).select('id, sort').order('sort')
      fail(e2)
      const ids = ((nodes ?? []) as Row[]).sort((a, b) => Number(a.sort) - Number(b.sort)).map(n => s(n.id))
      if (ids.length > 1) {
        const { error: e3 } = await sb.from('bjj_system_edges').insert(ids.slice(1).map((to, i) => ({ system_id: sid, user_id, from_node_id: ids[i], to_node_id: to })))
        fail(e3)
      }
      return (await loadSystems()).find(x => x.id === sid)!
    },
    async updateSystem(id, input: NewSystemInput) {
      const user_id = await userId()
      if (input.nodes.length < 2) throw new Error('need_two_nodes')
      const list = await techs()
      const { data: own, error: e0 } = await sb.from('bjj_systems').update({ name: cleanText(input.name, 80), description: input.description?.trim() || null })
        .eq('id', id).eq('user_id', user_id).select('id')
      fail(e0)
      if (!own || own.length === 0) throw new Error('read_only')
      const del = await sb.from('bjj_system_nodes').delete().eq('system_id', id).eq('user_id', user_id)
      fail(del.error)
      const { data: nodes, error: e2 } = await sb.from('bjj_system_nodes').insert(input.nodes.map((n, i) => ({
        system_id: id, user_id, sort: i, label: cleanText(n.label, 80), technique_code: n.techniqueCode,
        technique_id: n.techniqueCode ? list.find(t => t.code === n.techniqueCode)?.id ?? null : null,
      }))).select('id, sort')
      fail(e2)
      const ids = ((nodes ?? []) as Row[]).sort((a, b) => Number(a.sort) - Number(b.sort)).map(n => s(n.id))
      const { error: e3 } = await sb.from('bjj_system_edges').insert(ids.slice(1).map((to, i) => ({ system_id: id, user_id, from_node_id: ids[i], to_node_id: to })))
      fail(e3)
      return (await loadSystems()).find(x => x.id === id)!
    },
    async deleteSystem(id) {
      const { error } = await sb.from('bjj_systems').delete().eq('id', id).not('user_id', 'is', null)
      fail(error)
    },
    async listDrills() {
      const { data, error } = await sb.from('drill_sessions').select('technique_name, category, drilled_at').eq('sport', 'bjj').order('drilled_at', { ascending: false }).limit(1000)
      fail(error)
      return ((data ?? []) as Row[]).map(r => ({ techniqueName: normalizeJudoName(s(r.technique_name)), category: s(r.category), drilledAt: s(r.drilled_at) }))
    },
    async logDrill(code, notes) {
      const user_id = await userId()
      const t = await tech(code)
      const row = { user_id, technique_name: t.name, category: t.category, notes: notes?.trim() || null, sport: 'bjj', drilled_at: new Date().toISOString() }
      const { error } = await sb.from('drill_sessions').insert(row)
      fail(error)
      return { techniqueName: t.name, category: t.category, drilledAt: row.drilled_at }
    },
    async listCompetency(): Promise<CompetencyLite[]> {
      const [list, { data, error }] = await Promise.all([techs(), sb.from('user_technique_competency').select('technique_id, state')])
      fail(error)
      const byId = new Map(list.map(t => [t.id, t.code]))
      return ((data ?? []) as Row[]).filter(r => byId.has(s(r.technique_id))).map(r => ({ techniqueCode: byId.get(s(r.technique_id))!, state: s(r.state) as CompetencyState }))
    },
    async getPublicTechnique(code) {
      const t = (await techs()).find(x => x.code === code)
      if (!t) return null
      const [{ data: links, error }, systems] = await Promise.all([
        sb.from('bjj_technique_tags').select('tag_id, bjj_tags(label)').eq('technique_code', code).is('user_id', null),
        loadSystems(),
      ])
      fail(error)
      const tags = ((links ?? []) as Row[]).map(l => s((l.bjj_tags as Row | null)?.label)).filter(Boolean)
      return { technique: { code, name: displayName(code, t.name), category: t.category, belt: t.belt }, tags, systemLinks: systemLinksFor(code, systems.filter(x => x.isStarter)) }
    },
  }
}
