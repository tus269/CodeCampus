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
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { resolveJudgeMode, sanitizeClientEnvelope } from '../../../server/judge/evaluator.js'

describe('judge mode selection', () => {
  it('prefers Judge0, then the local sandbox where allowed, otherwise the browser', () => {
    expect(resolveJudgeMode({ JUDGE0_API_URL: 'https://j0.example' })).toBe('judge0')
    expect(resolveJudgeMode({ NODE_ENV: 'development' })).toBe('local')
    expect(resolveJudgeMode({ NODE_ENV: 'production' })).toBe('browser')
    expect(resolveJudgeMode({ VERCEL: '1', ALLOW_UNSAFE_LOCAL_JUDGE: 'true' })).toBe('browser')
    expect(resolveJudgeMode({ NODE_ENV: 'development', JUDGE_MODE: 'browser' })).toBe('browser')
  })
})

describe('untrusted browser results are rebuilt before grading', () => {
  it('keeps only known fields with bounded sizes', () => {
    const clean = sanitizeClientEnvelope(
      {
        phase: 'run',
        elapsedMs: 9e9,
        memoryMb: 999,
        evil: 'x',
        results: [{ kind: 'ok', json: '[0,1]', extra: 1 }, { kind: 'error', message: 'e'.repeat(900) }],
      },
      2
    )
    expect(clean).toEqual({
      phase: 'run',
      elapsedMs: 120000,
      memoryMb: 0,
      results: [{ kind: 'ok', json: '[0,1]' }, { kind: 'error', message: 'e'.repeat(500) }],
    })
  })

  it('rejects malformed envelopes with a 400', () => {
    for (const bad of [null, [], { phase: 'hack' }, { phase: 'run' }, { phase: 'run', results: [{ kind: 'win' }] }]) {
      expect(() => sanitizeClientEnvelope(bad, 2)).toThrow(expect.objectContaining({ status: 400 }))
    }
    // more results than test cases
    expect(() => sanitizeClientEnvelope({ phase: 'run', results: [{ kind: 'tle' }, { kind: 'tle' }, { kind: 'tle' }] }, 2)).toThrow(
      expect.objectContaining({ status: 400 })
    )
    expect(() => sanitizeClientEnvelope({ phase: 'run', results: [{ kind: 'ok', json: 'x'.repeat(70_000) }] }, 2)).toThrow(
      expect.objectContaining({ status: 400 })
    )
  })
})

describe('browser judging over HTTP', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''
  let db: { get: (sql: string, ...a: unknown[]) => Promise<any> }
  const previousMode = process.env.JUDGE_MODE

  const post = async (url: string, body: unknown, cookie?: string) => {
    const res = await fetch(`${baseUrl}${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    })
    return { status: res.status, json: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] }
  }

  // Hello World (problem 1): solve() returns the greeting for every case
  const helloOutputs = (count: number, value = 'Hello, CodeCampus!') => ({
    phase: 'run',
    elapsedMs: 3,
    results: Array.from({ length: count }, () => ({ kind: 'ok', json: JSON.stringify(value) })),
  })

  beforeAll(async () => {
    process.env.JUDGE_MODE = 'browser'
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-browser-judge-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    db = await initDatabase(dbPath)
    server = http.createServer(
      createRequestHandler({ apiMiddleware: createApiMiddleware(db), distDir: path.join(tmpDir, 'nd'), db, allowedOrigins: [] })
    )
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  })

  afterAll(async () => {
    if (previousMode === undefined) delete process.env.JUDGE_MODE
    else process.env.JUDGE_MODE = previousMode
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await closeDatabase(dbPath)
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    } catch {
      // Windows keeps libSQL's file lock briefly after close; the OS cleans the temp dir later
    }
  })

  it('hands the browser the test inputs but never the expected outputs', async () => {
    const res = await post('/api/judge/run', { problem_id: 2, language: 'JavaScript', code: 'function solve(){}' })
    expect(res.status).toBe(200)
    expect(res.json).toMatchObject({ needsClientRun: true, judgeMode: 'browser', language: 'javascript' })
    expect(Array.isArray(res.json.cases)).toBe(true)
    expect(res.json.cases.length).toBeGreaterThan(0)
    expect(JSON.stringify(res.json)).not.toMatch(/expected/i)
  })

  it('grades the outputs the browser reports, and records submissions only once graded', async () => {
    const { cookie } = await post('/api/auth/register', { username: 'browserjudge', email: 'bj@example.test', password: 'Testpass123' })
    const before = (await db.get('SELECT COUNT(*) AS c FROM submissions')).c

    const first = await post('/api/submissions', { problem_id: 1, language: 'JavaScript', code: 'function solve(){}' }, cookie)
    expect(first.json.needsClientRun).toBe(true)
    expect((await db.get('SELECT COUNT(*) AS c FROM submissions')).c).toBe(before)

    const ok = await post(
      '/api/submissions',
      { problem_id: 1, language: 'JavaScript', code: 'function solve(){}', clientResult: helloOutputs(first.json.cases.length) },
      cookie
    )
    expect(ok.status).toBe(200)
    expect(ok.json).toMatchObject({ verdict: 'Accepted', judgeMode: 'browser' })
    expect((await db.get('SELECT COUNT(*) AS c FROM submissions')).c).toBe(before + 1)

    const wrong = await post(
      '/api/judge/run',
      { problem_id: 1, language: 'Python 3', code: 'def solve(): pass', clientResult: helloOutputs(1, 'nope') }
    )
    expect(wrong.json.verdict).toBe('Wrong Answer')
  })

  it('treats a run that stopped early as not accepted', async () => {
    const first = await post('/api/submissions', { problem_id: 1, language: 'JavaScript', code: 'x' })
    const partial = await post('/api/submissions', {
      problem_id: 1,
      language: 'JavaScript',
      code: 'x',
      clientResult: helloOutputs(Math.max(0, first.json.cases.length - 1)),
    })
    expect(partial.json.verdict).not.toBe('Accepted')
  })

  it('rejects forged or malformed results and unsupported languages', async () => {
    const bad = await post('/api/judge/run', { problem_id: 1, language: 'JavaScript', code: 'x', clientResult: { phase: 'run', results: 'all good' } })
    expect(bad.status).toBe(400)
    const cpp = await post('/api/judge/run', { problem_id: 1, language: 'C++17', code: 'int main(){}' })
    expect(cpp.status).toBe(422)
    const empty = await post('/api/judge/run', { problem_id: 1, language: 'JavaScript', code: '   ' })
    expect(empty.json.verdict).toBe('Compile Error')
  })
})
