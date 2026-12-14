// API-level E2E against the LOCAL Supabase stack with the draft migration applied.
// Uses the app's real data adapter (createSupabaseRepo) as user A, plus supabase-js and raw REST as user B and anon.
// IDs in comments map to REID-E2E-v1.md checks.
import { test, expect } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pg from 'pg'
import { E, SUPA_URL, ANON, USERS } from './env'
import { createSupabaseRepo } from '../src/lib/bjjTechnique/supabaseRepo'
import { parseYouTubeUrl, VideoUrlError } from '../src/lib/bjjTechnique/youtube'
import { buildSharePayload, composeShareText, freshShareOptions, publicTechniqueUrl } from '../src/lib/bjjTechnique/share'
import { filterByTagsAnd } from '../src/lib/bjjTechnique/repo'

const CODE = 'WS8'
const CODE2 = 'WX4'
const client = () => createClient(SUPA_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } })
async function signIn(u: { email: string; password: string }): Promise<{ sb: SupabaseClient; jwt: string }> {
  const sb = client()
  const { data, error } = await sb.auth.signInWithPassword(u)
  if (error || !data.session) throw new Error('local sign-in failed')
  return { sb, jwt: data.session.access_token }
}
const rest = (path: string, jwt: string | null, init: RequestInit = {}) =>
  fetch(SUPA_URL + '/rest/v1/' + path, { ...init, headers: { apikey: ANON, Authorization: 'Bearer ' + (jwt ?? ANON), 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers as Record<string, string> ?? {}) } })
const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}
const clean = async () => {
  await db("delete from public.bjj_technique_diary_entries where user_id = any($1); delete from public.bjj_technique_notes where user_id = any($1); delete from public.bjj_technique_videos where user_id = any($1); delete from public.bjj_tags where user_id = any($1); delete from public.bjj_systems where user_id = any($1)".split('; ').join(';'), [[USERS.A.id, USERS.B.id]]).catch(async () => {
    for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_tags', 'bjj_systems']) await db('delete from public.' + t + ' where user_id = any($1)', [[USERS.A.id, USERS.B.id]])
  })
}

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => { await clean() })

test('API-01 target is the local stack, never prod', async () => {
  expect(new URL(SUPA_URL).hostname).toBe('127.0.0.1')
  const r = await db<{ n: number }>("select count(*)::int n from public.bjj_systems where user_id is null")
  expect(r[0].n).toBe(5)
})

test('API-02 diary add, edit (keeps entry_date, bumps updated_at), delete, newest first [E-01..E-03, E-08, E-38]', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  const e1 = await repo.addDiaryEntry(CODE, { entryDate: '2026-12-01', body: 'API diary one' })
  const e2 = await repo.addDiaryEntry(CODE, { entryDate: '2026-12-10', body: 'API diary two' })
  const e3 = await repo.addDiaryEntry(CODE, { entryDate: '2026-12-05', body: 'API diary three' })
  let list = await repo.listDiary(CODE)
  expect(list.map(e => e.body)).toEqual(['API diary two', 'API diary three', 'API diary one'])
  await new Promise(r => setTimeout(r, 1100))
  const edited = await repo.updateDiaryEntry(e1.id, 'API diary one, edited')
  expect(edited.entryDate).toBe('2026-12-01')
  expect(edited.body).toBe('API diary one, edited')
  expect(new Date(edited.updatedAt).getTime()).toBeGreaterThan(new Date(edited.createdAt).getTime())
  await repo.deleteDiaryEntry(e3.id)
  list = await repo.listDiary(CODE)
  expect(list.map(e => e.id)).toEqual([e2.id, e1.id])
  const row = await db<{ user_id: string; technique_code: string }>('select user_id, technique_code from public.bjj_technique_diary_entries where id = $1', [e1.id])
  expect(row[0]).toEqual({ user_id: USERS.A.id, technique_code: CODE })
  expect(await repo.listDiary(CODE2)).toEqual([]) // E-04: entries stay on their own technique
})

test('API-03 diary survives sign-out, sign-in and a second client (device) [E-05..E-07 at API level]', async () => {
  const one = await signIn(USERS.A)
  const before = await createSupabaseRepo(one.sb).listDiary(CODE)
  expect(before.length).toBe(2)
  await one.sb.auth.signOut()
  const two = await signIn(USERS.A)
  const after = await createSupabaseRepo(two.sb).listDiary(CODE)
  expect(after.map(e => [e.id, e.body, e.entryDate])).toEqual(before.map(e => [e.id, e.body, e.entryDate]))
})

