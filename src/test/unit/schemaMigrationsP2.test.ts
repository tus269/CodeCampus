// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'

describe('P2 Schema & Persistence Hygiene: schema_migrations, User Indexes & Integrity', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p2-mig-'))
    dbPath = path.join(tmpDir, 'mig.sqlite')
    db = initDatabase(dbPath)
  })

  afterAll(() => {
    closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('tracks applied SQL migrations in schema_migrations and skips re-running them on restart', () => {
    const applied = db
      .prepare('SELECT filename FROM schema_migrations ORDER BY filename ASC')
      .all() as Array<{ filename: string }>
    const names = applied.map((r) => r.filename)

    expect(names).toContain('001_add_oj_schema.sql')
    expect(names).toContain('002_auth_and_indexes.sql')
    expect(names).toContain('003_problem_test_cases.sql')
    expect(names).toContain('004_complete_problems_and_test_cases.sql')
    expect(names).toContain('005_community_progress_and_indexes.sql')

    // Re-open DB cleanly: count remains identical and no error thrown
    closeDatabase(dbPath)
    db = initDatabase(dbPath)
    const afterReopen = db
      .prepare('SELECT filename FROM schema_migrations ORDER BY filename ASC')
      .all() as Array<{ filename: string }>
    expect(afterReopen.map((r) => r.filename)).toEqual(names)
  })

  it('creates all required per-user indexes and passes SQLite integrity & foreign key checks', () => {
    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index'")
      .all() as Array<{ name: string }>
    const indexNames = new Set(indexes.map((i) => i.name))

    expect(indexNames.has('idx_submissions_user_time')).toBe(true)
    expect(indexNames.has('idx_submissions_user_result')).toBe(true)
    expect(indexNames.has('idx_chat_user_problem')).toBe(true)
    expect(indexNames.has('idx_community_posts_time')).toBe(true)
    expect(indexNames.has('idx_community_comments_post')).toBe(true)

    const fkErrors = db.prepare('PRAGMA foreign_key_check').all()
    const integrity = db.prepare('PRAGMA integrity_check').all() as Array<{
      integrity_check: string
    }>
    expect(fkErrors).toEqual([])
    expect(integrity[0]?.integrity_check).toBe('ok')
  })
})
