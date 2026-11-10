// File: server.js (Root Entrypoint cho Production Deploy / Render / Railway)
import { startServer, initDatabase, createApiMiddleware } from './server/index.js'

export { startServer, initDatabase, createApiMiddleware }

if (
  process.argv[1] &&
  import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}`
) {
  startServer()
}
