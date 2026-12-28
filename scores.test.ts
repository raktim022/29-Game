import test from 'node:test'
import assert from 'node:assert/strict'
import { card, summarize } from './scores.ts'
import { deal } from './game.ts'
test('scorecards preserve running points and exclude bot results', () => {
  const g = deal()
  Object.assign(g, { champion: 0, bidder: 1, result: -2, mult: 2, score: [2, -6] })
  const h = card({
    g,
    number: 6,
    host: 'A',
    seats: ['A', 'B', 'C', 'D'],
    bots: [2],
    rev: 4,
    rules: [],
    code: 'ABCDEF',
  })
  assert.equal(summarize([h], 'A').wins, 1)
  assert.equal(summarize([h], 'B').losses, 1)
  assert.equal(summarize([h], 'C').matches, 0)
  assert.equal(summarize([{ ...h, bidder: 'C' }], 'C').bids, 0)
  assert.equal(summarize([h, { ...h, champion: -1, result: 1 }], 'B').rate, 50)
  assert.deepEqual(h.score, [2, -6])
})
