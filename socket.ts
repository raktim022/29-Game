import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import type { service } from './service.ts'
export function listen(app: ReturnType<typeof service>, port: number) {
  const http = createServer((_, res) => res.end('Twenty Nine'))
  const sockets = new WebSocketServer({ server: http, maxPayload: 4096 })
  sockets.on('connection', (ws) => {
    const p = {
      name: '',
      token: '',
      code: '',
      send: (obj: any) => {
        if (ws.readyState === 1) ws.send(JSON.stringify(obj))
      },
    }
    app.peers.add(p)
    let start = Date.now(),
      count = 0
    ws.on('message', (raw) => {
      if (Date.now() - start > 5000) {
        start = Date.now()
        count = 0
      }
      if (++count > 35) return ws.close()
      try {
        app.request(p, JSON.parse(raw.toString()))
      } catch {
        ws.close()
      }
    })
    ws.on('close', () => app.peers.delete(p))
    ws.on('error', () => ws.terminate())
  })
  return http.listen(port, '0.0.0.0')
}