test('API-04 personal note is a separate store from the diary: save, edit, read [E-09]', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  await repo.saveNote(CODE, 'API note v1')
  const n2 = await repo.saveNote(CODE, 'API note v2')
  expect(n2.body).toBe('API note v2')
  expect((await repo.getNote(CODE))?.body).toBe('API note v2')
  const cnt = await db<{ n: number }>('select count(*)::int n from public.bjj_technique_notes where user_id = $1', [USERS.A.id])
  expect(cnt[0].n).toBe(1)
  expect((await repo.listDiary(CODE)).some(e => e.body.includes('API note'))).toBe(false)
})

test('API-05 YouTube links: youtube.com and youtu.be accepted, http stored as https, duplicates refused [E-10..E-12]', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  const v1 = await repo.addVideo(CODE, 'https://www.youtube.com/watch?v=TESTVIDEO01')
  const v2 = await repo.addVideo(CODE, 'https://youtu.be/TESTVIDEO02')
  const v3 = await repo.addVideo(CODE, 'http://youtube.com/watch?v=TESTVIDEO03')
  expect(v1.url).toBe('https://www.youtube.com/watch?v=TESTVIDEO01')
  expect(v2.videoId).toBe('TESTVIDEO02')
  expect(v3.url.startsWith('https://')).toBe(true)
  await expect(repo.addVideo(CODE, 'https://youtu.be/TESTVIDEO01')).rejects.toMatchObject({ reason: 'duplicate' })
  expect((await repo.listVideos(CODE)).length).toBe(3)
})

const BAD = ['https://vimeo.com/123456789', 'https://www.instagram.com/p/TESTVIDEO01/', 'https://youtube.com.evil.example/watch?v=TESTVIDEO04',
  'https://www.youtube.com.evil.example/watch?v=TESTVIDEO04', 'https://youtu.be.evil.example/TESTVIDEO04', 'https://evil.example/youtube.com/watch?v=TESTVIDEO04',
  'https://www.youtube.com@evil.example/watch?v=TESTVIDEO04', 'https://notyoutube.com/watch?v=TESTVIDEO04', 'javascript:alert(1)', 'not a link', '', 'https://www.youtube.com:8443/watch?v=TESTVIDEO04']

test('API-06 non-YouTube and lookalike links rejected by the app validator [E-13, E-15, E-17, E-19]', async () => {
  for (const u of BAD) expect(parseYouTubeUrl(u).ok, u).toBe(false)
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  for (const u of BAD) await expect(repo.addVideo(CODE, u), u).rejects.toBeInstanceOf(VideoUrlError)
})

test('API-07 the DB CHECK rejects bad hosts even when the app validator is bypassed (raw REST as A) [E-14, E-16, E-18, E-19]', async () => {
  const { jwt } = await signIn(USERS.A)
  const raw = ['http://www.youtube.com/watch?v=TESTVIDEO05', 'https://youtube.com.evil.example/watch?v=TESTVIDEO05', 'https://youtu.be.evil.example/TESTVIDEO05',
    'https://vimeo.com/TESTVIDEO05', 'javascript:alert(1)//TESTVIDEO05', 'https://www.youtube.com/watch?v=TESTVIDEO05&x=1', '']
  for (const url of raw) {
    const r = await rest('bjj_technique_videos', jwt, { method: 'POST', body: JSON.stringify({ user_id: USERS.A.id, technique_code: CODE, url, video_id: 'TESTVIDEO05', kind: 'watch' }) })
    expect(r.status, url).toBe(400)
    expect((await r.json()).code, url).toBe('23514')
  }
})

