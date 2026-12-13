// File: server/utils/http.js
// Shared production HTTP utilities: MIME types, safe static path resolution,
// Cache-Control, Brotli/Gzip compression, bounded JSON body reader, and rate limiter.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.py': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
}

export const COMPRESSIBLE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.xml',
  '.txt',
  '.webmanifest',
])

/**
 * Safely resolve a request pathname inside distDir, preventing path traversal.
 * Returns { filePath } or { errorStatus }.
 */
export function resolveSafeStaticPath(distDir, rawPathname) {
  let decoded
  try {
    decoded = decodeURIComponent(rawPathname || '/')
  } catch {
    return { errorStatus: 400 }
  }

  if (decoded.includes('\0')) {
    return { errorStatus: 400 }
  }

  // Normalize Windows/POSIX slashes and strip leading slashes so path.resolve stays relative
  const normalized = decoded.replace(/\\/g, '/')
  const segments = normalized.split('/').filter(Boolean)
  if (segments.some((seg) => seg === '..')) {
    return { errorStatus: 403 }
  }

  const rootDir = path.resolve(distDir)
  const relPath = normalized === '/' ? 'index.html' : normalized.replace(/^\/+/, '')
  const resolved = path.resolve(rootDir, relPath)

  if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
    return { errorStatus: 403 }
  }

  return { filePath: resolved, normalizedPath: normalized }
}

/**
 * Compute Cache-Control header based on asset path and extension.
 * Uses `no-cache` (not `no-store`) for HTML to preserve Back-Forward Cache (bfcache).
 */
export function getCacheControl(normalizedPath, ext) {
  if (ext === '.html') {
    return 'no-cache'
  }
  if (normalizedPath.startsWith('/assets/') || normalizedPath.startsWith('/fonts/')) {
    return 'public, max-age=31536000, immutable'
  }
  return 'public, max-age=86400'
}

/**
 * Pick best supported compression encoding from Accept-Encoding header.
 */
export function selectEncoding(req) {
  const accept = String(req.headers?.['accept-encoding'] || '').toLowerCase()
  if (accept.includes('br')) return 'br'
  if (accept.includes('gzip')) return 'gzip'
  return null
}

function appendVary(res, value) {
  const existing = res.getHeader?.('Vary')
  if (!existing) {
    res.setHeader('Vary', value)
    return
  }
  const parts = String(existing)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!parts.some((p) => p.toLowerCase() === value.toLowerCase())) {
    parts.push(value)
    res.setHeader('Vary', parts.join(', '))
  }
}

/**
 * Stream a static file with appropriate Content-Type, Cache-Control, and Brotli/Gzip compression.
 */
export function serveStaticFile(req, res, filePath, normalizedPath) {
  const ext = path.extname(filePath).toLowerCase()
  const contentType = MIME_TYPES[ext] || 'application/octet-stream'

  res.setHeader('Content-Type', contentType)
  res.setHeader('Cache-Control', getCacheControl(normalizedPath, ext))

  const readStream = fs.createReadStream(filePath)
  readStream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500
      res.end('Internal Server Error')
    } else {
      res.destroy()
    }
  })

  if (COMPRESSIBLE_EXTS.has(ext)) {
    const encoding = selectEncoding(req)
    appendVary(res, 'Accept-Encoding')
    if (encoding === 'br') {
      res.setHeader('Content-Encoding', 'br')
      const brotli = zlib.createBrotliCompress({
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
      })
      return readStream.pipe(brotli).pipe(res)
    }
    if (encoding === 'gzip') {
      res.setHeader('Content-Encoding', 'gzip')
      return readStream.pipe(zlib.createGzip()).pipe(res)
    }
  }

  return readStream.pipe(res)
}

/**
 * Send a JSON response with optional Gzip/Brotli compression for payloads >= 1 KB.
 */
