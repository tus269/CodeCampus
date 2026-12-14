// File: server/config/env.js
import fs from 'node:fs'
import path from 'node:path'

export function loadEnvFile(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) return
  const content = fs.readFileSync(envPath, 'utf8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!(key in process.env)) {
      process.env[key] = val
    }
  }
}

/**
 * Judge0 hosted on RapidAPI bills per submission. It is refused so a leftover variable can never
 * run up a bill; a self-hosted Judge0 still works.
 */
export function isPaidJudge0Url(url) {
  try {
    return /(^|\.)rapidapi\.com$/i.test(new URL(String(url)).hostname)
  } catch {
    return false
  }
}

/** The Judge0 URL to use, or '' when none is set or it points at a paid host. */
export function usableJudge0Url(url = process.env.JUDGE0_API_URL) {
  return url && !isPaidJudge0Url(url) ? String(url) : ''
}

export function getEnvConfig() {
  loadEnvFile()
  return {
    port: Number(process.env.PORT || 3001),
    dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './database/oj.sqlite'),
    // Turso / libSQL (persistent database for serverless hosts). The Vercel Turso integration sets
    // TURSO_DATABASE_URL and TURSO_AUTH_TOKEN; LIBSQL_* names are accepted too.
    tursoUrl: process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '',
    tursoAuthToken: process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || '',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    // Daily cap on NIBI's Gemini calls, kept below the free tier's daily quota
    geminiDailyLimit: Math.max(0, Math.floor(Number(process.env.GEMINI_DAILY_LIMIT ?? 200)) || 0),
    allowedOrigins: process.env.ALLOWED_ORIGINS || '',
    hstsMaxAge: Number(process.env.HSTS_MAX_AGE || 300),
    isProduction: process.env.NODE_ENV === 'production',
    judge0ApiUrl: usableJudge0Url(),
    judge0ApiKey: process.env.JUDGE0_API_KEY || '',
  }
}