test('API-08 tags: system tags read-only, private tag create, assign, AND filter, remove [E-20..E-22]', async () => {
  const { sb, jwt } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  const tags = await repo.listTags()
  const sys = tags.filter(t => t.isSystem)
  const seeded = (await db<{ n: number }>('select count(*)::int n from public.bjj_tags where user_id is null'))[0].n
  expect(seeded).toBeGreaterThanOrEqual(27) // 28 since integration added belt-all
  expect(sys.length).toBe(seeded)
  const mine = await repo.createTag('API private tag')
  expect(mine.isSystem).toBe(false)
  await repo.setMyTechniqueTags(CODE, [mine.id])
  const techs = await repo.listTechniques()
  const halfGuard = sys.find(t => t.slug === 'position-half-guard')!
  const sweep = sys.find(t => t.slug === 'type-sweep')!
  const and2 = filterByTagsAnd(techs, [halfGuard.id, sweep.id], '')
  expect(and2.length).toBeGreaterThan(0)
  expect(and2.every(t => t.tagIds.includes(halfGuard.id) && t.tagIds.includes(sweep.id))).toBe(true)
  const and3 = filterByTagsAnd(techs, [halfGuard.id, sweep.id, mine.id], '')
  expect(and3.map(t => t.code)).toEqual([CODE])
  // system tags cannot be edited or attached as "mine"
  const upd = await rest('bjj_tags?id=eq.' + halfGuard.id, jwt, { method: 'PATCH', body: JSON.stringify({ label: 'x' }) })
  expect(await upd.json()).toEqual([])
  await expect(repo.setMyTechniqueTags(CODE2, [halfGuard.id])).rejects.toThrow()
  await repo.setMyTechniqueTags(CODE, [])
  expect((await repo.listTechniques()).find(t => t.code === CODE)!.tagIds.includes(mine.id)).toBe(false)
  expect((await repo.listTechniques()).find(t => t.code === CODE)).toBeTruthy() // technique stays
})

test('API-09 Systems: 5 read-only starters, own System create and delete, links resolve [E-23..E-25, E-34]', async () => {
  const { sb, jwt } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  let systems = await repo.listSystems()
  const starters = systems.filter(s => s.isStarter)
  expect(starters.length).toBe(5)
  expect(starters.reduce((n, s) => n + s.edges.length, 0)).toBe(43)
  const own = await repo.createSystem({ name: 'API chain', nodes: [{ techniqueCode: CODE, label: 'Old school sweep' }, { techniqueCode: 'WE1', label: 'Upa escape' }, { techniqueCode: null, label: 'Top position' }] })
  expect(own.isStarter).toBe(false)
  expect(own.nodes.length).toBe(3)
  expect(own.edges.length).toBe(2)
  const del = await rest('bjj_systems?id=eq.' + starters[0].id, jwt, { method: 'DELETE' })
  expect(await del.json()).toEqual([])
  await repo.deleteSystem(starters[0].id)
  systems = await repo.listSystems()
  expect(systems.filter(s => s.isStarter).length).toBe(5)
  const ownId = own.id
  await repo.deleteSystem(ownId)
  expect((await repo.listSystems()).some(s => s.id === ownId)).toBe(false)
  await repo.createSystem({ name: 'API chain keep', nodes: [{ techniqueCode: CODE, label: 'a' }, { techniqueCode: CODE2, label: 'b' }] })
})

