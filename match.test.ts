import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deal, next, move, view } from './game.ts'
import { choose, type Models } from './learn.ts'
test('20 complete counterclockwise matches using only seat views', () => {
  for (let session = 0; session < 20; session++) {
    const seats: Models[] = [{}, {}, {}, {}]
    let g = deal(),
      actions = 0
    while (g.champion === -1) {
      if (g.result) g = deal(next(g.dealer), g.score, g.rules)
      const v = view(g, g.turn)
      assert.ok(!('stock' in v) && !('hands' in v))
      if (!v.shown && v.turn !== v.bidder) assert.equal(v.trump, '')
      const choice = choose(v, seats[v.turn])
      assert.ok(v.legal.includes(choice))
      move(g, v.turn, choice)
      assert.ok(++actions < 30000)
      if (g.result) assert.equal(g.taken[0] + g.taken[1], 28)
    }
    assert.ok(g.score[g.champion] >= 6 || g.score[1 - g.champion] <= -6)
  }
})
