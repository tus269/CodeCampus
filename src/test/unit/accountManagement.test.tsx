import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'
import { useAuth } from '../../hooks/useAuth'
import { getSolvedSlugs, markProblemSolved } from '../../utils/solvedSlugs'
import { safeSet } from '../../utils/storage'

describe('Authentication & user account management', () => {
  let tmpDir: string
  let dbPath: string
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-acct-'))
    dbPath = path.join(tmpDir, 'acct.sqlite')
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

  it('supports login by username, profile update, password change revoking other sessions, and logout-all', async () => {
    // 1. Register user
    const reg = await reqJson('POST', '/api/auth/register', {
      username: 'alice_dev',
      email: 'alice@codecampus.edu',
      password: 'Password123',
    })
    expect(reg.status).toBe(201)
    const cookie1 = extractCookie(reg.headers)

    // 2. Login by username (not just email) creates a second session
    const loginByUsername = await reqJson('POST', '/api/auth/login', {
      email: 'alice_dev',
      password: 'Password123',
    })
    expect(loginByUsername.status).toBe(200)
    const cookie2 = extractCookie(loginByUsername.headers)

    // 3. Update profile displayName via PATCH /api/auth/profile
    const patch = await reqJson(
      'PATCH',
      '/api/auth/profile',
      { displayName: 'Alice Nguyen' },
      { Cookie: cookie1 }
    )
    expect(patch.status).toBe(200)
    expect((patch.json.user as { displayName: string }).displayName).toBe('Alice Nguyen')

    const me = await reqJson('GET', '/api/auth/me', undefined, { Cookie: cookie1 })
    expect(me.status).toBe(200)
    expect((me.json.user as { displayName: string }).displayName).toBe('Alice Nguyen')
    expect(Array.isArray((me.json.user as { solvedSlugs?: string[] }).solvedSlugs)).toBe(true)

    // 4. Change password rejects wrong current password
    const badChange = await reqJson(
      'POST',
      '/api/auth/change-password',
      { currentPassword: 'WrongPassword1', newPassword: 'NewPassword456' },
      { Cookie: cookie1 }
    )
    expect(badChange.status).toBe(401)

    // 5. Change password succeeds and revokes other session (cookie2)
    const okChange = await reqJson(
      'POST',
      '/api/auth/change-password',
      { currentPassword: 'Password123', newPassword: 'NewPassword456' },
      { Cookie: cookie1 }
    )
    expect(okChange.status).toBe(200)
    const rotatedCookie = extractCookie(okChange.headers) || cookie1

    const meOtherDevice = await reqJson('GET', '/api/auth/me', undefined, { Cookie: cookie2 })
    expect(meOtherDevice.json.user).toBeNull()

    // Old password no longer works; new password works
    const oldLogin = await reqJson('POST', '/api/auth/login', {
      email: 'alice@codecampus.edu',
      password: 'Password123',
    })
    expect(oldLogin.status).toBe(401)

    const newLogin = await reqJson('POST', '/api/auth/login', {
      email: 'alice@codecampus.edu',
      password: 'NewPassword456',
    })
    expect(newLogin.status).toBe(200)
    const cookie3 = extractCookie(newLogin.headers)

    // 6. Logout all revokes every session and sends Clear-Site-Data
    const logoutAll = await reqJson('POST', '/api/auth/logout-all', undefined, {
      Cookie: rotatedCookie,
    })
    expect(logoutAll.status).toBe(200)
    expect(logoutAll.headers['clear-site-data']).toContain('"cookies"')

    const me3 = await reqJson('GET', '/api/auth/me', undefined, { Cookie: cookie3 })
    expect(me3.json.user).toBeNull()
  })

  it('blocks cross-site CSRF state-changing API requests via Sec-Fetch-Site', async () => {
    const res = await reqJson(
      'POST',
      '/api/auth/logout',
      {},
      {
        'Sec-Fetch-Site': 'cross-site',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
      }
    )
    expect(res.status).toBe(403)
    expect(String(res.headers.vary || '')).toContain('Sec-Fetch-Site')
  })

  it('does NOT auto-login as Alex Chen after logout or when backend /api/auth/me returns null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/api/auth/me')) {
          return new Response(JSON.stringify({ user: null }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      })
    )

    // Pre-seed a logged-in user, then logout
    safeSet('auth_user', {
      id: '42',
      username: 'alice_dev',
      displayName: 'Alice',
      email: 'alice@codecampus.edu',
      isDemo: false,
      avatarInitials: 'AL',
    })

    const { result } = renderHook(() => useAuth())

    await waitFor(() => {
      expect(result.current.user).toBeNull()
    })

    await act(async () => {
      await result.current.logout()
    })
    expect(result.current.user).toBeNull()
  })

  it('isolates solved problem slugs per user account in localStorage', () => {
    // Account A solves 'coin-change'
    safeSet('auth_user', {
      id: 'user_a',
      username: 'user_a',
      displayName: 'User A',
      email: 'a@codecampus.edu',
      isDemo: false,
      avatarInitials: 'UA',
    })
    markProblemSolved('coin-change')
    expect(getSolvedSlugs()).toContain('coin-change')

    // Switch to Account B -> should NOT see Account A's 'coin-change'
    safeSet('auth_user', {
      id: 'user_b',
      username: 'user_b',
      displayName: 'User B',
      email: 'b@codecampus.edu',
      isDemo: false,
      avatarInitials: 'UB',
    })
    expect(getSolvedSlugs()).not.toContain('coin-change')
  })
})
