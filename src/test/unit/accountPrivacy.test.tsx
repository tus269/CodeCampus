import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { act, renderHook } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'
import { useAuth } from '../../hooks/useAuth'

vi.mock('../../../server/chat/mentor.js', async (importOriginal) => ({
  ...await importOriginal<Record<string, unknown>>(),
  requestMentorReply: async () => ({ source: 'gemini', reply: 'A sample model hint.' }),
}))

describe('Privacy: no PII in localStorage, data export & account deletion', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p1-priv-'))
    dbPath = path.join(tmpDir, 'priv.sqlite')
    db = (await initDatabase(dbPath))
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

  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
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

  it('exports all user data via GET /api/auth/export and erases everything via DELETE /api/auth/account', async () => {
    // Unauthenticated export blocked
    const unauthExp = await reqJson('GET', '/api/auth/export')
    expect(unauthExp.status).toBe(401)

    const reg = await reqJson('POST', '/api/auth/register', {
      username: 'priv_user',
      email: 'priv_user@codecampus.edu',
      password: 'Password123',
    })
    const cookie = extractCookie(reg.headers)
    const userId = Number((reg.json.user as { id: string }).id)

    // Create data across submissions, chat, community, and progress
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 1,
        language: 'JavaScript',
        code: 'function solve() { return "Hello, CodeCampus!"; }',
      },
      { Cookie: cookie }
    )
    await reqJson(
      'POST',
      '/api/chat',
      { problem_id: 1, message: 'My private question' },
      { Cookie: cookie }
    )
    await reqJson(
      'POST',
      '/api/community/posts',
      { title: 'My post to export', excerpt: 'Exportable content here.' },
      { Cookie: cookie }
    )
    await reqJson('POST', '/api/progress/lessons', { lessonId: 'pf-1' }, { Cookie: cookie })

    // Export data
    const exp = await reqJson('GET', '/api/auth/export', undefined, { Cookie: cookie })
    expect(exp.status).toBe(200)
    expect(String(exp.headers['cache-control'] || '')).toContain('no-store')
    const profile = exp.json.profile as Record<string, unknown>
    expect(profile.email).toBe('priv_user@codecampus.edu')
    expect(profile.password_hash).toBeUndefined()
    expect((exp.json.submissions as unknown[]).length).toBe(1)
    expect((exp.json.chatMessages as unknown[]).length).toBe(2)
    expect((exp.json.communityPosts as unknown[]).length).toBe(1)
    expect(exp.json.completedLessons).toContain('pf-1')

    // Wrong password cannot delete account
    const badDel = await reqJson(
      'DELETE',
      '/api/auth/account',
      { password: 'WrongPassword1' },
      { Cookie: cookie }
    )
    expect(badDel.status).toBe(401)

    // Correct password erases account + all linked records
    const okDel = await reqJson(
      'DELETE',
      '/api/auth/account',
      { password: 'Password123' },
      { Cookie: cookie }
    )
    expect(okDel.status).toBe(200)
    expect(okDel.headers['clear-site-data']).toContain('"cookies"')

    expect((await db.get('SELECT id FROM users WHERE id = ?', userId))).toBeUndefined()
    expect(
      ((await db.get('SELECT COUNT(*) AS c FROM submissions WHERE user_id = ?', userId)) as { c: number }).c
    ).toBe(0)
    expect(
      ((await db.get('SELECT COUNT(*) AS c FROM chat_messages WHERE user_id = ?', userId)) as { c: number }).c
    ).toBe(0)
    expect(
      ((await db.get('SELECT COUNT(*) AS c FROM community_posts WHERE user_id = ?', userId)) as { c: number }).c
    ).toBe(0)
  })

  it('never stores user email or PII in localStorage when logging in via useAuth', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/api/auth/login')) {
          return new Response(
            JSON.stringify({
              user: {
                id: '99',
                username: 'secure_dev',
                displayName: 'Secure Dev',
                email: 'secret_pii@codecampus.edu',
                isDemo: false,
                avatarInitials: 'SD',
                solvedSlugs: ['two-sum'],
                xp: 40,
                level: 1,
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({ user: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      const res = await result.current.login('secret_pii@codecampus.edu', 'Password123')
      expect(res.ok).toBe(true)
    })

    expect(result.current.user?.email).toBe('secret_pii@codecampus.edu')

    // Assert NO localStorage entry contains the user's email or legacy auth_user PII blob
    expect(localStorage.getItem('codecampus:auth_user')).toBeNull()
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || ''
      const v = localStorage.getItem(k) || ''
      expect(v).not.toContain('secret_pii@codecampus.edu')
    }
  })
})
