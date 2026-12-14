// API E2E, Systems rules (E-23, E-52, E-51). LOCAL stack only. Uses the app's real data adapter (createSupabaseRepo) as user A, raw REST as A and B.
import { test, expect } from '@playwright/test'
import { USERS } from './env'
import { createSupabaseRepo } from '../src/lib/bjjTechnique/supabaseRepo'
import { db, signIn, rest } from './harness'

const clean = async () => { await db('delete from public.bjj_systems where user_id = any($1)', [[USERS.A.id, USERS.B.id]]) }
const nodes = (codes: string[]) => codes.map(c => ({ techniqueCode: c, label: c }))
const starterHash = async () => (await db<{ h: string }>("select md5(string_agg(s.id::text || s.name || coalesce(s.description,''), ',' order by s.id)) || '/' || (select md5(string_agg(n.id::text || n.label || n.sort, ',' order by n.id)) from public.bjj_system_nodes n where n.user_id is null) || '/' || (select md5(string_agg(e.id::text || e.from_node_id || e.to_node_id, ',' order by e.id)) from public.bjj_system_edges e where e.user_id is null) h from public.bjj_systems s where s.user_id is null"))[0].h

test.describe.configure({ mode: 'serial' })
test.beforeAll(clean)
test.afterAll(clean)

test('API-14 (E-23) a System needs at least 2 techniques: the app adapter refuses 0 and 1 on create and on update and stores nothing; 2 is accepted', async () => {
  const { sb } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  for (const n of [[], ['WS8']]) {
    await expect(repo.createSystem({ name: 'too short ' + n.length, description: null, nodes: nodes(n) })).rejects.toThrow('need_two_nodes')
  }
  expect((await db<{ n: number }>('select count(*)::int n from public.bjj_systems where user_id = $1', [USERS.A.id]))[0].n, 'nothing stored by the refused creates').toBe(0)
  const ok = await repo.createSystem({ name: 'two is enough', description: null, nodes: nodes(['WS8', 'WX4']) })
  expect(ok.nodes.length).toBe(2)
  await expect(repo.updateSystem(ok.id, { name: 'shrunk', description: null, nodes: nodes(['WS8']) })).rejects.toThrow('need_two_nodes')
  const row = (await db<{ name: string; nodes: number }>('select s.name, (select count(*)::int from public.bjj_system_nodes n where n.system_id = s.id) nodes from public.bjj_systems s where s.id = $1', [ok.id]))[0]
  expect(row).toEqual({ name: 'two is enough', nodes: 2 })
})

test('API-15 (E-23, record) is the 2-technique rule also a database rule? Raw REST as A tries a System with 1 node', async () => {
  const { jwt } = await signIn(USERS.A)
  const sys = await rest('bjj_systems', jwt, { method: 'POST', body: JSON.stringify({ user_id: USERS.A.id, name: 'raw one node' }) })
  const made = (await sys.json())[0] as { id: string } | undefined
  let dbEnforces = !made
  if (made) {
    const n = await rest('bjj_system_nodes', jwt, { method: 'POST', body: JSON.stringify({ system_id: made.id, user_id: USERS.A.id, label: 'only', technique_code: 'WS8', sort: 0 }) })
    dbEnforces = !n.ok
    // a System with no edge is stored; it is the owner's own row
  }
  test.info().annotations.push({ type: 'E-23 DB-level', description: dbEnforces ? 'the database refuses a 1-node System' : 'the rule is enforced by the app adapter only; the database accepts a 1-node System from its owner (own row, no cross-user effect)' })
  console.log('E-23 DB-level enforcement: ' + dbEnforces)
  await clean()
})

test('API-16 (E-52, E-51) update my System: rename, add and reorder steps keep nodes and edges in a chain; starter Systems cannot be changed, and B cannot change mine', async () => {
  const { sb, jwt } = await signIn(USERS.A)
  const repo = createSupabaseRepo(sb)
  const before = await starterHash()
  const mine = await repo.createSystem({ name: 'API edit', description: 'v1', nodes: nodes(['WS8', 'WX4']) })
  const upd = await repo.updateSystem(mine.id, { name: 'API edit renamed', description: 'v2', nodes: nodes(['WX4', 'WX3', 'WS8']) })
  expect(upd.name).toBe('API edit renamed')
  expect(upd.nodes.map(n => n.techniqueCode)).toEqual(['WX4', 'WX3', 'WS8'])
  expect(upd.edges.length).toBe(2)
  const chained = await db<{ ok: boolean }>('select bool_and(f.sort + 1 = t.sort) ok from public.bjj_system_edges e join public.bjj_system_nodes f on f.id = e.from_node_id join public.bjj_system_nodes t on t.id = e.to_node_id where e.system_id = $1', [mine.id])
  expect(chained[0].ok).toBe(true)
  expect((await repo.listSystems()).find(s => s.id === mine.id)!.nodes.map(n => n.techniqueCode)).toEqual(['WX4', 'WX3', 'WS8'])
  // starters: the adapter and raw REST both leave them alone
  const starter = (await repo.listSystems()).find(s => s.isStarter)!
  await repo.updateSystem(starter.id, { name: 'hacked', description: null, nodes: nodes(['WS8', 'WX4']) }).catch(() => undefined)
  for (const m of ['PATCH', 'DELETE']) {
    const r = await rest('bjj_systems?id=eq.' + starter.id, jwt, { method: m, body: m === 'PATCH' ? JSON.stringify({ name: 'hacked' }) : undefined })
    expect(await r.json(), 'A ' + m + ' on a starter affects 0 rows').toEqual([])
  }
  expect(await starterHash(), 'starter Systems, nodes and links unchanged').toBe(before)
  // B cannot rename or delete mine
  const b = await signIn(USERS.B)
  for (const m of ['PATCH', 'DELETE']) {
    const r = await rest('bjj_systems?id=eq.' + mine.id, b.jwt, { method: m, body: m === 'PATCH' ? JSON.stringify({ name: 'B was here' }) : undefined })
    expect(await r.json(), 'B ' + m + ' on A\'s System affects 0 rows').toEqual([])
  }
  expect((await db<{ name: string }>('select name from public.bjj_systems where id = $1', [mine.id]))[0].name).toBe('API edit renamed')
  await clean()
})