export function sendJson(req, res, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (!res.getHeader('Cache-Control')) {
    res.setHeader('Cache-Control', 'no-cache')
  }

  if (body.length >= 1024) {
    const encoding = selectEncoding(req)
    appendVary(res, 'Accept-Encoding')
    if (encoding === 'br') {
      res.setHeader('Content-Encoding', 'br')
      return res.end(zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }))
    }
    if (encoding === 'gzip') {
      res.setHeader('Content-Encoding', 'gzip')
      return res.end(zlib.gzipSync(body))
    }
  }

  return res.end(body)
}

/**
 * Read and parse JSON request body with strict byte limit.
 * Throws Error with `.status = 413` if payload exceeds maxBytes, or `.status = 400` on invalid JSON.
 */
export async function readJsonBody(req, maxBytes = 65536) {
  if (req.body && typeof req.body === 'object') {
    const size = Buffer.byteLength(JSON.stringify(req.body), 'utf8')
    if (size > maxBytes) {
      const err = new Error(`Payload vượt quá giới hạn cho phép (${maxBytes} bytes).`)
      err.status = 413
      throw err
    }
    return req.body
  }

  const contentLength = Number(req.headers?.['content-length'])
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    const err = new Error(`Payload vượt quá giới hạn cho phép (${maxBytes} bytes).`)
    err.status = 413
    throw err
  }

  const chunks = []
  let totalBytes = 0

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buf.length
    if (totalBytes > maxBytes) {
      const err = new Error(`Payload vượt quá giới hạn cho phép (${maxBytes} bytes).`)
      err.status = 413
      throw err
    }
    chunks.push(buf)
  }

  if (totalBytes === 0) return {}

  const raw = Buffer.concat(chunks).toString('utf8')
  try {
    return JSON.parse(raw)
  } catch {
    const err = new Error('Dữ liệu JSON không hợp lệ.')
    err.status = 400
    throw err
  }
}

/**
 * Extract client IP address safely (supports reverse proxies).
 */
export function getClientIp(req, { trustProxy = process.env.TRUST_PROXY === 'true' } = {}) {
  // X-Forwarded-For is client-controlled: only honour it behind a reverse proxy we control
  // (TRUST_PROXY=true). Even then use the RIGHTMOST entry, the one appended by our proxy; the
  // leftmost entries can be forged freely and would let anyone bypass every rate limit.
  if (trustProxy) {
    const xff = req.headers?.['x-forwarded-for']
    if (typeof xff === 'string' && xff.trim()) {
      const hops = xff
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (hops.length > 0) return hops[hops.length - 1]
    }
  }
  return req.socket?.remoteAddress || 'unknown'
}

/**
 * In-memory fixed-window rate limiter with bounded map size.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30, maxEntries = 5000 } = {}) {
  const store = new Map()

  function cleanup(now) {
    for (const [key, entry] of store.entries()) {
      if (now >= entry.resetAt) {
        store.delete(key)
      }
    }
  }

  return function checkLimit(key, now = Date.now()) {
    if (store.size > maxEntries) {
      cleanup(now)
    }

    let entry = store.get(key)
    if (!entry || now >= entry.resetAt) {
      entry = { count: 1, resetAt: now + windowMs }
      store.set(key, entry)
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - 1),
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      }
    }

    entry.count += 1
    const allowed = entry.count <= maxRequests
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
    return {
      allowed,
      remaining: Math.max(0, maxRequests - entry.count),
      retryAfterSeconds,
    }
  }
}

/**
 * Error response that never leaks internals. Errors thrown on purpose carry a numeric `status`
 * (400 bad input, 404, 413, 422, 503 …) and a message written for users, so those are returned
 * as-is. Anything else (SQLite, filesystem, programming errors) is logged server-side and the
 * client only gets a generic message.
 */
export function sendError(req, res, err, fallbackMessage = 'Lỗi máy chủ. Vui lòng thử lại sau.') {
  const status = Number(err?.status)
  if (Number.isInteger(status) && status >= 400 && status < 600 && err?.message) {
    return sendJson(req, res, status, { error: String(err.message) })
  }
  console.error('[CodeCampus Server] Unexpected error:', err)
  return sendJson(req, res, 500, { error: fallbackMessage })
}
