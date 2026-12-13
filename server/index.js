// File: server/index.js
// Unified Production & Development API Server (Node.js HTTP + SQLite WAL + Auth + Judge + Static SPA)
import fs from 'node:fs'
import http from 'node:http'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { getEnvConfig } from './config/env.js'
import { closeDatabase, initDatabase } from './db/sqlite.js'
import { resolveJudgeMode } from './judge/evaluator.js'
import { createAuthMiddleware } from './routes/auth.routes.js'
import { createChatMiddleware } from './routes/chat.routes.js'
import { createCommunityMiddleware } from './routes/community.routes.js'
import { createProblemsMiddleware } from './routes/problems.routes.js'
import { resolveSafeStaticPath, sendJson, serveStaticFile } from './utils/http.js'
import { logRequest } from './utils/logger.js'
import {
  applyCorsHeaders,
  applySecurityHeaders,
  buildContentSecurityPolicy,
  buildJudgeWorkerPolicy,
  checkFetchMetadata,
  computeInlineScriptHashes,
  parseAllowedOrigins,
} from './utils/security.js'

const SERVER_STARTED_AT = Date.now()

export function createApiMiddleware(customDb) {
  // The database opens asynchronously (Turso over HTTP, or a local SQLite file + migrations);
  // build the route handlers once it is ready. customDb may be a database or a promise of one.
  const handlers = Promise.resolve(customDb || initDatabase()).then((db) => ({
    authMiddleware: createAuthMiddleware(db),
    chatMiddleware: createChatMiddleware(db),
    communityMiddleware: createCommunityMiddleware(db),
    problemsMiddleware: createProblemsMiddleware(db),
  }))
  // Keep an open-failure from becoming an unhandled rejection; each request reports it instead
  handlers.catch(() => {})

  const route = async (req, res, next) => {
    if (!req.url?.startsWith('/api/')) {
      if (next) return next()
      return undefined
    }
    const { authMiddleware, chatMiddleware, communityMiddleware, problemsMiddleware } = await handlers
    if (req.url?.startsWith('/api/auth')) {
      return authMiddleware(req, res, next)
    }
    if (req.url?.startsWith('/api/chat')) {
      return chatMiddleware(req, res, next)
    }
    if (
      req.url?.startsWith('/api/leaderboard') ||
      req.url?.startsWith('/api/community') ||
      req.url?.startsWith('/api/progress')
    ) {
      return communityMiddleware(req, res, next)
    }
    if (
      req.url?.startsWith('/api/problems') ||
      req.url?.startsWith('/api/submissions') ||
      req.url?.startsWith('/api/judge')
    ) {
      return problemsMiddleware(req, res, next)
    }
    if (next) return next()
  }

  // Route handlers are async and nothing upstream awaits them: any throw outside their own
  // try/catch would become an unhandled rejection and kill the process. Contain it here.
  return (req, res, next) => {
    const handleError = (err) => {
      console.error('[CodeCampus Server] Unhandled API error:', err)
      if (res.headersSent || res.writableEnded) {
        res.destroy()
        return
      }
      sendJson(req, res, 500, { error: 'Internal server error' })
    }
    try {
      const result = route(req, res, next)
      if (result && typeof result.then === 'function') {
        return result.catch(handleError)
      }
      return result
    } catch (err) {
      return handleError(err)
    }
  }
}

