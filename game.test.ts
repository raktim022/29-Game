import test from 'node:test'
import assert from 'node:assert/strict'
import { deal, move, options, view, winner, points } from './game.ts'
test('deal, privacy, counterclockwise, all pass', () => {
  const g = deal()
  assert.equal(new Set(g.hands.flat().concat(g.stock)).size, 32)
  assert.equal(
    g.hands
      .flat()
      .concat(g.stock)
      .reduce((n, c) => n + points(c), 0),
    28,
  )
  assert.throws(() => move(g, 0, '16'))
  assert.throws(() => move(g, 3, '15'))
  for (const i of [3, 2, 1, 0]) move(g, i, 'Pass')
  assert.equal(g.turn, 2)
  assert.equal(g.bid, 0)
  assert.ok(!('stock' in view(g, 2)) && !('hands' in view(g, 2)))
})
test('auction, reverse, double before second deal', () => {
  const g = deal()
  for (const a of ['16', '17', 'Pass', 'Pass', 'Pass', 'S', 'Reverse', 'No', 'Double'])
    move(g, g.turn, a)
  assert.equal(g.hands[0].length, 4)
  assert.equal(view(g, 3).trump, '')
  assert.equal(view(g, 2).trump, 'S')
  move(g, 2, 'Redouble')
  assert.equal(g.mult, 4)
  assert.equal(g.hands[0].length, 8)
  assert.equal(
    winner(
      ['SJ', 'S7', 'H8'].map((card, seat) => ({ card, seat, active: false })),
      'H',
      true,
    ),
    1,
  )
})
test('lead, follow, reveal, force, marriage bounds', () => {
  const g = deal(0, [0, 0], ['Marriage'])
  move(g, 3, '28')
  move(g, 3, 'S')
  g.hands = [
    ['S7', 'C8'],
    ['SJ', 'C7'],
    ['H7', 'S9'],
    ['S8', 'HJ'],
  ]
  assert.deepEqual(options(g, 3), ['HJ'])
  move(g, 3, 'HJ')
  assert.deepEqual(options(g, 2), ['H7'])
  move(g, 2, 'H7')
  move(g, 1, 'Reveal')
  assert.deepEqual(options(g, 1), ['SJ'])
  move(g, 1, 'SJ')
  move(g, 0, 'S7')
  assert.equal(g.turn, 1)
  for (const [turn, bid, target] of [
    [1, 17, 16],
    [0, 27, 28],
  ]) {
    Object.assign(g, { turn, bid, married: -1, asked: false, tricks: [1, 1] })
    g.hands[turn] = ['SK', 'SQ']
    move(g, turn, 'Marriage')
    assert.equal(g.target, target)
  }
})
test('complete hands conserve points and handle crossing both limits', () => {
  for (const bid of ['16', '28'])
    for (let n = 0; n < 50; n++) {
      const g = deal(0, [0, bid === '28' ? -5 : 5])
      for (const a of [
        bid,
        ...(bid === '16' ? ['Pass', 'Pass', 'Pass'] : []),
        'H',
        'No',
        'Double',
        'Redouble',
      ])
        move(g, g.turn, a)
      while (!g.result) move(g, g.turn, options(g, g.turn)[0])
      assert.equal(g.taken[0] + g.taken[1], 28)
      assert.equal(g.tricks[0] + g.tricks[1], 8)
      assert.equal(g.champion, g.score[1] >= 6 ? 1 : g.score[1] <= -6 ? 0 : -1)
    }
})

test('Reverse trump remains public for every seat after reveal', () => {
  const g = deal(0, [0, 0], ['Reverse'])
  for (const a of ['28', 'D', 'Reverse']) move(g, g.turn, a)
  g.hands = [
    ['D8', 'S7'],
    ['DA', 'C8'],
    ['D7', 'C9'],
    ['HJ', 'D9'],
  ]
  move(g, 3, 'HJ')
  for (const i of [0, 1, 2]) assert.equal(view(g, i).trump, '')
  move(g, 2, 'Reveal')
  for (const a of ['D7', 'DA', 'D8']) {
    for (const i of [0, 1, 2, 3]) assert.equal(view(g, i).trump, 'D')
    move(g, g.turn, a)
  }
  assert.equal(g.turn, 2)
  for (const i of [0, 1, 2, 3]) assert.equal(view(g, i).trump, 'D')
})
