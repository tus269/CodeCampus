// File: server/db/sqlite.js
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { getEnvConfig } from '../config/env.js'

const dbInstances = new Map()

export function initDatabase(customDbPath) {
  const { dbPath: defaultDbPath } = getEnvConfig()
  const resolvedPath = path.resolve(customDbPath || defaultDbPath)

  if (dbInstances.has(resolvedPath)) {
    return dbInstances.get(resolvedPath)
  }

  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true })
  const db = new DatabaseSync(resolvedPath)

  // Production concurrency pragmas: WAL allows concurrent readers during writes
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA synchronous = NORMAL;')
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec('PRAGMA foreign_keys = ON;')

  // Track applied migrations so each .sql file runs once and safely in a transaction
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  const appliedSet = new Set(
    db
      .prepare('SELECT filename FROM schema_migrations')
      .all()
      .map((row) => String(row.filename))
  )

  // MIGRATIONS_DIR lets containers keep migrations outside the persistent DB volume, so a mounted
  // volume can never hide migrations shipped with a newer image.
  const migrationsDir = path.resolve(
    process.cwd(),
    process.env.MIGRATIONS_DIR || './database/migrations'
  )
  if (fs.existsSync(migrationsDir)) {
    const sqlFiles = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()
    const recordMigration = db.prepare('INSERT OR IGNORE INTO schema_migrations (filename) VALUES (?)')
    for (const file of sqlFiles) {
      if (appliedSet.has(file)) continue
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
      db.exec('BEGIN;')
      try {
        db.exec(sql)
        recordMigration.run(file)
        db.exec('COMMIT;')
      } catch (err) {
        db.exec('ROLLBACK;')
        throw err
      }
    }
  }

  // Safely add auth columns to existing users tables without breaking old databases
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
  if (!userCols.includes('password_hash')) {
    db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT DEFAULT '';")
  }
  if (!userCols.includes('display_name')) {
    db.exec("ALTER TABLE users ADD COLUMN display_name TEXT DEFAULT '';")
  }

  dbInstances.set(resolvedPath, db)
  return db
}

export function closeDatabase(customDbPath) {
  const { dbPath: defaultDbPath } = getEnvConfig()
  const resolvedPath = path.resolve(customDbPath || defaultDbPath)
  const db = dbInstances.get(resolvedPath)
  if (db) {
    db.close()
    dbInstances.delete(resolvedPath)
  }
}
