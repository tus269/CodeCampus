// @vitest-environment node
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'

vi.mock('../../../server/chat/mentor.js', async (importOriginal) => ({
  ...await importOriginal<Record<string, unknown>>(),
  requestMentorReply: async () => ({ source: 'gemini', reply: 'A sample model hint.' }),
}))

describe('Per-user chat & submission access control', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p0-iso-'))
    dbPath = path.join(tmpDir, 'iso.sqlite')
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

  it('isolates AI chat history strictly per authenticated user and prevents guest leaks', async () => {
    const regA = await reqJson('POST', '/api/auth/register', {
      username: 'iso_alice',
      email: 'alice@codecampus.edu',
      password: 'Password123',
    })
    const regB = await reqJson('POST', '/api/auth/register', {
      username: 'iso_bob',
      email: 'bob@codecampus.edu',
      password: 'Password123',
    })
    const cookieA = extractCookie(regA.headers)
    const cookieB = extractCookie(regB.headers)

    // Treat apostrophes and HTML-like text as literal user data.
    const question = "Alice's <b>private hint</b>"
    const postA = await reqJson(
      'POST',
      '/api/chat',
      { problem_id: 2, message: question },
      { Cookie: cookieA }
    )
    expect(postA.status).toBe(200)

    // Alice sees her own history
    const getA = await reqJson('GET', '/api/chat?problem_id=2', undefined, { Cookie: cookieA })
    const msgsA = (getA.json.messages || []) as Array<{ content: string }>
    expect(msgsA.some((m) => m.content === question)).toBe(true)

    // Bob MUST NOT see Alice's chat history
    const getB = await reqJson('GET', '/api/chat?problem_id=2', undefined, { Cookie: cookieB })
    const msgsB = (getB.json.messages || []) as Array<{ content: string }>
    expect(msgsB).toEqual([])

    // Anonymous guest MUST NOT see Alice's chat history or pollute user_id=1
    const getGuest = await reqJson('GET', '/api/chat?problem_id=2')
    expect(getGuest.json.messages).toEqual([])

    const guestCountBefore = (
      db.prepare('SELECT COUNT(*) AS c FROM chat_messages WHERE user_id = 1').get() as { c: number }
    ).c
    const postGuest = await reqJson('POST', '/api/chat', {
      problem_id: 2,
      message: 'Guest anonymous question',
    })
    expect(postGuest.status).toBe(200)
    expect(typeof postGuest.json.reply).toBe('string')
    const guestCountAfter = (
      db.prepare('SELECT COUNT(*) AS c FROM chat_messages WHERE user_id = 1').get() as { c: number }
    ).c
    expect(guestCountAfter).toBe(guestCountBefore)
  })

  it('prevents IDOR on GET /api/submissions/:id, isolates history, and does not pollute user_id=1 on guest submit', async () => {
    const loginA = await reqJson('POST', '/api/auth/login', {
      email: 'alice@codecampus.edu',
      password: 'Password123',
    })
    const loginB = await reqJson('POST', '/api/auth/login', {
      email: 'bob@codecampus.edu',
      password: 'Password123',
    })
    const cookieA = extractCookie(loginA.headers)
    const cookieB = extractCookie(loginB.headers)

    const validJs =
      'function solve(nums, target) { const m = new Map(); for (let i=0;i<nums.length;i++) { if (m.has(target-nums[i])) return [m.get(target-nums[i]), i]; m.set(nums[i], i); } return []; }'

    // Alice submits
    const subA = await reqJson(
      'POST',
      '/api/submissions',
      { problem_id: 2, language: 'JavaScript', code: validJs },
      { Cookie: cookieA }
    )
    expect(subA.status).toBe(200)
    const subAId = String(subA.json.id)

    const numericAId = Number(subAId.replace(/^SUB-/, ''))
    db.prepare('UPDATE submissions SET info = ? WHERE id = ?').run(
      JSON.stringify({ verdict: 'Accepted', expected: 'legacy judge output' }),
      numericAId
    )

    // Owners can read verdicts without receiving private judge fields from legacy rows.
    const readOwn = await reqJson('GET', `/api/submissions/${subAId}`, undefined, {
      Cookie: cookieA,
    })
    expect(readOwn.status).toBe(200)
    expect(readOwn.json.verdict).toBe('Accepted')
    expect(readOwn.json).not.toHaveProperty('expected')
    const exported = await reqJson('GET', '/api/auth/export', undefined, { Cookie: cookieA })
    expect(exported.status).toBe(200)
    expect(exported.json.submissions).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: numericAId }),
    ]))
    expect(JSON.stringify(exported.json.submissions)).not.toContain('legacy judge output')

    // Bob MUST NOT read Alice's submission (IDOR blocked)
    const readOther = await reqJson('GET', `/api/submissions/${subAId}`, undefined, {
      Cookie: cookieB,
    })
    expect([403, 404]).toContain(readOther.status)

    // Guest MUST NOT read Alice's submission
    const readGuest = await reqJson('GET', `/api/submissions/${subAId}`)
    expect([401, 403, 404]).toContain(readGuest.status)

    // Bob submits -> returned history must NOT contain Alice's submission ID
    const subB = await reqJson(
      'POST',
      '/api/submissions',
      { problem_id: 2, language: 'JavaScript', code: 'function solve() { return [0, 0]; }' },
      { Cookie: cookieB }
    )
    expect(subB.status).toBe(200)
    const bobHistory = (subB.json.submissions || []) as Array<{ id: number }>
    expect(bobHistory.some((s) => Number(s.id) === numericAId)).toBe(false)

    // Guest submits -> MUST store user_id = NULL, NEVER user_id = 1
    const user1Before = (
      db.prepare('SELECT COUNT(*) AS c FROM submissions WHERE user_id = 1').get() as { c: number }
    ).c
    const subGuest = await reqJson('POST', '/api/submissions', {
      problem_id: 2,
      language: 'JavaScript',
      code: validJs,
    })
    expect(subGuest.status).toBe(200)
    const guestDetail = await reqJson('GET', `/api/submissions/${subGuest.json.id}`)
    expect(guestDetail.status).toBe(401)
    const user1After = (
      db.prepare('SELECT COUNT(*) AS c FROM submissions WHERE user_id = 1').get() as { c: number }
    ).c
    expect(user1After).toBe(user1Before)
  })
})
