// LOCAL ONLY. E-47 export and E-46 erase for the 8 +BJJ technique tables.
// Export: runs the REAL export-my-data handler (server branch feat/bjj-technique-erase-export-20261214, copied from the live v11 source
// plus 8 SPECS rows) in Node, with user A's real local JWT and the local anon key: RLS applies, no service role.
// Erase: runs p1_25_complete_account_deletion (draft 20261214170200 applied locally) inside a transaction that is ROLLED BACK.
import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { E, SUPA_URL, ANON, USERS } from './env'

const HANDLER = process.env.E2E_EXPORT_HANDLER || '/workspace/bjj-erase-export-20261214/supabase/functions/export-my-data/handler.ts'
const TABLES = ['bjj_technique_notes', 'bjj_technique_diary_entries', 'bjj_technique_videos', 'bjj_tags', 'bjj_technique_tags', 'bjj_systems', 'bjj_system_nodes', 'bjj_system_edges'] as const
const db = async <T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> => {
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  try { return (await c.query(sql, params)).rows as T[] } finally { await c.end() }
}
const fixtures = (u: string, t: string) => [
  "insert into public.bjj_tags (user_id, slug, label, kind) values ('" + u + "', 'exp-" + t.toLowerCase() + "', 'Exp " + t + "', 'custom') on conflict do nothing",
  "insert into public.bjj_technique_tags (user_id, technique_code, tag_id) select '" + u + "', 'WS8', id from public.bjj_tags where user_id = '" + u + "' and slug = 'exp-" + t.toLowerCase() + "' on conflict do nothing",
  "insert into public.bjj_technique_notes (user_id, technique_code, body) values ('" + u + "', 'WX4', 'export test note " + t + "') on conflict do nothing",
  "insert into public.bjj_technique_diary_entries (user_id, technique_code, technique_name, body) select '" + u + "', 'WX4', 'x', 'export test diary " + t + " ' || g from generate_series(1, 3) g",
  "insert into public.bjj_technique_videos (user_id, technique_code, url, video_id, kind) values ('" + u + "', 'WX4', 'https://youtu.be/EXPORTTST" + t + "1', 'EXPORTTST" + t + "1', 'watch') on conflict do nothing",
  "insert into public.bjj_systems (user_id, name) values ('" + u + "', 'export test " + t + "')",
  "insert into public.bjj_system_nodes (system_id, user_id, technique_code, label, sort) select s.id, '" + u + "', c, c, o from public.bjj_systems s, (values ('WS8', 0), ('WX4', 1)) v(c, o) where s.user_id = '" + u + "' and s.name = 'export test " + t + "'",
  "insert into public.bjj_system_edges (system_id, user_id, from_node_id, to_node_id) select s.id, '" + u + "', (select id from public.bjj_system_nodes where system_id = s.id and sort = 0), (select id from public.bjj_system_nodes where system_id = s.id and sort = 1) from public.bjj_systems s where s.user_id = '" + u + "' and s.name = 'export test " + t + "'",
]
const ids = async (t: string, u: string) => (await db<{ id: string }>('select id::text from public.' + t + ' where user_id = $1 order by id', [u])).map(r => r.id)

test.describe.configure({ mode: 'serial' })
test.beforeAll(async () => {
  for (const t of ['bjj_technique_diary_entries', 'bjj_technique_notes', 'bjj_technique_videos', 'bjj_tags', 'bjj_systems']) await db('delete from public.' + t + ' where user_id = any($1)', [[USERS.A.id, USERS.B.id]])
  for (const s of [...fixtures(USERS.A.id, 'A'), ...fixtures(USERS.B.id, 'B')]) await db(s)
  await db("delete from public.rate_limit_buckets where bucket_key = 'export-my-data:' || $1", [USERS.A.id])
})

