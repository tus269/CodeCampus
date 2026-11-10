// File: server/db/sqlite.js
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { getEnvConfig } from '../config/env.js'

let dbInstance = null

export function initDatabase() {
  if (dbInstance) return dbInstance

  const { dbPath } = getEnvConfig()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)

  const migrationPath = path.resolve(
    process.cwd(),
    './database/migrations/001_add_oj_schema.sql'
  )
  if (fs.existsSync(migrationPath)) {
    db.exec(fs.readFileSync(migrationPath, 'utf8'))
  }

  dbInstance = db
  return db
}
