import test from 'node:test'
import assert from 'node:assert/strict'
import { deal, move, options, winner } from './game.ts'
test('trump-only lead, no trump after reveal and no forced overtrump', () => {
  const g = deal(0, [0, 0], [])
  move(g, 3, '28')
  move(g, 3, 'S')
  g.hands[3] = ['S7', 'S9']
  assert.deepEqual(options(g, 3), g.hands[3])
  g.hands[3].push('C10')
  move(g, 3, 'C10')
  g.hands[2] = ['DA', 'H7']
  move(g, 2, 'Reveal')
  assert.deepEqual(options(g, 2), ['DA', 'H7'])
  move(g, 2, 'DA')
  g.hands[1] = ['S8', 'H8']
  move(g, 1, 'S8')
  g.hands[0] = ['S7', 'SJ', 'H9']
  assert.deepEqual(options(g, 0), g.hands[0])
})
test('discards before reveal do not retroactively trump', () => {
  assert.equal(
    winner(
      ['H9', 'SJ', 'S7', 'H7'].map((card, seat) => ({ card, seat, active: seat >= 2 })),
      'S',
      false,
    ),
    2,
  )
})
test('invalid raises, withdrawals and disabled switches', () => {
  const g = deal(0, [0, 0], [])
  move(g, 3, '16')
  move(g, 2, 'Pass')
  assert.throws(() => move(g, 1, '16'))
  move(g, 1, '18')
  move(g, 0, 'Pass')
  move(g, 3, '19')
  assert.equal(g.turn, 1)
  move(g, 1, 'Pass')
  move(g, 3, 'S')
  assert.equal(g.phase, 'Play')
  assert.throws(() => move(g, 3, 'Marriage'))
})
