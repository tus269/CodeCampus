// File: server.js (Root Entrypoint cho Production Deploy / Render / Railway)
import { startServer, initDatabase, createApiMiddleware } from './server/index.js'
import { pathToFileURL } from 'node:url'

export { startServer, initDatabase, createApiMiddleware }

// Start only when run directly (node server/index.js), not when imported. pathToFileURL encodes
// the path the same way import.meta.url does, so paths with spaces or accents also match.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer()
}
