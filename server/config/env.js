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

export function getEnvConfig() {
  loadEnvFile()
  return {
    port: Number(process.env.PORT || 3001),
    dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './database/oj.sqlite'),
    geminiApiKey: process.env.GEMINI_API_KEY || '',
  }
}
