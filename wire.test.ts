import { PGlite } from '@electric-sql/pglite'
import { listen } from './socket.ts'
import { service, init } from './service.ts'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import test from 'node:test'
import assert from 'node:assert/strict'
test('WebSocket client protocol', { timeout: 30000 }, async () => {
  const db = new PGlite()
  await init(db)
  const server = listen(service(db, 'admin'), 0)
  await once(server, 'listening')
  const addr = server.address()
  assert.ok(addr && typeof addr !== 'string')
  const ws = new WebSocket('ws://127.0.0.1:' + addr.port)
  try {
    await once(ws, 'open')
    async function rpc(op: string, fields = {}) {
      ws.send(JSON.stringify({ op, ...fields }))
      return JSON.parse((await once(ws, 'message'))[0].toString())
    }
    const name = 'Raj'
    assert.equal((await rpc('question', { name })).question, '')
    assert.ok((await rpc('login', { name, question: 'Test?', answer: 'yes' })).token)
    assert.equal((await rpc('create')).room.code.length, 6)
    assert.ok((await rpc('leave')).left)
    assert.ok((await rpc('logout')).logout)
    assert.ok((await rpc('create')).error)
  } finally {
    ws.terminate()
    server.close()
    await db.close()
  }
})
