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
import { SUPPORTED_LANGUAGES, starter, toSupportedLanguage } from '../../data/problems'
import { learnTracks } from '../../data/learn'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { CONTEST_IDS, LESSON_IDS } from '../../../server/config/contentIds.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { sendError } from '../../../server/utils/http.js'

type Db = { get: (sql: string, ...a: unknown[]) => Promise<any>; all: (sql: string, ...a: unknown[]) => Promise<any[]>; run: (sql: string, ...a: unknown[]) => Promise<any> }

describe('Community vote counts & write rate limits', () => {
  let tmpDir = ''
  let dbPath = ''
  let db: Db
  let server: http.Server
  let baseUrl = ''

  const call = async (method: string, url: string, body?: unknown, cookie?: string) => {
    const res = await fetch(`${baseUrl}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const setCookie = res.headers.get('set-cookie')
    return { status: res.status, json: await res.json().catch(() => null), cookie: setCookie?.split(';')[0] }
  }
  const register = async (username: string) =>
    (await call('POST', '/api/auth/register', { username, email: `${username}@example.test`, password: 'Testpass123' }))
      .cookie as string
  const voteRows = async (postId: number) =>
    (await db.get('SELECT COUNT(*) AS c FROM community_post_votes WHERE post_id = ?', postId)).c
  const column = async (postId: number) => (await db.get('SELECT upvotes FROM community_posts WHERE id = ?', postId)).upvotes

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-community-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    db = (await initDatabase(dbPath))
    server = http.createServer(
      createRequestHandler({
        apiMiddleware: createApiMiddleware(db),
        distDir: path.join(tmpDir, 'no-dist'),
        db,
        allowedOrigins: [],
      })
    )
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('keeps upvotes equal to the number of real votes, including after a voter deletes their account', async () => {
    const author = await register('vc_author')
    const voter = await register('vc_voter')
    const created = await call('POST', '/api/community/posts', { title: 'Vote test', excerpt: 'Body text here' }, author)
    const postId = created.json.post.id
    expect(created.json.post.upvotes).toBe(0)
    expect((await voteRows(postId))).toBe(0)

    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, author)).json.upvotes).toBe(1)
    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, voter)).json.upvotes).toBe(2)
    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, author)).json.upvotes).toBe(1)

    expect((await call('DELETE', '/api/auth/account', { password: 'Testpass123' }, voter)).status).toBe(200)
    expect((await voteRows(postId))).toBe(0)
    expect((await column(postId))).toBe(0)
    const listed = (await call('GET', '/api/community/posts')).json.posts.find((p: any) => p.id === postId)
    expect(listed.upvotes).toBe(0)
  })

  it('rate-limits comments per account', async () => {
    const user = await register('vc_spammer')
    const postId = (await call('POST', '/api/community/posts', { title: 'Spam target', excerpt: 'Body text here' }, user))
      .json.post.id
    const statuses: number[] = []
    for (let i = 0; i < 35; i++) {
      statuses.push((await call('POST', `/api/community/posts/${postId}/comments`, { content: `c${i}` }, user)).status)
    }
    expect(statuses.filter((s) => s === 201)).toHaveLength(30)
    expect(statuses.slice(30).every((s) => s === 429)).toBe(true)

    // Another account is not affected by the first one's limit
    const other = await register('vc_other')
    expect((await call('POST', `/api/community/posts/${postId}/comments`, { content: 'hi' }, other)).status).toBe(201)
  })

  it('rate-limits votes and progress toggles per account', async () => {
    const user = await register('vc_toggler')
    const postId = (await call('POST', '/api/community/posts', { title: 'Toggle target', excerpt: 'Body text here' }, user))
      .json.post.id
    let lastVote = 0
    for (let i = 0; i < 31; i++) lastVote = (await call('POST', `/api/community/posts/${postId}/vote`, undefined, user)).status
    expect(lastVote).toBe(429)

    let lastLesson = 0
    for (let i = 0; i < 31; i++) lastLesson = (await call('POST', '/api/progress/lessons', { lessonId: `l${i}` }, user)).status
    expect(lastLesson).toBe(429)
  })
})

describe('Migration 007 repairs drifted vote counts', () => {
  it('recomputes upvotes from the votes table', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-m7-'))
    const file = path.join(tmp, 'm.sqlite')
    try {
      const mdb = (await initDatabase(file)) as Db
      await mdb.run("INSERT INTO users (username, email) VALUES ('m7user', 'm7@example.test')")
      const uid = (await mdb.get("SELECT id FROM users WHERE username = 'm7user'")).id
      await mdb.run("INSERT INTO community_posts (user_id, author_name, category, title, excerpt, upvotes) VALUES (?, 'x', 'Study Notes', 't', 'e', 7)", uid)
      // Simulate a database from before the fix: un-apply 007 and run it again on reopen
      await mdb.run("DELETE FROM schema_migrations WHERE filename = '007_resync_post_upvotes.sql'")
      await closeDatabase(file)
      const reopened = (await initDatabase(file)) as Db
      expect((await reopened.get('SELECT upvotes FROM community_posts')).upvotes).toBe(0)
      await closeDatabase(file)
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('Editor only offers languages the judge can grade', () => {
  it('lists Python 3 and JavaScript, with a starter for each', () => {
    expect([...SUPPORTED_LANGUAGES]).toEqual(['Python 3', 'JavaScript'])
    expect(Object.keys(starter).sort()).toEqual(['JavaScript', 'Python 3'])
  })

  it('maps legacy or unknown saved languages to Python 3', () => {
    expect(toSupportedLanguage('C++17')).toBe('Python 3')
    expect(toSupportedLanguage('Java')).toBe('Python 3')
    expect(toSupportedLanguage(undefined)).toBe('Python 3')
    expect(toSupportedLanguage('JavaScript')).toBe('JavaScript')
  })
})

describe('Progress ids, leaderboard and error responses', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''

  const call = async (method: string, url: string, body?: unknown, cookie?: string) => {
    const res = await fetch(`${baseUrl}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    return { status: res.status, json: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] }
  }

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-progress-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    const db = (await initDatabase(dbPath))
    server = http.createServer(
      createRequestHandler({ apiMiddleware: createApiMiddleware(db), distDir: path.join(tmpDir, 'nd'), db, allowedOrigins: [] })
    )
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('server allowlists match the lessons in the frontend content', () => {
    const frontendLessons = learnTracks.flatMap((track) => track.chapters.flatMap((ch) => ch.lessons.map((l) => l.id)))
    expect([...LESSON_IDS].sort()).toEqual([...frontendLessons].sort())
    // No contests exist yet, so no contest id is accepted
    expect([...CONTEST_IDS]).toEqual([])
  })

  it('rejects unknown lesson and contest ids', async () => {
    const cookie = (await call('POST', '/api/auth/register', { username: 'ids_user', email: 'ids@example.test', password: 'Testpass123' }))
      .cookie as string
    expect((await call('POST', '/api/progress/lessons', { lessonId: 'made-up-lesson' }, cookie)).status).toBe(400)
    expect((await call('POST', '/api/progress/contests', { contestId: 'made-up-contest' }, cookie)).status).toBe(400)
    const ok = await call('POST', '/api/progress/lessons', { lessonId: [...LESSON_IDS][0] }, cookie)
    expect(ok.status).toBe(200)
    expect(ok.json.completedLessons).toEqual([[...LESSON_IDS][0]])
  })

  it('leaderboard lists only players who solved something, without a streak field', async () => {
    const solver = (await call('POST', '/api/auth/register', { username: 'lb_solver', email: 'lb1@example.test', password: 'Testpass123' }))
      .cookie as string
    await call('POST', '/api/auth/register', { username: 'lb_idle', email: 'lb2@example.test', password: 'Testpass123' })
    const sub = await call('POST', '/api/submissions', { problem_id: 1, language: 'JavaScript', code: 'function solve(){ return "Hello, CodeCampus!" }' }, solver)
    expect(sub.json.verdict).toBe('Accepted')

    const lb = (await call('GET', '/api/leaderboard')).json.leaderboard
    expect(lb.map((e: any) => e.username)).toEqual(['lb_solver'])
    expect(lb[0].xp).toBeGreaterThan(0)
    expect(lb[0]).not.toHaveProperty('streak')
  })

  it('sendError returns intended messages but hides unexpected internals', () => {
    const make = () => {
      const res: any = { statusCode: 0, headers: {}, body: '', headersSent: false, setHeader(k: string, v: string) { this.headers[k] = v }, getHeader(k: string) { return this.headers[k] }, end(b: unknown) { this.body = Buffer.isBuffer(b) ? b.toString('utf8') : String(b ?? '') } }
      return res
    }
    const req: any = { headers: {} }
    const intended = Object.assign(new Error('Không tìm thấy bài tập.'), { status: 404 })
    const r1 = make(); sendError(req, r1, intended); expect(r1.statusCode).toBe(404); expect(r1.body).toContain('Không tìm thấy bài tập.')

    const original = console.error; console.error = () => {}
    const r2 = make(); sendError(req, r2, new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed: users.email'), 'Generic')
    console.error = original
    expect(r2.statusCode).toBe(500)
    expect(r2.body).not.toContain('SQLITE')
    expect(r2.body).toContain('Generic')
  })
})
