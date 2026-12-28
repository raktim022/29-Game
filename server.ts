import { listen } from './socket.ts'
import pg from 'pg'
import { init, service } from './service.ts'
const { DATABASE_URL, ADMIN_PASSWORD, PORT } = process.env
if (!DATABASE_URL || !ADMIN_PASSWORD) throw Error('Set DATABASE_URL and ADMIN_PASSWORD')
const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1, idleTimeoutMillis: 15000 })
pool.on('error', () => console.warn('Database connection closed'))
// Service serializes transactions. Keep one pool client until commit or rollback.
let client: pg.PoolClient | undefined
const db = {
  async query(sql: string, args?: any[]) {
    if (sql === 'BEGIN') client = await pool.connect()
    try {
      return await (client ?? pool).query(sql, args)
    } finally {
      if (sql === 'COMMIT' || sql === 'ROLLBACK') {
        client?.release()
        client = undefined
      }
    }
  },
}
await init(db)
const app = service(db, ADMIN_PASSWORD)
listen(app, Number(PORT ?? 8080))