export function createRequestHandler({
  apiMiddleware,
  distDir,
  db,
  allowedOrigins,
  hstsMaxAge = 300,
  isProduction = process.env.NODE_ENV === 'production',
}) {
  const origins = Array.isArray(allowedOrigins)
    ? allowedOrigins
    : parseAllowedOrigins(allowedOrigins, isProduction ? 'production' : 'development')

  const distIndexPath = path.join(distDir, 'index.html')
  const htmlForHash = fs.existsSync(distIndexPath)
    ? distIndexPath
    : path.resolve(process.cwd(), 'index.html')
  const scriptHashes = computeInlineScriptHashes(htmlForHash)
  const csp = buildContentSecurityPolicy({ scriptHashes })

  return async (req, res) => {
    const startMs = performance.now()
    if (req.url?.startsWith('/api/') || req.url === '/healthz') {
      res.on('finish', () => {
        logRequest(req, res.statusCode, performance.now() - startMs)
      })
    }

    const isJudgeWorker = /^\/judge\/[\w.-]+\.m?js$/.test(String(req.url || '').split('?')[0])
    applySecurityHeaders(req, res, {
      csp: isJudgeWorker ? buildJudgeWorkerPolicy(String(req.url).split('?')[0]) : csp,
      hstsMaxAge,
      isProduction,
    })

    const cors = applyCorsHeaders(req, res, origins)
    if (cors.isPreflight) {
      res.statusCode = cors.allowed ? 204 : 403
      return res.end()
    }

    // Reject cross-site non-navigational requests before auth/business logic (CSRF defense)
    if (!checkFetchMetadata(req, res)) {
      return sendJson(req, res, 403, { error: 'Forbidden cross-site request' })
    }

    // Liveness / Readiness healthcheck endpoint for load balancers & containers
    const cleanUrl = (req.url || '/').split('?')[0]
    // /api/healthz too: serverless hosts such as Vercel only route /api/* to this server
    if ((cleanUrl === '/healthz' || cleanUrl === '/api/healthz') && req.method === 'GET') {
      try {
        const activeDb = await (db || initDatabase())
        await activeDb.get('SELECT 1 AS ok')
        return sendJson(req, res, 200, {
          status: 'ok',
          db: 'ok',
          judgeMode: { judge0: 'judge0', local: 'sandbox-vm', browser: 'browser' }[resolveJudgeMode()],
          uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
          timestamp: new Date().toISOString(),
        })
      } catch (err) {
        console.error('[CodeCampus Server] Healthcheck failed:', err)
        return sendJson(req, res, 503, {
          status: 'degraded',
          db: 'error',
          error: 'Database check failed',
          timestamp: new Date().toISOString(),
        })
      }
    }

    apiMiddleware(req, res, () => {
      // Unknown API endpoints get a JSON 404, never the SPA's index.html
      if (cleanUrl === '/api' || cleanUrl.startsWith('/api/')) {
        return sendJson(req, res, 404, { error: 'Endpoint not found' })
      }

      // Production Static SPA Serving (nếu đã chạy `npm run build` tạo ra thư mục dist/)
      if (fs.existsSync(distDir)) {
        const resolved = resolveSafeStaticPath(distDir, cleanUrl)

        if (resolved.errorStatus) {
          return sendJson(req, res, resolved.errorStatus, {
            error: resolved.errorStatus === 403 ? 'Forbidden' : 'Bad Request',
          })
        }

        const { filePath, normalizedPath } = resolved

        if (fs.existsSync(filePath)) {
          const stat = fs.statSync(filePath)
          if (stat.isFile()) {
            return serveStaticFile(req, res, filePath, normalizedPath)
          }
          if (stat.isDirectory()) {
            const nestedIndex = path.join(filePath, 'index.html')
            if (fs.existsSync(nestedIndex) && fs.statSync(nestedIndex).isFile()) {
              return serveStaticFile(req, res, nestedIndex, `${normalizedPath}/index.html`)
            }
          }
        }

        // SPA History Fallback về index.html cho mọi route frontend (/problems, /learn, ...)
        const indexHtml = path.join(distDir, 'index.html')
        if (fs.existsSync(indexHtml)) {
          return serveStaticFile(req, res, indexHtml, '/index.html')
        }
      }

      return sendJson(req, res, 404, { error: 'Endpoint not found' })
    })
  }
}

export function startServer() {
  const { port, allowedOrigins, hstsMaxAge, isProduction } = getEnvConfig()
  const db = initDatabase()
  // Fail fast on a database that cannot be opened or migrated
  db.catch((err) => {
    console.error('[CodeCampus Server] Database initialisation failed:', err)
    process.exit(1)
  })
  const apiMiddleware = createApiMiddleware(db)
  const distDir = path.resolve(process.cwd(), 'dist')

  const server = http.createServer(
    createRequestHandler({ apiMiddleware, distDir, db, allowedOrigins, hstsMaxAge, isProduction })
  )

  const host = isProduction ? '0.0.0.0' : '127.0.0.1'
  server.listen(port, host, () => {
    console.log(`[CodeCampus Server] Listening on http://${host}:${port}`)
  })

  // Graceful shutdown: close HTTP server and checkpoint SQLite WAL cleanly on container stop
  const shutdown = (signal) => {
    console.log(`[CodeCampus Server] Received ${signal}, shutting down gracefully...`)
    server.close(() => {
      closeDatabase().finally(() => process.exit(0))
    })
    setTimeout(() => {
      closeDatabase().finally(() => process.exit(1))
    }, 5000).unref()
  }
  process.once('SIGTERM', () => shutdown('SIGTERM'))
  process.once('SIGINT', () => shutdown('SIGINT'))

  return server
}

// Start only when run directly (node server/index.js), not when imported. pathToFileURL encodes
// the path the same way import.meta.url does, so paths with spaces or accents also match.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer()
}

export { initDatabase }
