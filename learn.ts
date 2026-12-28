import { points, strength, winner, suits, type View } from './game.ts'
import type { DB, Room } from './service.ts'
export const version = 1
type Model = { w: number[]; correct: number; total: number }
export type Models = Record<string, Model>
export type Choice = { v: View; chosen: string }
export const kind = (v: View) =>
  v.phase === 'Play' ? (v.legal.includes('Marriage') ? 'Marriage' : 'Card') : v.phase
function features(v: View, a: string) {
  const k = kind(v),
    h = v.hand,
    i = v.turn,
    t = v.table
  const allied = i % 2 === v.bidder % 2
  const partner = t.length > 0 && winner(t, v.trump, v.reverse) === (i + 2) % 4
  const power = h.reduce((s, c) => s + points(c), 0)
  const length = (s: string) => h.filter((c) => c[0] === s).length
  const longest = Math.max(...suits.map(length))
  const context = [
    1,
    power / 4,
    longest / 4,
    v.bid / 28,
    +allied,
    +v.reverse,
    ...suits.map((s) => length(s) / 4),
  ]
  if (k === 'Card') {
    const cards = v.legal.filter((c) => h.includes(c))
    const wins = (c: string) =>
      !!t.length && winner([...t, { seat: i, card: c, active: v.shown }], v.trump, v.reverse) === i
    const cheap = Math.min(...cards.filter(wins).map((c) => strength(c, v.reverse)))
    const tablePoints = t.reduce((sum, p) => sum + points(p.card), 0)
    const r = strength(a, v.reverse),
      p = points(a),
      w = wins(a)
    const f =
      a === 'Reveal'
        ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, tablePoints / 5, +partner]
        : [
            +w,
            +(w && cheap === r),
            p / 3,
            r / 7,
            +(a[0] === v.trump),
            partner ? p / 3 : 0,
            t.length && !partner ? +w : 0,
            !t.length ? r / 7 : 0,
            t.length ? r / 7 : 0,
            allied ? r / 7 : 0,
            !allied ? r / 7 : 0,
            length(a[0]) / 8,
            0,
            0,
            0,
          ]
    return {
      f: [
        ...f,
        ...suits.map((s) => +(a[0] === s)),
        ...Array.from({ length: 8 }, (_, j) => +(r === j)),
      ],
      init: [1.8, 0.6, -1, -0.2, -0.4, 2, 0.6, 1, -0.3, 0.15, 0, 0.4, 0.25, 2, -2],
    }
  }
  if (k === 'Trump') {
    const same = h.filter((c) => c[0] === a)
    return {
      f: [
        same.length / 4,
        same.reduce((n, c) => n + points(c), 0) / 6,
        ...suits.map((s) => +(s === a)),
      ],
      init: [3, 4],
    }
  }
  if (k === 'Bid') {
    const target = 14 + power + Math.max(0, longest - 1)
    const b = a === 'Pass' ? 0 : +a
    return {
      f: b
        ? [
            1,
            (target - b) / 4,
            ((target - b) / 5) ** 2,
            ...context,
            ...Array.from({ length: 13 }, (_, j) => +(b === 16 + j)),
          ]
        : [],
      init: [0.7, 0.8, -2],
    }
  }
  const low = h.filter((c) => strength(c, false) < 2).length
  const bias = k === 'Marriage' ? 3 : k === 'Reverse' ? -2.2 : k === 'Double' ? -2 : -2.6
  return {
    f: a === k ? [...context, low / 4, length(v.trump) / 4] : [],
    init: [bias, k === 'Reverse' ? -1 : 1.6, 0, 0, 0, 0, 0, 0, 0, 0, k === 'Reverse' ? 5 : 0, 1],
  }
}
function distribution(v: View, models: Models, choices = v.legal) {
  const rows = choices.map((a) => ({ a, ...features(v, a) }))
  const k = kind(v)
  const model = (models[k] ??= { w: rows[0].init.slice(), correct: 0, total: 0 })
  const scores = rows.map((r) => r.f.reduce((s, x, j) => s + x * (model.w[j] ?? 0), 0))
  const max = Math.max(...scores),
    ex = scores.map((x) => Math.exp(x - max)),
    sum = ex.reduce((x, y) => x + y)
  return { model, rows, probs: ex.map((x) => x / sum), best: rows[scores.indexOf(max)].a }
}
export const choose = (v: View, m: Models, legal = v.legal) => distribution(v, m, legal).best
export function train(log: Choice[], models: Models) {
  // Freeze all predictions before learning anything from this hand.
  for (const { v, chosen } of log) {
    const { best, model } = distribution(v, models)
    model.total++
    if (best === chosen) model.correct++
  }
  for (const { v, chosen } of log) {
    const { model, rows, probs } = distribution(v, models)
    rows.forEach(({ a, f }, j) =>
      f.forEach((x, d) => {
        model.w[d] = (model.w[d] ?? 0) + 0.09 * (+(a === chosen) - probs[j]) * x
      }),
    )
  }
  return models
}
export async function schema(db: DB) {
  await db.query(
    'CREATE TABLE IF NOT EXISTS choices(id bigserial primary key,name text,room text,hand int,version int,data jsonb,completed bigint)',
  )
  await db.query('CREATE INDEX IF NOT EXISTS pending ON choices(room,hand) WHERE completed IS NULL')
  await db.query(
    'CREATE TABLE IF NOT EXISTS weights(name text,version int,data jsonb,primary key(name,version))',
  )
}
export async function logChoice(db: DB, r: Room, n: string, v: View, chosen: string) {
  if (v.legal.length > 1)
    await db.query('INSERT INTO choices(name,room,hand,version,data) VALUES($1,$2,$3,$4,$5)', [
      n,
      r.code,
      r.number,
      version,
      JSON.stringify({ v, chosen }),
    ])
}
export async function weights(db: DB, n: string): Promise<Models> {
  return (
    (
      await db.query('SELECT data FROM weights WHERE name=$1 AND version=$2 FOR UPDATE', [
        n,
        version,
      ])
    ).rows[0]?.data ?? {}
  )
}
export async function finish(db: DB, r: Room) {
  const { rows } = await db.query(
    'UPDATE choices SET completed=$3 WHERE room=$1 AND hand=$2 AND completed IS NULL RETURNING id,name,data',
    [r.code, r.number, Date.now()],
  )
  rows.sort((a, b) => Number(a.id) - Number(b.id))
  for (const name of new Set(rows.map((x) => x.name))) {
    const models = train(
      rows.filter((x) => x.name === name).map((x) => x.data),
      await weights(db, name),
    )
    await db.query(
      'INSERT INTO weights VALUES($1,$2,$3) ON CONFLICT(name,version) DO UPDATE SET data=excluded.data',
      [name, version, JSON.stringify(models)],
    )
  }
}