test('API-10 share: notes, diary and video links excluded by default, included only per opt-in [E-26..E-28]', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  const [techs, tags, systems, note, diary, videos] = await Promise.all([repo.listTechniques(), repo.listTags(), repo.listSystems(), repo.getNote(CODE), repo.listDiary(CODE), repo.listVideos(CODE)])
  const technique = techs.find(t => t.code === CODE)!
  const opts = freshShareOptions()
  expect(opts).toEqual({ includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] })
  const url = publicTechniqueUrl(CODE, 'http://127.0.0.1:5179')
  const off = composeShareText(buildSharePayload({ technique, tags, systems, options: opts, note, diary, videos }), url)
  expect(off).not.toContain('API note')
  expect(off).not.toContain('API diary')
  expect(off).not.toContain('TESTVIDEO')
  expect(off).not.toContain(USERS.A.id)
  expect(off).not.toContain('example.test')
  // E-27b: diary ON with none picked shares no diary text
  const nonePicked = composeShareText(buildSharePayload({ technique, tags, systems, options: { ...opts, includeDiary: true }, note, diary, videos }), url)
  expect(nonePicked).not.toContain('API diary')
  // E-27c: only picked entries are shared
  const two = diary.find(d => d.body.includes('API diary two'))!
  expect(diary.length).toBeGreaterThan(1)
  const onlyDiary = composeShareText(buildSharePayload({ technique, tags, systems, options: { ...opts, includeDiary: true, pickedDiaryEntryIds: [two.id] }, note, diary, videos }), url)
  expect(onlyDiary).toContain('API diary two')
  for (const d of diary.filter(d => d.id !== two.id)) expect(onlyDiary).not.toContain(d.body)
  // picks are ignored when the diary toggle is off
  expect(composeShareText(buildSharePayload({ technique, tags, systems, options: { ...opts, pickedDiaryEntryIds: [two.id] }, note, diary, videos }), url)).not.toContain('API diary')
  expect(onlyDiary).not.toContain('API note')
  expect(onlyDiary).not.toContain('TESTVIDEO')
  const all = composeShareText(buildSharePayload({ technique, tags, systems, options: { includeNotes: true, includeDiary: true, includeVideos: true, pickedDiaryEntryIds: diary.map(d => d.id) }, note, diary, videos }), url)
  expect(all).toContain('API note v2')
  expect(all).toContain('TESTVIDEO01')
  expect(freshShareOptions()).toEqual({ includeNotes: false, includeDiary: false, includeVideos: false, pickedDiaryEntryIds: [] })
  expect(url).toBe('http://127.0.0.1:5179/technique/' + CODE)
  const pub = await createSupabaseRepo(client()).getPublicTechnique(CODE) // anon, public page data
  expect(JSON.stringify(pub)).not.toMatch(/API note|API diary|TESTVIDEO|example\.test/)
})

const PERSONAL = ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_technique_tags', 'bjj_tags', 'bjj_systems', 'bjj_system_nodes', 'bjj_system_edges']

test('API-11 user B gets 0 of A rows through supabase-js and raw REST; cannot update, delete or forge [E-29..E-36]', async () => {
  const a = await signIn(USERS.A)
  const aCounts: Record<string, number> = {}
  for (const t of PERSONAL) {
    const { data, error } = await a.sb.from(t).select('id').eq('user_id', USERS.A.id)
    expect(error).toBeNull()
    aCounts[t] = data!.length
  }
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_tags', 'bjj_systems', 'bjj_system_nodes', 'bjj_system_edges']) expect(aCounts[t], 'A has rows in ' + t).toBeGreaterThan(0)
  const b = await signIn(USERS.B)
  for (const t of PERSONAL) {
    const js = await b.sb.from(t).select('*').eq('user_id', USERS.A.id)
    expect(js.error).toBeNull()
    expect(js.data, 'supabase-js ' + t).toEqual([])
    const r = await rest(t + '?user_id=eq.' + USERS.A.id + '&select=*', b.jwt)
    expect(r.status).toBe(200)
    expect(await r.json(), 'REST ' + t).toEqual([])
    const all = await rest(t + '?select=user_id', b.jwt)
    expect(((await all.json()) as { user_id: string | null }[]).filter(x => x.user_id === USERS.A.id), 'REST unfiltered ' + t).toEqual([])
    const upd = await rest(t + '?user_id=eq.' + USERS.A.id, b.jwt, { method: 'PATCH', body: JSON.stringify(t.includes('edges') || t.includes('technique_tags') ? { user_id: USERS.A.id } : t === 'bjj_technique_videos' ? { title: 'x' } : t.includes('nodes') || t === 'bjj_tags' ? { label: 'x' } : t === 'bjj_systems' ? { name: 'x' } : { body: 'hacked' }) })
    expect(await upd.json(), 'PATCH ' + t).toEqual([])
    const del = await rest(t + '?user_id=eq.' + USERS.A.id, b.jwt, { method: 'DELETE' })
    expect(await del.json(), 'DELETE ' + t).toEqual([])
  }
  const forged: [string, object][] = [
    ['bjj_technique_diary_entries', { user_id: USERS.A.id, technique_code: CODE, technique_name: 'x', body: 'forged' }],
    ['bjj_technique_notes', { user_id: USERS.A.id, technique_code: CODE2, body: 'forged' }],
    ['bjj_technique_videos', { user_id: USERS.A.id, technique_code: CODE, url: 'https://youtu.be/TESTVIDEO09', video_id: 'TESTVIDEO09', kind: 'watch' }],
    ['bjj_tags', { user_id: USERS.A.id, slug: 'forged', label: 'forged', kind: 'custom' }],
    ['bjj_systems', { user_id: USERS.A.id, name: 'forged' }],
  ]
  for (const [t, body] of forged) {
    const r = await rest(t, b.jwt, { method: 'POST', body: JSON.stringify(body) })
    expect(r.status, 'forged insert ' + t).toBe(403)
  }
  for (const t of PERSONAL) {
    const { data } = await a.sb.from(t).select('id').eq('user_id', USERS.A.id)
    expect(data!.length, 'A rows unchanged in ' + t).toBe(aCounts[t])
  }
})

