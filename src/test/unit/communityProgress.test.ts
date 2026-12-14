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

describe('Leaderboard, community, contests & learning progress', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p1-persist-'))
    dbPath = path.join(tmpDir, 'persist.sqlite')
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

  it('computes real SQLite leaderboard rankings reflecting solved problems and XP', async () => {
    const reg = await reqJson('POST', '/api/auth/register', {
      username: 'top_coder',
      email: 'top_coder@codecampus.edu',
      password: 'Password123',
    })
    const cookie = extractCookie(reg.headers)

    // Solve Two Sum (#2, 40 XP) and Maximum Subarray (#7, 80 XP)
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 2,
        language: 'JavaScript',
        code: 'function solve(nums, t){ const m=new Map(); for(let i=0;i<nums.length;i++){ if(m.has(t-nums[i])) return [m.get(t-nums[i]),i]; m.set(nums[i],i);} return []; }',
      },
      { Cookie: cookie }
    )
    await reqJson(
      'POST',
      '/api/submissions',
      {
        problem_id: 7,
        language: 'JavaScript',
        code: 'function solve(nums){ let best=nums[0],cur=nums[0]; for(let i=1;i<nums.length;i++){ cur=Math.max(nums[i],cur+nums[i]); best=Math.max(best,cur);} return best; }',
      },
      { Cookie: cookie }
    )

    const lb = await reqJson('GET', '/api/leaderboard', undefined, { Cookie: cookie })
    expect(lb.status).toBe(200)
    const rows = lb.json.leaderboard as Array<{ username: string; solved: number; xp: number }>
    const topCoder = rows.find((r) => r.username === 'top_coder')
    expect(topCoder).toBeDefined()
    expect(topCoder?.solved).toBe(2)
    expect(topCoder?.xp).toBe(120)
  })

  it('persists community posts, upvotes, and comments in SQLite across requests', async () => {
    const login = await reqJson('POST', '/api/auth/login', {
      email: 'top_coder@codecampus.edu',
      password: 'Password123',
    })
    const cookie = extractCookie(login.headers)

    // Unauthenticated post rejected with 401
    const unauthPost = await reqJson('POST', '/api/community/posts', {
      title: 'Guest spam',
      excerpt: 'Should fail',
    })
    expect(unauthPost.status).toBe(401)

    // Authenticated post persists
    const createRes = await reqJson(
      'POST',
      '/api/community/posts',
      {
        category: 'Solution Showcase',
        title: 'O(n) Kadane explanation',
        excerpt: 'Track running sum and reset on negative prefix.',
        codeSnippet: 'let best = nums[0];',
        tags: ['DP', 'Arrays'],
      },
      { Cookie: cookie }
    )
    expect(createRes.status).toBe(201)
    const postId = Number((createRes.json.post as { id: number }).id)
    expect(postId).toBeGreaterThan(0)

    // Toggle upvote
    const vote1 = await reqJson('POST', `/api/community/posts/${postId}/vote`, {}, { Cookie: cookie })
    expect(vote1.status).toBe(200)
    expect(vote1.json.upvoted).toBe(true)
    // A new post has 0 votes; the author's own upvote is the first real vote
    expect(vote1.json.upvotes).toBe(1)

    // Add comment
    const commentRes = await reqJson(
      'POST',
      `/api/community/posts/${postId}/comments`,
      { content: 'Great concise breakdown!' },
      { Cookie: cookie }
    )
    expect(commentRes.status).toBe(201)

    // Re-fetch list confirms full persistence
    const listRes = await reqJson('GET', '/api/community/posts', undefined, { Cookie: cookie })
    expect(listRes.status).toBe(200)
    const posts = listRes.json.posts as Array<{
      id: number
      title: string
      upvotes: number
      comments: Array<{ text: string }>
    }>
    const saved = posts.find((p) => p.id === postId)
    expect(saved?.title).toBe('O(n) Kadane explanation')
    expect(saved?.upvotes).toBe(1)
    expect(saved?.comments.some((c) => c.text === 'Great concise breakdown!')).toBe(true)
  })

  it('rejects contest registration while no contests exist and persists lesson completions', async () => {
    const login = await reqJson('POST', '/api/auth/login', {
      email: 'top_coder@codecampus.edu',
      password: 'Password123',
    })
    const cookie = extractCookie(login.headers)

    const c1 = await reqJson(
      'POST',
      '/api/progress/contests',
      { contestId: 'weekly-arena-48' },
      { Cookie: cookie }
    )
    // No contests exist yet, so registration is rejected and nothing is stored
    expect(c1.status).toBe(400)

    const l1 = await reqJson(
      'POST',
      '/api/progress/lessons',
      { lessonId: 'pf-3' },
      { Cookie: cookie }
    )
    expect(l1.status).toBe(200)
    expect(l1.json.completedLessons).toContain('pf-3')

    const prog = await reqJson('GET', '/api/progress', undefined, { Cookie: cookie })
    expect(prog.status).toBe(200)
    expect(prog.json.authenticated).toBe(true)
    expect(prog.json.contestRegistrations).toEqual([])
    expect(prog.json.completedLessons).toContain('pf-3')
  })
})
