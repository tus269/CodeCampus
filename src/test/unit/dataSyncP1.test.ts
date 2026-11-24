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

describe('P1 Data Sync: GET /api/submissions & GET /api/problems', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p1-sync-'))
    dbPath = path.join(tmpDir, 'sync.sqlite')
    db = initDatabase(dbPath)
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
    closeDatabase(dbPath)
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
            ...(payload
              ? { 'Content-Type': 'application/json', 'Content-Length': String(payload.length) }
              : {}),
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

  function extractCookie(headers: http.IncomingHttpHeaders): string {
    const raw = Array.isArray(headers['set-cookie'])
      ? headers['set-cookie'][0]
      : String(headers['set-cookie'] || '')
    return raw.split(';')[0]
  }

  it('returns all 65 problems in both problems and data keys with real testCaseCount', async () => {
    const res = await reqJson('GET', '/api/problems')
    expect(res.status).toBe(200)
    const problems = res.json.problems as Array<{ id: number; slug: string; testCaseCount: number }>
    const data = res.json.data as Array<{ id: number; slug: string; testCaseCount: number }>
    expect(Array.isArray(problems)).toBe(true)
    expect(Array.isArray(data)).toBe(true)
    expect(problems.length).toBe(65)
    expect(data.length).toBe(65)
    expect(problems.every((p) => Number(p.testCaseCount) >= 2)).toBe(true)
  })

  it('returns per-user SQLite submission history via GET /api/submissions with problem_id filter', async () => {
    const regA = await reqJson('POST', '/api/auth/register', {
      username: 'sync_alice',
      email: 'sync_alice@codecampus.edu',
      password: 'Password123',
    })
    const regB = await reqJson('POST', '/api/auth/register', {
      username: 'sync_bob',
      email: 'sync_bob@codecampus.edu',
      password: 'Password123',
    })
    const cookieA = extractCookie(regA.headers)
    const cookieB = extractCookie(regB.headers)

    // Guest gets empty list + authenticated: false
    const guestSubs = await reqJson('GET', '/api/submissions')
    expect(guestSubs.status).toBe(200)
    expect(guestSubs.json.authenticated).toBe(false)
    expect(guestSubs.json.submissions).toEqual([])

    // Alice submits on problem 1 and problem 2
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 1,
        language: 'JavaScript',
        code: 'function solve() { return "Hello, CodeCampus!"; }',
      },
      { Cookie: cookieA }
    )
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 2,
        language: 'JavaScript',
        code: 'function solve() { return [0, 0]; }',
      },
      { Cookie: cookieA }
    )

    // Bob submits on problem 1
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 1,
        language: 'JavaScript',
        code: 'function solve() { return "wrong"; }',
      },
      { Cookie: cookieB }
    )

    // Alice fetches all her submissions from SQLite
    const aliceAll = await reqJson('GET', '/api/submissions', undefined, { Cookie: cookieA })
    expect(aliceAll.status).toBe(200)
    expect(aliceAll.json.authenticated).toBe(true)
    const aliceList = aliceAll.json.submissions as Array<{
      id: string
      problemId: number
      problemSlug: string
      verdict: string
      code: string
    }>
    expect(aliceList.length).toBe(2)
    expect(aliceList[0].problemSlug).toBe('two-sum')
    expect(aliceList[0].verdict).toBe('Wrong Answer')
    expect(aliceList[1].problemSlug).toBe('hello-world')
    expect(aliceList[1].verdict).toBe('Accepted')
    expect(aliceList[1].code).toContain('Hello, CodeCampus!')

    // Filter by problem_id=1
    const aliceProb1 = await reqJson('GET', '/api/submissions?problem_id=1', undefined, {
      Cookie: cookieA,
    })
    const aliceP1List = aliceProb1.json.submissions as Array<{ problemId: number }>
    expect(aliceP1List.length).toBe(1)
    expect(aliceP1List[0].problemId).toBe(1)

    // Bob only sees his 1 submission
    const bobAll = await reqJson('GET', '/api/submissions', undefined, { Cookie: cookieB })
    const bobList = bobAll.json.submissions as Array<{ verdict: string }>
    expect(bobList.length).toBe(1)
    expect(bobList[0].verdict).toBe('Wrong Answer')
  })
})
