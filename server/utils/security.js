// File: server/utils/security.js
// Production Web Security utilities: Origin-validated CORS allowlist,
// hash-based Content-Security-Policy (no unsafe-inline scripts), HSTS, and companion headers.
import crypto from 'node:crypto'
import fs from 'node:fs'

const DEFAULT_PROD_ORIGINS = ['https://codecampus.edu.vn']
const DEFAULT_DEV_ORIGINS = [
  'https://codecampus.edu.vn',
  'http://localhost:3001',
  'http://localhost:5173',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:5173',
]

/**
 * Parse comma-separated ALLOWED_ORIGINS into a clean allowlist (never allows wildcard `*`).
 */
export function parseAllowedOrigins(rawOrigins, nodeEnv = process.env.NODE_ENV) {
  if (typeof rawOrigins === 'string' && rawOrigins.trim()) {
    const parsed = rawOrigins
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== '*')
    if (parsed.length > 0) return parsed
  }
  return nodeEnv === 'production' ? [...DEFAULT_PROD_ORIGINS] : [...DEFAULT_DEV_ORIGINS]
}

/**
 * Append a header token to `Vary` without duplicating existing values.
 */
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
 * Validate Origin header dynamically against allowlist (replaces wildcard `*`).
 */
export function applyCorsHeaders(req, res, allowedOrigins) {
  const origin = req.headers?.origin
  const isPreflight = req.method === 'OPTIONS'

  appendVary(res, 'Origin')

  if (!origin) {
    return { isPreflight, allowed: true }
  }

  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    return { isPreflight, allowed: true }
  }

  return { isPreflight, allowed: false }
}

/**
 * Fetch Metadata Resource Isolation (CSRF defense-in-depth).
 * Rejects cross-site non-navigational requests before authentication/route logic.
 */
export function checkFetchMetadata(req, res) {
  appendVary(res, 'Sec-Fetch-Dest')
  appendVary(res, 'Sec-Fetch-Mode')
  appendVary(res, 'Sec-Fetch-Site')

  const site = String(req.headers?.['sec-fetch-site'] || '').toLowerCase()
  const mode = String(req.headers?.['sec-fetch-mode'] || '').toLowerCase()
  const dest = String(req.headers?.['sec-fetch-dest'] || '').toLowerCase()

  if (!site) return true // Fallback for legacy browsers / server-to-server clients
  if (site === 'same-origin' || site === 'none') return true
  if (
    site === 'cross-site' &&
    mode === 'navigate' &&
    req.method === 'GET' &&
    dest !== 'object' &&
    dest !== 'embed'
  ) {
    return true
  }

  return false
}

/**
 * Compute SHA-256 CSP hashes for inline <script> blocks in a static HTML file at startup.
 */
export function computeInlineScriptHashes(htmlFilePath) {
  if (!htmlFilePath || !fs.existsSync(htmlFilePath)) return []
  const html = fs.readFileSync(htmlFilePath, 'utf8')
  const matches = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
  return matches.map((m) => {
    const digest = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')
    return `'sha256-${digest}'`
  })
}

/**
 * Build a strict Content-Security-Policy string using static script hashes (no 'unsafe-inline' for scripts).
 */
export function buildContentSecurityPolicy({ scriptHashes = [] } = {}) {
  const scriptTokens = ["'self'", ...scriptHashes, "'report-sample'"].join(' ')
  return [
    "default-src 'self'",
    `script-src ${scriptTokens}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ')
}

/**
 * CSP for the in-browser judge workers (public/judge/*). A worker gets its policy from its own
 * script response, so these get one that lets them compile submissions (new Function for
 * JavaScript, WebAssembly for Pyodide) while the page itself keeps the strict policy. The JS
 * worker needs no network at all; the Python worker only loads Pyodide from this origin.
 */
export function buildJudgeWorkerPolicy(pathname) {
  const connect = pathname.endsWith('python-worker.mjs') ? "'self'" : "'none'"
  return [
    "default-src 'none'",
    "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'",
    `connect-src ${connect}`,
  ].join('; ')
}

/**
 * Apply the core and companion HTTP security headers to every response.
 */
export function applySecurityHeaders(
  req,
  res,
  { csp, hstsMaxAge = 300, isProduction = process.env.NODE_ENV === 'production' } = {}
) {
  if (csp) {
    res.setHeader('Content-Security-Policy', csp)
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader(
    'Permissions-Policy',
    'camera=(), geolocation=(), microphone=(), focus-without-user-activation=()'
  )
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')

  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase()
  const isHttps = Boolean(req.socket?.encrypted) || forwardedProto === 'https'
  if (isHttps || isProduction) {
    const maxAge = Number.isFinite(Number(hstsMaxAge)) && Number(hstsMaxAge) >= 0
      ? Number(hstsMaxAge)
      : 300
    res.setHeader('Strict-Transport-Security', `max-age=${maxAge}; includeSubDomains`)
  }
}
