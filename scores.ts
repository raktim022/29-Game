import type { Room, DB } from './service.ts'
export function card(r: Room) {
  const g = r.g!
  return {
    code: r.code,
    number: r.number,
    seats: r.seats,
    bots: r.bots,
    bidder: r.seats[g.bidder],
    bid: g.bid,
    trump: g.trump,
    target: g.target,
    taken: g.taken,
    score: g.score,
    result: g.result,
    champion: g.champion,
    used: [
      g.reverse ? 'Reverse' : '',
      g.mult === 4 ? 'Redouble' : g.mult === 2 ? 'Double' : '',
      g.married >= 0 ? 'Marriage by ' + r.seats[g.married] : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }
}
type Hand = ReturnType<typeof card>
export function summarize(rows: Hand[], n: string) {
  const hands = rows.filter((h) => h.seats.includes(n) && !h.bots.includes(h.seats.indexOf(n)))
  const finals = hands.filter((h) => h.champion >= 0)
  const wins = finals.filter((h) => h.seats.indexOf(n) % 2 === h.champion).length
  const bids = hands.filter((h) => h.bidder === n)
  const made = bids.filter((h) => h.result > 0).length
  return {
    matches: finals.length,
    wins,
    losses: finals.length - wins,
    bids: bids.length,
    made,
    rate: bids.length ? Math.round((100 * made) / bids.length) : 0,
    hands: hands.slice(0, 50),
  }
}
export async function record(db: DB, r: Room) {
  await db.query('INSERT INTO scores(data) VALUES ($1)', [JSON.stringify(card(r))])
}
