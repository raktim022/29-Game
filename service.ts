import { choose, schema, logChoice, finish, weights } from './learn.ts'
import { record, summarize } from './scores.ts'
import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { deal, move, next, view, type Game } from './game.ts'
export const names = ['Tintin', 'Saahil', 'Raj', 'Sayan', 'Rax', 'Bhola']
export type DB = { query: (sql: string, args?: any[]) => Promise<{ rows: any[] }> }
export type Peer = { name: string; token: string; code: string; send: (data: any) => void }
export type Room = {
  votes?: Record<string, string>
  pending?: number[]
  number: number
  bots: number[]
  code: string
  host: string
  seats: string[]
  rules: string[]
  rev: number
  g?: Game
}
const hash = async (a: string, s: string) =>
  (
    (await promisify(scrypt)(a.trim().replace(/\s+/g, ' ').toLowerCase(), s, 64)) as Buffer
  ).toString('hex')
const digest = (s: string) => createHash('sha256').update(s).digest()
function check(ok: unknown, msg = 'Access denied'): asserts ok {
  if (!ok) throw Error(msg)
}
export async function init(db: DB) {
  await schema(db)
  await db.query(
    'CREATE TABLE IF NOT EXISTS profiles(name text primary key,image text,question text,salt text,answer text,fails int default 0,locked bigint default 0,token text)',
  )
  await db.query('INSERT INTO profiles(name) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING', [
    names,
  ])
  await db.query('CREATE TABLE IF NOT EXISTS scores(id bigserial primary key,data jsonb)')
  await db.query('CREATE TABLE IF NOT EXISTS rooms(code text primary key,data jsonb not null)')
}
export function service(db: DB, admin: string, delay = 950) {
  const robot = Symbol()
  const peers = new Set<Peer>()
  let tail = Promise.resolve()
  let adminFails = 0,
    adminLock = 0
  async function handle(p: Peer, m: any) {
    const { op, name, answer, code } = m
    const one = async (sql: string, ...args: any[]) => (await db.query(sql, args)).rows[0]
    const profile = (n: string) => one('SELECT * FROM profiles WHERE name=$1 FOR UPDATE', n)
    const load = async (c: string): Promise<Room> => {
      check(typeof c === 'string' && /^[A-Z0-9]{6}$/.test(c), 'Invalid room code')
      const row = await one('SELECT data FROM rooms WHERE code=$1 FOR UPDATE', c)
      check(row, 'Room not found')
      return row.data
    }
    const attach = (n: string, t: string, c = '') => {
      for (const q of peers)
        if (q !== p && q.name === n) {
          q.name = q.code = ''
          q.send({ logout: true })
        }
      p.name = n
      p.token = t
      p.code = c
      p.send({ name: n, token: t })
    }
    if (['question', 'login', 'reset', 'resume'].includes(op)) {
      check(names.includes(name))
      const u = await profile(name)
      if (op === 'question') return () => p.send({ profile: name, question: u.question ?? '' })
      if (op === 'reset') {
        check(admin && Date.now() > adminLock && typeof m.password === 'string')
        if (!timingSafeEqual(digest(admin), digest(m.password))) {
          if (++adminFails >= 5) {
            adminLock = Date.now() + 600000
            adminFails = 0
          }
          throw Error('Access denied')
        }
        adminFails = 0
        await db.query(
          'UPDATE profiles SET question=null,salt=null,answer=null,fails=0,locked=0,token=null WHERE name=$1',
          [name],
        )
        return () => {
          for (const q of peers)
            if (q.name === name) {
              q.name = q.code = ''
              q.send({ logout: true })
            }
          p.send({ notice: 'Question reset' })
        }
      }
      if (op === 'resume') {
        check(
          typeof m.token === 'string' && u.token === digest(m.token).toString('hex'),
          'Sign in again',
        )
        const r = await load(code)
        check(r.g && r.g.champion < 0 && r.seats.includes(name), 'Sign in again')
        return () => {
          attach(name, m.token, code)
          publish(r)
        }
      }
      check(Date.now() >= Number(u.locked), 'Locked for 10 minutes')
      check(typeof answer === 'string' && answer.trim() && answer.length <= 200, 'Enter an answer')
      check(Boolean(u.question) === !m.question, 'Select the profile again')
      const salt = u.salt ?? randomBytes(16).toString('hex'),
        h = await hash(answer, salt)
      if (u.question && !timingSafeEqual(Buffer.from(h), Buffer.from(u.answer))) {
        const lock = u.fails >= 4
        await db.query('UPDATE profiles SET fails=$2,locked=$3 WHERE name=$1', [
          name,
          lock ? 0 : u.fails + 1,
          lock ? Date.now() + 600000 : 0,
        ])
        return () => p.send({ error: lock ? 'Locked for 10 minutes' : 'Wrong answer' })
      }
      const question = u.question ?? m.question
      check(
        typeof question === 'string' && question.trim() && question.length <= 160,
        'Enter a question',
      )
      const t = randomBytes(32).toString('hex')
      await db.query(
        'UPDATE profiles SET question=$2,salt=$3,answer=$4,fails=0,locked=0,token=$5 WHERE name=$1',
        [name, question, salt, h, digest(t).toString('hex')],
      )
      return () => attach(name, t)
    }
    const bot = op === robot
    const n = p.name
    if (!bot)
      check(n && (await profile(n)).token === digest(p.token).toString('hex'), 'Sign in again')
    if (op === 'records') {
      const rows = await db.query(
        "SELECT data FROM scores WHERE data->'seats' ? $1 ORDER BY id DESC",
        [n],
      )
      const records = summarize(
        rows.rows.map((x) => x.data),
        n,
      )
      const accuracy = Object.entries(await weights(db, n)).map(
        ([k, m]) => k + ' ' + m.correct + '/' + m.total,
      )
      return () => p.send({ records: { ...records, accuracy } })
    }
    if (op === 'logout') {
      await db.query('UPDATE profiles SET token=null WHERE name=$1', [n])
      return () => {
        p.name = p.code = p.token = ''
        p.send({ logout: true })
      }
    }
    if (op === 'create') {
      const c = Array.from(
        { length: 6 },
        () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)],
      ).join('')
      const r: Room = {
        number: 1,
        bots: [],
        code: c,
        host: n,
        seats: [n, '', '', ''],
        rules: ['Marriage', 'Double', 'Reverse'],
        rev: 0,
      }
      await db.query('INSERT INTO rooms VALUES($1,$2)', [c, JSON.stringify(r)])
      return () => {
        p.code = c
        publish(r)
      }
    }
    const r = await load(op === 'join' ? code : p.code)
    const i = r.seats.indexOf(n)
    if (op === 'leave') {
      if (!r.g && i >= 0) {
        delete r.votes
        for (const j of r.bots) r.seats[j] = ''
        r.bots = []
        r.seats[i] = ''
        if (r.host === n) r.host = r.seats.find(Boolean) ?? ''
        r.rev++
        if (r.host)
          await db.query('UPDATE rooms SET data=$2 WHERE code=$1', [r.code, JSON.stringify(r)])
        else await db.query('DELETE FROM rooms WHERE code=$1', [r.code])
      }
      return () => {
        p.code = ''
        p.send({ left: true })
        publish(r)
      }
    }
    if (op === 'join') {
      if (r.bots.includes(i)) {
        if (!r.g || r.g.result) r.bots = r.bots.filter((x) => x !== i)
        else r.pending = Array.from(new Set([...(r.pending ?? []), i]))
        delete r.votes
      }
      if (i < 0) {
        delete r.votes
        check(!r.g && r.seats.includes(''), 'Room full')
        r.seats[r.seats.indexOf('')] = n
      }
    } else {
      check(i >= 0 && r.bots.includes(i) === bot, 'Wait for the next hand')
      if (op === 'emoji') {
        check(['👏', '🔥', '😂', '♥', '😮'].includes(m.value))
        return () => {
          for (const q of peers) if (q.code === r.code) q.send({ notice: n + '  ' + m.value })
        }
      }
      check(m.rev === r.rev, 'Table changed')
      if (op === 'vote') {
        check(
          r.votes && !r.votes[n] && names.includes(m.value) && !r.seats.includes(m.value),
          'Invalid vote',
        )
        r.votes[n] = m.value
        const votes = Object.values(r.votes)
        if (votes.length === r.seats.filter(Boolean).length - r.bots.length) {
          const counts = names.map((x) => votes.filter((v) => v === x).length)
          const tied = names.filter((_, j) => counts[j] === Math.max(...counts))
          const seat = r.seats.indexOf('')
          r.seats[seat] = tied[randomInt(tied.length)]
          r.bots.push(seat)
          if (r.seats.includes('')) r.votes = {}
          else delete r.votes
        }
      } else if (bot || op === 'move' || op === 'auto') {
        check(r.g && r.g.turn === i && !r.g.result, 'Wait for your turn')
        const v = structuredClone(view(r.g, i))
        const legal = bot ? v.legal : v.legal.filter((c) => v.hand.includes(c))
        if (op === 'auto') check(legal.length && v.phase === 'Play', 'Choose a card on your turn')
        const action = bot || op === 'auto' ? choose(v, await weights(db, n), legal) : m.value
        move(r.g, i, action)
        if (op === 'move') await logChoice(db, r, n, v, action)
        if (r.g.result || r.g.dealer !== v.dealer) {
          await finish(db, r)
          if (r.g.result) await record(db, r)
          r.bots = r.bots.filter((j) => !r.pending?.includes(j))
          delete r.pending
        }
      } else {
        check(n === r.host, 'Host only')
        if (op === 'next') {
          check(r.g?.result && r.g.champion < 0)
          r.number++
          r.g = deal(next(r.g.dealer), r.g.score, r.rules)
        } else {
          check(!r.g && !r.votes)
          if (op === 'fill') {
            const people = r.seats.filter(Boolean).length - r.bots.length
            check(people >= 2 && people <= 3 && r.seats.includes(''), 'Need two or three people')
            r.votes = {}
          } else if (op === 'swap') {
            const { a, b } = m
            check([a, b].every((x) => Number.isInteger(x) && x >= 0 && x < 4))
            r.bots = r.bots.map((j) => (j === a ? b : j === b ? a : j))
            ;[r.seats[a], r.seats[b]] = [r.seats[b], r.seats[a]]
          } else if (op === 'toggle') {
            check(['Marriage', 'Double', 'Reverse'].includes(m.value))
            r.rules = r.rules.includes(m.value)
              ? r.rules.filter((x) => x !== m.value)
              : r.rules.concat(m.value)
          } else if (op === 'start') {
            check(!r.seats.includes(''), 'Need four seats')
            r.g = deal(0, [0, 0], r.rules)
          } else throw Error('Unknown action')
        }
      }
    }
    r.rev++
    await db.query('UPDATE rooms SET data=$2 WHERE code=$1', [r.code, JSON.stringify(r)])
    return () => {
      p.code = r.code
      publish(r)
    }
  }
  function publish(r: Room) {
    const { g, votes, ...room } = r
    if (g && !g.result && r.bots.includes(g.turn)) {
      const actor = { name: r.seats[g.turn], token: '', code: r.code, send: () => {} }
      setTimeout(() => request(actor, { op: robot, rev: r.rev }), delay).unref()
    }
    for (const q of peers)
      if (q.code === r.code && r.seats.includes(q.name)) {
        const i = r.seats.indexOf(q.name)
        const waiting = r.bots.includes(i)
        q.send({
          room: {
            ...room,
            voting: !!votes,
            voted: !!votes?.[q.name],
            waiting,
            me: i,
            g: g && view(g, waiting ? -1 : i),
          },
        })
      }
  }
  function request(p: Peer, m: any) {
    tail = tail.then(async () => {
      try {
        await db.query('BEGIN')
        const done = await handle(p, m)
        await db.query('COMMIT')
        done()
      } catch (e: any) {
        await db.query('ROLLBACK').catch(() => {})
        p.send({ error: e.code || e instanceof TypeError ? 'Request failed' : e.message })
      }
    })
    return tail
  }
  return { peers, request }
}
