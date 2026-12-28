import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'
import { PGlite } from '@electric-sql/pglite'
import { service, init, names } from './service.ts'
test('two voters, two bots, private takeover, one-card assist and history', async () => {
  const db = new PGlite()
  await init(db)
  const app = service(db, 'password', 10)
  const rooms: any[] = []
  let error = ''
  const players = names.map((_, i) => {
    const p = {
      name: '',
      token: '',
      code: '',
      send: (m: any) => {
        if (m.room) rooms[i] = m.room
        if (m.error) error = m.error
      },
    }
    app.peers.add(p)
    return p
  })
  async function send(i: number, op: string, value?: string, extra = {}) {
    error = ''
    await app.request(players[i], { op, value, rev: rooms[0]?.rev, ...extra })
    return error
  }
  for (const i of [0, 1, 2])
    await send(i, 'login', '', { name: names[i], question: 'q', answer: 'a' })
  await send(0, 'create')
  const { code } = rooms[0]
  await send(1, 'join', '', { code })
  await send(0, 'fill')
  assert.ok(await send(0, 'vote', names[0]))
  for (const n of names.slice(2, 4)) {
    assert.equal(await send(0, 'vote', n), '')
    assert.ok(await send(0, 'vote', n))
    assert.equal(await send(1, 'vote', n), '')
  }
  assert.deepEqual(rooms[0].bots, [2, 3])
  await send(0, 'start')
  await send(2, 'join', '', { code })
  assert.equal(rooms[2].waiting, true)
  assert.deepEqual(rooms[2].g.hand, [])
  assert.ok(await send(0, 'auto'))
  let assists = 0,
    manual = 0
  for (let j = 0; j < 400 && !rooms[0].g.result; j++) {
    const i = rooms[0].g.turn
    if (i >= 2) {
      await pause(12)
      continue
    }
    const v = rooms[i].g
    if (v.legal.some((c: string) => v.hand.includes(c))) {
      assert.equal(await send(i, 'auto'), '')
      assists++
      assert.equal(rooms[i].g.hand.length, v.hand.length - 1)
    } else {
      if (v.legal.length > 1) manual++
      assert.equal(await send(i, 'move', v.phase === 'Bid' ? '28' : v.legal[0]), '')
    }
  }
  assert.ok(assists > 0)
  assert.ok(rooms[0].g.result)
  assert.deepEqual(rooms[0].bots, [3])
  assert.equal((await db.query('select * from choices')).rows.length, manual)
  const result: any = (await db.query('select data from scores')).rows[0]
  assert.deepEqual(result.data.bots, [2, 3])
  assert.equal(await send(0, 'records'), '')
  await send(0, 'next')
  assert.equal(rooms[2].g.hand.length, 4)
  await db.close()
})
