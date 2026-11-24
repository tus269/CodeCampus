// File: server/utils/logger.js
// Lightweight structured JSON logger with automatic secret/PII hygiene.
import { getClientIp } from './http.js'

const SENSITIVE_QUERY_KEYS = new Set(['key', 'token', 'password', 'secret', 'api_key'])

function sanitizePath(rawUrl) {
  try {
    const u = new URL(rawUrl || '/', 'http://localhost')
    for (const k of [...u.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEYS.has(k.toLowerCase())) {
        u.searchParams.set(k, '[REDACTED]')
      }
    }
    return u.pathname + (u.search ? u.search : '')
  } catch {
    return '/'
  }
}

export function logRequest(req, statusCode, durationMs) {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return
  const entry = {
    level: statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info',
    ts: new Date().toISOString(),
    method: req.method,
    path: sanitizePath(req.url),
    status: statusCode,
    durationMs: Math.round(durationMs * 100) / 100,
    ip: getClientIp(req),
  }
  console.log(JSON.stringify(entry))
}
