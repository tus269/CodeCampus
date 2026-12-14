// @vitest-environment node
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createJudgeQueue, evaluateSubmission } from '../../../server/judge/evaluator.js'

describe('Platform API: auth flow, judge & queue', () => {
  let tmpDir: string
  let dbPath: string
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-2e-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    const db = (await initDatabase(dbPath))
    const apiMiddleware = createApiMiddleware(db)
    const handler = createRequestHandler({
      apiMiddleware,
      distDir: tmpDir,
      db,
      allowedOrigins: ['https://codecampus.edu.vn'],
      isProduction: false,
    })
    server = http.createServer(handler)
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address()
        port = typeof addr === 'object' && addr ? addr.port : 0
        resolve()
      })
    })
  })

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  function reqJson(
    method: string,
    reqPath: string,
    body?: unknown,
    headers: Record<string, string> = {}
  ) {
    return new Promise<{
      status: number
      headers: http.IncomingHttpHeaders
      json: Record<string, unknown>
    }>((resolve, reject) => {
      const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: reqPath,
          method,
          headers: {
            ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) } : {}),
            ...headers,
          },
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8')
            resolve({
              status: res.statusCode || 0,
              headers: res.headers,
              json: raw ? JSON.parse(raw) : {},
            })
          })
        }
      )
      req.on('error', reject)
      if (payload) req.write(payload)
      req.end()
    })
  }

  // WAL/busy_timeout are local-file SQLite tuning; Turso (libSQL driver) manages its own storage
  it.skipIf(process.env.DB_DRIVER === 'libsql')('enables SQLite WAL mode, busy_timeout >= 5000, and creates sessions table', async () => {
    const db = (await initDatabase(dbPath))
    const journalMode = (await db.get('PRAGMA journal_mode')) as { journal_mode: string }
    const busyTimeout = (await db.get('PRAGMA busy_timeout')) as { timeout: number }
    const sessionsTable = (await db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='sessions'")) as { name?: string } | undefined

    expect(journalMode.journal_mode.toLowerCase()).toBe('wal')
    expect(busyTimeout.timeout).toBeGreaterThanOrEqual(5000)
    expect(sessionsTable?.name).toBe('sessions')
  })

  it('supports real register, login, session cookie (__Host- on HTTPS), /me, and logout with Clear-Site-Data', async () => {
    const reg = await reqJson(
      'POST',
      '/api/auth/register',
      { username: 'tdd_coder', email: 'tdd@codecampus.edu', password: 'Password123' },
      { 'X-Forwarded-Proto': 'https' }
    )
    expect(reg.status).toBe(201)
    expect((reg.json.user as { username: string }).username).toBe('tdd_coder')

    const setCookie = Array.isArray(reg.headers['set-cookie'])
      ? reg.headers['set-cookie'][0]
      : String(reg.headers['set-cookie'] || '')
    expect(setCookie).toContain('__Host-session=')
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('Secure')
    expect(setCookie).toContain('SameSite=Lax')

    const cookiePair = setCookie.split(';')[0]
    const me = await reqJson('GET', '/api/auth/me', undefined, { Cookie: cookiePair })
    expect(me.status).toBe(200)
    expect((me.json.user as { email: string }).email).toBe('tdd@codecampus.edu')

    // Wrong password rejected
    const badLogin = await reqJson('POST', '/api/auth/login', {
      email: 'tdd@codecampus.edu',
      password: 'WrongPassword1',
    })
    expect(badLogin.status).toBe(401)

    // Logout clears session & sends Clear-Site-Data
    const logout = await reqJson('POST', '/api/auth/logout', undefined, { Cookie: cookiePair })
    expect(logout.status).toBe(200)
    expect(logout.headers['clear-site-data']).toContain('"cookies"')
    expect(logout.headers['clear-site-data']).toContain('"storage"')

    const meAfterLogout = await reqJson('GET', '/api/auth/me', undefined, { Cookie: cookiePair })
    expect(meAfterLogout.json.user).toBeNull()
  })

  it('evaluates submissions honestly (rejects empty code, catches TLE in JS VM sandbox, passes valid JS)', async () => {
    const empty = await evaluateSubmission({ language: 'JavaScript', code: '   ', samples: [] })
    expect(empty.status).toBe('Compile Error')

    const tle = await evaluateSubmission({
      language: 'JavaScript',
      code: 'while (true) {}',
      samples: [],
      timeLimitMs: 120,
    })
    expect(tle.status).toBe('Time Limit Exceeded')

    const ok = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { return "Hello, CodeCampus!"; }',
      testCases: [{ caseIndex: 1, args: [], expected: 'Hello, CodeCampus!', isSample: true, compareMode: 'exact' }],
      timeLimitMs: 500,
    })
    expect(ok.status).toBe('Accepted')
    expect(ok.judgeMode).toBe('sandbox-vm')
    expect(typeof ok.runtime_ms).toBe('number')
  })

  it('limits concurrent judge tasks cleanly via createJudgeQueue', async () => {
    const queue = createJudgeQueue({ concurrency: 2, maxQueueSize: 10 })
    let active = 0
    let maxActive = 0
    const results = await Promise.all(
      [1, 2, 3, 4].map((n) =>
        queue.enqueue(async () => {
          active += 1
          maxActive = Math.max(maxActive, active)
          await new Promise((r) => setTimeout(r, 25))
          active -= 1
          return n * 2
        })
      )
    )
    expect(results).toEqual([2, 4, 6, 8])
    expect(maxActive).toBeLessThanOrEqual(2)
  })

  it('exposes GET /healthz with DB status and uptime', async () => {
    const res = await reqJson('GET', '/healthz')
    expect(res.status).toBe(200)
    expect(res.json.status).toBe('ok')
    expect(res.json.db).toBe('ok')
    expect(typeof res.json.uptimeSeconds).toBe('number')

    // Same check under /api for hosts that only route /api/* to the server (Vercel)
    const apiRes = await reqJson('GET', '/api/healthz')
    expect(apiRes.status).toBe(200)
    expect(apiRes.json.db).toBe('ok')
  })
})
