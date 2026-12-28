import { PGlite } from '@electric-sql/pglite'
import { service, init, names, type Peer } from './service.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
test('login, lock, reset, rooms and restart', async () => {
  const db = new PGlite()
  await init(db)
  let app = service(db, 'password')
  const msgs: any[] = []
  function peer(): Peer {
    const p = { name: '', code: '', token: '', send: (m: any) => msgs.push(m) }
    app.peers.add(p)
    return p
  }
  const send = async (p: Peer, op: string, data = {}) => {
    await app.request(p, { op, ...data })
    return msgs.at(-1)
  }
  const ps = names.map(peer),
    [a, b, c, d] = ps
  for (const [i, name] of names.entries()) {
    assert.equal(
      (await send(ps[i], 'login', { name, question: 'Who?', answer: ' I  Am ' })).name,
      name,
    )
  }
  const name = names[0]
  await send(a, 'login', { name, answer: 'i am' })
  for (let j = 0; j < 5; j++) await send(a, 'login', { name, answer: 'x' })
  assert.match((await send(a, 'login', { name, answer: 'i am' })).error, /Locked/)
  assert.ok((await send(a, 'reset', { name, password: 'x' })).error)
  await send(a, 'reset', { name, password: 'password' })
  await send(a, 'login', { name, question: 'New?', answer: 'ok' })
  const code = (await send(a, 'create')).room.code
  for (const p of [b, b, c, d]) await send(p, 'join', { code })
  let r = msgs.at(-1).room
  assert.deepEqual(r.seats, names.slice(0, 4))
  assert.ok((await send(d, 'start', { rev: r.rev })).error)
  r = (await send(a, 'start', { rev: r.rev })).room
  assert.equal(r.g.hand.length, 4)
  r = (await send(d, 'move', { value: '28', rev: r.rev })).room
  await send(d, 'move', { value: 'H', rev: r.rev })
  assert.equal(msgs.at(-2).room.g.trump, '')
  app = service(db, 'password')
  const q = peer()
  r = (await send(q, 'resume', { code, name: d.name, token: d.token })).room
  assert.equal(r.g.trump, 'H')
  assert.equal(r.g.bid, 28)
  await db.close()
})
