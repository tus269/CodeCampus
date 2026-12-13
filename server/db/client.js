// File: server/db/client.js
// Async database facade shared by every route. Two drivers sit behind the same API:
//   - SqliteDriver: Node's built-in node:sqlite, for local development, tests and Docker with a volume
//   - LibsqlDriver: libSQL over HTTP (Turso), used when TURSO_DATABASE_URL is set. Serverless hosts
//     such as Vercel have no persistent disk, so a file-based SQLite there loses data on every cold
//     start and is not shared between instances.
// Both speak SQLite SQL, so schema, migrations and queries are identical.
//
// API (all methods return promises):
//   db.get(sql, ...params)   -> first row as a plain object, or undefined
//   db.all(sql, ...params)   -> array of plain objects
//   db.run(sql, ...params)   -> { lastInsertRowid: number, changes: number }
//   db.exec(script)          -> runs one or more ;-separated statements
//   db.transaction(fn)       -> runs fn(tx) atomically; tx has get/all/run
//   db.close()

import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

class SqliteDriver {
  constructor(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    this.db = new DatabaseSync(file)
    // WAL allows concurrent readers during writes
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec('PRAGMA synchronous = NORMAL;')
    this.db.exec('PRAGMA busy_timeout = 5000;')
    this.db.exec('PRAGMA foreign_keys = ON;')
    // While a transaction is open, other callers wait so their statements are not swallowed by it
    this.lock = Promise.resolve()
    this.kind = 'sqlite'
  }

  async idle() {
    await this.lock
  }

  getNow(sql, params) {
    return this.db.prepare(sql).get(...params) ?? undefined
  }

  allNow(sql, params) {
    return this.db.prepare(sql).all(...params)
  }

  runNow(sql, params) {
    const r = this.db.prepare(sql).run(...params)
    return { lastInsertRowid: Number(r.lastInsertRowid ?? 0), changes: Number(r.changes ?? 0) }
  }

  async get(sql, ...params) {
    await this.idle()
    return this.getNow(sql, params)
  }

  async all(sql, ...params) {
    await this.idle()
    return this.allNow(sql, params)
  }

  async run(sql, ...params) {
    await this.idle()
    return this.runNow(sql, params)
  }

  async exec(script) {
    await this.idle()
    this.db.exec(script)
  }

  async transaction(fn) {
    const previous = this.lock
    let release
    this.lock = new Promise((resolve) => {
      release = resolve
    })
    await previous
    this.db.exec('BEGIN;')
    const tx = {
      get: async (sql, ...params) => this.getNow(sql, params),
      all: async (sql, ...params) => this.allNow(sql, params),
      run: async (sql, ...params) => this.runNow(sql, params),
    }
    try {
      const result = await fn(tx)
      this.db.exec('COMMIT;')
      return result
    } catch (err) {
      this.db.exec('ROLLBACK;')
      throw err
    } finally {
      release()
    }
  }

  async close() {
    await this.idle()
    this.db.close()
  }
}

function toRows(rs) {
  return rs.rows.map((row) => Object.fromEntries(rs.columns.map((col, i) => [col, row[i]])))
}

function toRunResult(rs) {
  return {
    lastInsertRowid: rs.lastInsertRowid === undefined ? 0 : Number(rs.lastInsertRowid),
    changes: Number(rs.rowsAffected ?? 0),
  }
}

class LibsqlDriver {
  constructor(client) {
    this.client = client
    this.kind = 'libsql'
  }

  async all(sql, ...params) {
    return toRows(await this.client.execute({ sql, args: params }))
  }

  async get(sql, ...params) {
    return (await this.all(sql, ...params))[0]
  }

  async run(sql, ...params) {
    return toRunResult(await this.client.execute({ sql, args: params }))
  }

  async exec(script) {
    await this.client.executeMultiple(script)
  }

  async transaction(fn) {
    const t = await this.client.transaction('write')
    const tx = {
      all: async (sql, ...params) => toRows(await t.execute({ sql, args: params })),
      get: async (sql, ...params) => toRows(await t.execute({ sql, args: params }))[0],
      run: async (sql, ...params) => toRunResult(await t.execute({ sql, args: params })),
    }
    try {
      const result = await fn(tx)
      await t.commit()
      return result
    } catch (err) {
      await t.rollback().catch(() => {})
      throw err
    } finally {
      t.close()
    }
  }

  async close() {
    this.client.close()
  }
}

export function openSqlite(file) {
  return new SqliteDriver(file)
}

export async function openLibsql({ url, authToken }) {
  // Remote (Turso): the web client talks HTTP only, no native module, works in serverless functions.
  // file: URLs (test runs with DB_DRIVER=libsql) need the full client with its native libSQL.
  const { createClient } = url.startsWith('file:')
    ? await import('@libsql/client')
    : await import('@libsql/client/web')
  return new LibsqlDriver(createClient({ url, authToken, intMode: 'number' }))
}
