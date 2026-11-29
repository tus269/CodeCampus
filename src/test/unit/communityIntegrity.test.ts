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

type Db = { prepare: (sql: string) => { get: (...a: unknown[]) => any; run: (...a: unknown[]) => any } }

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
  const voteRows = (postId: number) =>
    db.prepare('SELECT COUNT(*) AS c FROM community_post_votes WHERE post_id = ?').get(postId).c
  const column = (postId: number) => db.prepare('SELECT upvotes FROM community_posts WHERE id = ?').get(postId).upvotes

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-community-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    db = initDatabase(dbPath)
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
    closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('keeps upvotes equal to the number of real votes, including after a voter deletes their account', async () => {
    const author = await register('vc_author')
    const voter = await register('vc_voter')
    const created = await call('POST', '/api/community/posts', { title: 'Vote test', excerpt: 'Body text here' }, author)
    const postId = created.json.post.id
    expect(created.json.post.upvotes).toBe(0)
    expect(voteRows(postId)).toBe(0)

    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, author)).json.upvotes).toBe(1)
    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, voter)).json.upvotes).toBe(2)
    expect((await call('POST', `/api/community/posts/${postId}/vote`, undefined, author)).json.upvotes).toBe(1)

    expect((await call('DELETE', '/api/auth/account', { password: 'Testpass123' }, voter)).status).toBe(200)
    expect(voteRows(postId)).toBe(0)
    expect(column(postId)).toBe(0)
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
  it('recomputes upvotes from the votes table', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-m7-'))
    const file = path.join(tmp, 'm.sqlite')
    try {
      const mdb = initDatabase(file) as Db
      mdb.prepare("INSERT INTO users (username, email) VALUES ('m7user', 'm7@example.test')").run()
      const uid = mdb.prepare("SELECT id FROM users WHERE username = 'm7user'").get().id
      mdb
        .prepare(
          "INSERT INTO community_posts (user_id, author_name, category, title, excerpt, upvotes) VALUES (?, 'x', 'Study Notes', 't', 'e', 7)"
        )
        .run(uid)
      // Simulate a database from before the fix: un-apply 007 and run it again on reopen
      mdb.prepare("DELETE FROM schema_migrations WHERE filename = '007_resync_post_upvotes.sql'").run()
      closeDatabase(file)
      const reopened = initDatabase(file) as Db
      expect(reopened.prepare('SELECT upvotes FROM community_posts').get().upvotes).toBe(0)
      closeDatabase(file)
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