test('API-12 anon (no user JWT) is denied personal tables, reads only starters [E-37]', async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos']) {
    const r = await rest(t + '?select=*', null)
    expect([401, 403], t).toContain(r.status)
  }
  for (const t of ['bjj_tags', 'bjj_systems', 'bjj_system_nodes', 'bjj_system_edges', 'bjj_technique_tags']) {
    const r = await rest(t + '?select=user_id', null)
    expect(r.status).toBe(200)
    expect(((await r.json()) as { user_id: string | null }[]).every(x => x.user_id === null), t).toBe(true)
  }
  const w = await rest('bjj_tags', null, { method: 'POST', body: JSON.stringify({ slug: 'anon', label: 'anon', kind: 'position' }) })
  expect([401, 403]).toContain(w.status)
})

test('API-13 deleting competency, a retest (assessment), drills, game plans or a seed technique leaves diary and notes intact [E-40, E-41]', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  await repo.addDiaryEntry(CODE2, { entryDate: '2026-12-14', body: 'API diary on second technique' })
  const count = async () => (await db<{ d: number; n: number; v: number }>('select (select count(*) from public.bjj_technique_diary_entries where user_id=$1)::int d, (select count(*) from public.bjj_technique_notes where user_id=$1)::int n, (select count(*) from public.bjj_technique_videos where user_id=$1)::int v', [USERS.A.id]))[0]
  const before = await count()
  expect(before.d).toBe(3)
  // as A through the API where the app allows it
  const tech = (await db<{ id: string }>("select id from public.techniques where code = $1", [CODE]))[0]
  const ins = await sb.from('user_technique_competency').upsert({ user_id: USERS.A.id, technique_id: tech.id, state: 'drilled' }, { onConflict: 'user_id,technique_id' }).select('id')
  expect(ins.error).toBeNull()
  const delC = await sb.from('user_technique_competency').delete().eq('user_id', USERS.A.id).select('id')
  expect(delC.error).toBeNull()
  await sb.from('drill_sessions').insert({ user_id: USERS.A.id, technique_name: 'Old School Sweep', sport: 'bjj' })
  await sb.from('drill_sessions').delete().eq('user_id', USERS.A.id)
  await sb.from('game_plans').insert({ user_id: USERS.A.id, name: 'E2E plan', sport: 'bjj' })
  await sb.from('game_plans').delete().eq('user_id', USERS.A.id)
  expect(await count()).toEqual(before)
  // retest record and full reset of assessment history (server side, local DB)
  const retest = (await db<{ id: string }>("insert into public.assessments (user_id, sport, check_kind, hip_er_l) values ($1, 'bjj', 'quick', 40) returning id", [USERS.A.id]))[0]
  await db('delete from public.assessments where id = $1', [retest.id])
  await db('delete from public.user_technique_competency where user_id = $1', [USERS.A.id])
  expect(await count()).toEqual(before)
  // removing a seed technique row (inside a rolled-back transaction) keeps entries with their code
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try {
    await c.query('begin')
    // fixture (rolled back): the local seed gives users eligibility rows, which reference techniques with no cascade
    await c.query('delete from public.technique_eligibility where technique_id in (select id from public.techniques where code = $1)', [CODE])
    await c.query('delete from public.user_technique_competency where technique_id in (select id from public.techniques where code = $1)', [CODE])
    await c.query('delete from public.techniques where code = $1', [CODE])
    const r = await c.query('select count(*)::int n from public.bjj_technique_diary_entries where user_id = $1 and technique_code = $2 and technique_id is null', [USERS.A.id, CODE])
    expect(r.rows[0].n).toBe(2)
    await c.query('rollback')
  } finally { await c.end() }
  expect(await count()).toEqual(before)
})