test('EXP-01 (E-47) export-my-data returns ALL of A\'s rows in all 8 new tables, none of B\'s, none of the seeded rows', async () => {
  const { handle } = await import(HANDLER)
  const sb = createClient(SUPA_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await sb.auth.signInWithPassword({ email: USERS.A.email, password: USERS.A.password })
  expect(error).toBeNull()
  const req = new Request('http://127.0.0.1/functions/v1/export-my-data', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session!.access_token, Origin: 'http://localhost:5173' } })
  const res: Response = await handle(req, { exportOn: true, userClient: (h: string) => createClient(SUPA_URL, ANON, { global: { headers: { Authorization: h } }, auth: { persistSession: false, autoRefreshToken: false } }) })
  expect(res.status).toBe(200)
  const doc = JSON.parse(await res.text())
  const bodyOf = (k: string) => (doc.data?.[k] ?? doc[k]) as Array<{ id: string }> | undefined
  const st = doc.tables ?? {}
  for (const t of TABLES) {
    const rows = bodyOf(t)
    expect(rows, 'section ' + t + ' present').toBeTruthy()
    const want = await ids(t, USERS.A.id)
    expect(want.length, 'fixture rows for A in ' + t).toBeGreaterThan(0)
    expect(rows!.map(r => r.id).sort(), 'export ids = all of A\'s ids in ' + t).toEqual(want)
    const bIds = new Set(await ids(t, USERS.B.id))
    expect(rows!.filter(r => bIds.has(r.id)).length, 'no B rows in ' + t).toBe(0)
    expect(st[t]?.error, 'table ' + t + ' did not fail').toBeFalsy()
    expect(st[t]?.truncated, 'table ' + t + ' not truncated').toBeFalsy()
  }
  const diary = bodyOf('bjj_technique_diary_entries')!
  expect(diary.every((r: any) => typeof r.body === 'string' && r.entry_date)).toBe(true)
  expect(doc.notes?.incomplete).toBeFalsy()
  console.log('export sections:', TABLES.map(t => t + '=' + bodyOf(t)!.length).join(' '))
})

test('ERA-01 (E-46) P1-25 erase removes ALL of A\'s rows in all 8 new tables, B untouched (transaction rolled back)', async () => {
  const fn = await db<{ d: string }>("select pg_get_functiondef('public.p1_25_complete_account_deletion(uuid,text,jsonb)'::regprocedure) d")
  expect(fn[0].d, 'erase draft 20261214170200 applied locally').toContain('bjj_system_edges')
  const c = new pg.Client({ connectionString: E.LOCAL_DB_URL }); await c.connect()
  const count = async (t: string, u: string) => Number((await c.query('select count(*) n from public.' + t + ' where user_id = $1', [u])).rows[0].n)
  try {
    await c.query('begin')
    const bBefore: Record<string, number> = {}
    for (const t of TABLES) { bBefore[t] = await count(t, USERS.B.id); expect(await count(t, USERS.A.id), 'A has rows in ' + t).toBeGreaterThan(0) }
    const req = (await c.query("insert into public.account_deletion_requests (user_id, status) values ($1, 'requested') returning id", [USERS.A.id])).rows[0].id
    const dry = (await c.query("select public.p1_25_complete_account_deletion($1, 'dry_run', null) r", [req])).rows[0].r
    for (const t of TABLES) expect(Number(dry.expected['public.' + t]), 'plan counts ' + t).toBe(await count(t, USERS.A.id))
    const done = (await c.query("select public.p1_25_complete_account_deletion($1, 'apply', $2::jsonb) r", [req, JSON.stringify(dry.expected)])).rows[0].r
    expect(done.ok).toBe(true)
    for (const t of TABLES) {
      expect(await count(t, USERS.A.id), 'A rows left in ' + t).toBe(0)
      expect(Number(done.erased['public.' + t]), 'receipt ' + t).toBe(Number(dry.expected['public.' + t]))
      expect(await count(t, USERS.B.id), 'B untouched in ' + t).toBe(bBefore[t])
    }
    expect(Number((await c.query('select count(*) n from auth.users where id = $1', [USERS.A.id])).rows[0].n)).toBe(0)
    console.log('erased:', TABLES.map(t => t + '=' + done.erased['public.' + t]).join(' '))
  } finally { await c.query('rollback').catch(() => {}); await c.end() }
  expect(Number((await db<{ n: string }>('select count(*) n from auth.users where id = $1', [USERS.A.id]))[0].n), 'rollback kept local user A').toBe(1)
})
