// @vitest-environment node
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'

describe('Production routing: SPA pages vs unknown API endpoints', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-deploy-'))
    const distDir = path.join(tmpDir, 'dist')
    fs.mkdirSync(distDir)
    fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><html><body><div id="root"></div></body></html>')
    dbPath = path.join(tmpDir, 'test.sqlite')
    const db = (await initDatabase(dbPath))
    server = http.createServer(
      createRequestHandler({ apiMiddleware: createApiMiddleware(db), distDir, db, allowedOrigins: [] })
    )
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('serves index.html for client-side routes', async () => {
    for (const route of ['/', '/problems', '/problems/two-sum', '/some/unknown/page']) {
      const res = await fetch(`${baseUrl}${route}`)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/html')
    }
  })

  it('serves real problem statements with only public sample cases', async () => {
    const response = await fetch(`${baseUrl}/api/problems/binary-search`)
    expect(response.status).toBe(200)
    const { problem } = await response.json()
    expect(problem).toMatchObject({ slug: 'binary-search', description: expect.any(String) })

    const db = (await initDatabase(dbPath))
    const rows = (await db.all('SELECT args_json, expected_json FROM problem_test_cases WHERE problem_id = ? AND is_sample = 1 ORDER BY case_index', problem.id)) as { args_json: string; expected_json: string }[]
    expect(rows.length).toBeGreaterThan(0)
    expect(problem.samples).toEqual(rows.map((row) => ({
      args: JSON.parse(row.args_json),
      expected: JSON.parse(row.expected_json),
    })))
    const missing = await fetch(`${baseUrl}/api/problems/valid-but-absent-slug`)
    expect(missing.status).toBe(404)
  })

  it('answers unknown /api endpoints with a JSON 404 instead of the SPA shell', async () => {
    for (const route of ['/api', '/api/nope', '/api/auth/does-not-exist', '/api/problems/extra/path']) {
      const res = await fetch(`${baseUrl}${route}`)
      expect(res.status).toBe(404)
      expect(res.headers.get('content-type')).toContain('application/json')
      expect(await res.json()).toEqual({ error: 'Endpoint not found' })
    }
  })
})

describe('Seed data does not leak into a real deployment', () => {
  it('a fresh database has no placeholder users', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-seed-'))
    const file = path.join(tmp, 'fresh.sqlite')
    try {
      const db = (await initDatabase(file))
      expect((await db.get('SELECT COUNT(*) AS c FROM users')).c).toBe(0)
      expect((await db.get("SELECT COUNT(*) AS c FROM users WHERE username = 'alex_chen'")).c).toBe(0)
      // The problem bank itself is still seeded
      expect((await db.get('SELECT COUNT(*) AS c FROM problems')).c).toBe(65)
      await closeDatabase(file)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
