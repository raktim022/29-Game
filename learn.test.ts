import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, train, weights, schema, logChoice, finish, type Models } from './learn.ts'
import { deal, view } from './game.ts'
import { PGlite } from '@electric-sql/pglite'
test('all models predict before hand updates, prefer learned habits', () => {
  const g = deal(),
    m: Models = {}
  for (const k of ['Bid', 'Trump', 'Double', 'Redouble', 'Reverse', 'Marriage', 'Card']) {
    const v = view(g, 3)
    v.hand = ['H7', 'SJ', 'S9', 'SA']
    v.phase = k === 'Card' || k === 'Marriage' ? 'Play' : k
    v.legal =
      k === 'Card'
        ? v.hand
        : k === 'Marriage'
          ? ['Marriage', 'Skip']
          : k === 'Bid'
            ? ['Pass', '16', '17']
            : k === 'Trump'
              ? ['S', 'H']
              : ['No', k]
    const chosen = v.legal.find((a) => a !== choose(v, m))!
    train(Array(200).fill({ v, chosen }), m)
    assert.equal(m[k].correct, 0)
    assert.equal(m[k].total, 200)
    assert.equal(choose(v, m), chosen)
  }
})
test('stored log, forced-choice exclusion, per-person weights', async () => {
  const db = new PGlite()
  await schema(db)
  const r = { code: 'ABCDEF', number: 1, host: 'A', seats: [], rules: [], bots: [], rev: 0 }
  const v = view(deal(), 3)
  await logChoice(db, r, 'A', v, 'Pass')
  await logChoice(db, r, 'A', { ...v, legal: ['Pass'] }, 'Pass')
  assert.deepEqual(await weights(db, 'A'), {})
  await finish(db, r)
  assert.equal((await weights(db, 'A')).Bid.total, 1)
  assert.deepEqual(await weights(db, 'B'), {})
  await db.close()
})
