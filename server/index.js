// File: server/index.js
// Unified Production & Development API Server (Node.js HTTP + SQLite + Static SPA Hosting)
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { getEnvConfig } from './config/env.js'
import { initDatabase } from './db/sqlite.js'
import { createChatMiddleware } from './routes/chat.routes.js'
import { createProblemsMiddleware } from './routes/problems.routes.js'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

export function createApiMiddleware() {
  const db = initDatabase()
  const chatMiddleware = createChatMiddleware(db)
  const problemsMiddleware = createProblemsMiddleware(db)

  return (req, res, next) => {
    if (req.url?.startsWith('/api/chat')) {
      return chatMiddleware(req, res, next)
    }
    if (req.url?.startsWith('/api/problems') || req.url?.startsWith('/api/submissions')) {
      return problemsMiddleware(req, res, next)
    }
    if (next) return next()
  }
}

export function startServer() {
  const { port } = getEnvConfig()
  const apiMiddleware = createApiMiddleware()
  const distDir = path.resolve(process.cwd(), 'dist')

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.method === 'OPTIONS') {
      res.statusCode = 204
      return res.end()
    }

    apiMiddleware(req, res, () => {
      // Production Static SPA Serving (nếu đã chạy `npm run build` tạo ra thư mục dist/)
      if (fs.existsSync(distDir)) {
        const cleanUrl = (req.url || '/').split('?')[0]
        const targetFile = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl)

        if (fs.existsSync(targetFile) && fs.statSync(targetFile).isFile()) {
          const ext = path.extname(targetFile)
          res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream')
          return fs.createReadStream(targetFile).pipe(res)
        }

        // SPA History Fallback về index.html cho mọi route frontend (/problems, /learn, ...)
        const indexHtml = path.join(distDir, 'index.html')
        if (fs.existsSync(indexHtml)) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          return fs.createReadStream(indexHtml).pipe(res)
        }
      }

      res.statusCode = 404
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'Endpoint not found' }))
    })
  })

  server.listen(port, '0.0.0.0', () => {
    console.log(`[CodeCampus Server] Listening on http://0.0.0.0:${port}`)
  })

  return server
}

if (
  process.argv[1] &&
  import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}`
) {
  startServer()
}

export { initDatabase }
