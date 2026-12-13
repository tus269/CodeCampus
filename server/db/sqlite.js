// File: server/db/sqlite.js
// Opens the database (Turso when TURSO_DATABASE_URL is set, otherwise a local SQLite file) and
// applies pending migrations. Each distinct database is opened once per process.
import fs from 'node:fs'
import path from 'node:path'
import { getEnvConfig } from '../config/env.js'
import { openLibsql, openSqlite } from './client.js'

const dbInstances = new Map()

function resolveTarget(customDbPath) {
  const { dbPath, tursoUrl, tursoAuthToken } = getEnvConfig()
  // An explicit path (tests, scripts) always means a local file
  if (!customDbPath && tursoUrl) {
    return { key: `libsql:${tursoUrl}`, open: () => openLibsql({ url: tursoUrl, authToken: tursoAuthToken }) }
  }
  const file = path.resolve(customDbPath || dbPath)
  // DB_DRIVER=libsql runs a local file through the libSQL driver, so the whole test suite can
  // exercise the same code path Turso uses in production
  if (process.env.DB_DRIVER === 'libsql') {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const url = 'file:' + file.replace(/\\/g, '/')
    return { key: `libsql:${url}`, open: () => openLibsql({ url }) }
  }
  return { key: `file:${file}`, open: async () => openSqlite(file) }
}

async function runMigrations(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
  const applied = new Set(
    (await db.all('SELECT filename FROM schema_migrations')).map((row) => String(row.filename))
  )

  // MIGRATIONS_DIR lets containers keep migrations outside the persistent DB volume, so a mounted
  // volume can never hide migrations shipped with a newer image.
  const migrationsDir = path.resolve(process.cwd(), process.env.MIGRATIONS_DIR || './database/migrations')
  if (fs.existsSync(migrationsDir)) {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
    for (const file of files) {
      if (applied.has(file)) continue
      if (!/^[\w.-]+$/.test(file)) throw new Error(`Unexpected migration file name: ${file}`)
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
      // One script = one transaction, on both drivers (libSQL runs it as a single stream)
      try {
        await db.exec(
          `BEGIN;\n${sql}\n;INSERT OR IGNORE INTO schema_migrations (filename) VALUES ('${file}');\nCOMMIT;`
        )
      } catch (err) {
        await db.exec('ROLLBACK;').catch(() => {})
        throw err
      }
    }
  }

  // Safely add auth columns to existing users tables without breaking old databases
  const userCols = (await db.all('PRAGMA table_info(users)')).map((c) => c.name)
  if (!userCols.includes('password_hash')) {
    await db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT DEFAULT '';")
  }
  if (!userCols.includes('display_name')) {
    await db.exec("ALTER TABLE users ADD COLUMN display_name TEXT DEFAULT '';")
  }
}

/**
 * Returns the ready database. Concurrent callers (e.g. several requests on a cold start) share the
 * same opening + migration.
 */
export function initDatabase(customDbPath) {
  const { key, open } = resolveTarget(customDbPath)
  if (!dbInstances.has(key)) {
    const ready = (async () => {
      const db = await open()
      await runMigrations(db)
      return db
    })()
    // A failed open must not be cached forever
    ready.catch(() => dbInstances.delete(key))
    dbInstances.set(key, ready)
  }
  return dbInstances.get(key)
}

export async function closeDatabase(customDbPath) {
  const { key } = resolveTarget(customDbPath)
  const ready = dbInstances.get(key)
  if (!ready) return
  dbInstances.delete(key)
  const db = await ready.catch(() => null)
  if (db) await db.close()
}
