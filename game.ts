import { randomInt } from 'node:crypto'
export const suits = ['S', 'H', 'D', 'C'],
  ranks = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J']
export const points = (c: string) => [0, 0, 0, 0, 1, 1, 2, 3][ranks.indexOf(c.slice(1))]
export const strength = (c: string, reverse: boolean) =>
  reverse ? 7 - ranks.indexOf(c.slice(1)) : ranks.indexOf(c.slice(1))
export const next = (i: number) => (i + 3) % 4 // indices increase clockwise
export type Table = { seat: number; card: string; active: boolean }[]
export function winner(t: Table, trump: string, reverse: boolean) {
  const value = (p: Table[number]) =>
    strength(p.card, reverse) +
    (p.active && p.card[0] === trump ? 16 : p.card[0] === t[0].card[0] ? 8 : 0)
  return t.reduce((a, b) => (value(b) > value(a) ? b : a)).seat
}
export function deal(dealer = 0, score = [0, 0], rules = ['Marriage', 'Double', 'Reverse']) {
  const deck = suits.flatMap((s) => ranks.map((r) => s + r))
  for (let i = 31; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return {
    dealer,
    score,
    rules,
    phase: 'Bid',
    turn: next(dealer),
    bid: 0,
    target: 0,
    bidder: -1,
    passed: [] as number[],
    hands: [0, 1, 2, 3].map((i) => deck.slice(i * 4, i * 4 + 4)),
    stock: deck.slice(16),
    trump: '',
    shown: false,
    reverse: false,
    force: false,
    mult: 1,
    declines: 0,
    married: -1,
    asked: false,
    table: [] as Table,
    last: [] as Table,
    tricks: [0, 0],
    taken: [0, 0],
    result: 0,
    champion: -1,
    auction: [] as string[],
  }
}
export type Game = ReturnType<typeof deal>
export function options(g: Game, i: number) {
  if (i !== g.turn) return []
  const h = g.hands[i]
  switch (g.phase) {
    case 'Bid':
      return [
        'Pass',
        ...Array.from({ length: 29 - Math.max(16, g.bid + 1) }, (_, j) =>
          String(Math.max(16, g.bid + 1) + j),
        ),
      ]
    case 'Trump':
      return suits
    case 'Reverse':
    case 'Double':
    case 'Redouble':
      return ['No', g.phase]
    case 'Play': {
      const lead = g.table[0]?.card[0],
        follow = h.filter((c) => c[0] === lead)
      let cards = follow.length ? follow : h
      if (g.force) cards = h.filter((c) => c[0] === g.trump)
      if (!lead && !g.shown && i === g.bidder) cards = h.filter((c) => c[0] !== g.trump)
      const moves = [...(cards.length ? cards : h)]
      if (lead && !follow.length && !g.shown) moves.push('Reveal')
      if (
        g.rules.includes('Marriage') &&
        !g.asked &&
        g.shown &&
        g.married < 0 &&
        g.tricks[i % 2] &&
        ['K', 'Q'].every((r) => h.includes(g.trump + r))
      )
        return ['Marriage', 'Skip']
      return moves
    }
    default:
      return []
  }
}
function second(g: Game) {
  g.hands.forEach((h) => h.push(...g.stock.splice(0, 4)))
  g.phase = 'Play'
  g.turn = next(g.dealer)
}
function challenge(g: Game) {
  if (!g.rules.includes('Double')) return second(g)
  g.phase = 'Double'
  g.turn = next(g.bidder)
}
export function move(g: Game, i: number, a: string) {
  if (!options(g, i).includes(a)) throw Error('Illegal move')
  switch (g.phase) {
    case 'Bid':
      g.auction.push(i + ' ' + a)
      if (a === 'Pass') g.passed.push(i)
      else {
        g.bid = g.target = Number(a)
        g.bidder = i
      }
      if (g.passed.length === 4) {
        Object.assign(g, deal(next(g.dealer), g.score, g.rules))
        return
      }
      if (g.bid === 28 || (g.passed.length === 3 && g.bid)) {
        g.turn = g.bidder
        g.phase = 'Trump'
        return
      }
      do {
        g.turn = next(g.turn)
      } while (g.passed.includes(g.turn))
      return
    case 'Trump':
      g.trump = a
      if (g.rules.includes('Reverse')) g.phase = 'Reverse'
      else challenge(g)
      return
    case 'Reverse':
      g.reverse = a === 'Reverse'
      challenge(g)
      return
    case 'Double':
    case 'Redouble':
      if (a === 'No') {
        if (++g.declines === 2) second(g)
        else g.turn = (i + 2) % 4
      } else if (a === 'Double') {
        g.mult = 2
        g.phase = 'Redouble'
        g.turn = g.bidder
        g.declines = 0
      } else {
        g.mult = 4
        second(g)
      }
      return
  }
  if (a === 'Reveal') {
    g.force = g.shown = true
    return
  }
  const team = g.bidder % 2
  if (a === 'Marriage' || a === 'Skip') {
    g.asked = true
    if (a === 'Marriage') {
      g.married = i
      g.target = Math.max(16, Math.min(28, g.bid + (team === i % 2 ? -4 : 4)))
    }
    return
  }
  g.asked = g.force = false
  g.hands[i].splice(g.hands[i].indexOf(a), 1)
  g.table.push({ seat: i, card: a, active: g.shown })
  g.turn = next(i)
  if (g.table.length !== 4) return
  g.turn = winner(g.table, g.trump, g.reverse)
  g.tricks[g.turn % 2]++
  g.taken[g.turn % 2] += g.table.reduce((n, p) => n + points(p.card), 0)
  g.last = g.table
  g.table = []
  if (g.hands[i].length) return
  g.result = g.taken[team] >= g.target ? g.mult : -g.mult
  g.score[team] += g.result
  if (Math.abs(g.score[team]) >= 6) g.champion = g.score[team] > 0 ? team : 1 - team
  g.phase = g.champion < 0 ? 'Hand over' : 'Match over'
}
export function view(g: Game, i: number) {
  const { hands, stock, trump, asked, ...pub } = g
  return {
    ...pub,
    trump: g.shown || i === g.bidder || g.result ? trump : '',
    hand: hands[i] ?? [],
    legal: options(g, i),
  }
}
export type View = ReturnType<typeof view>
