// @vitest-environment node
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createApiMiddleware, createRequestHandler } from '../../../server/index.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { evaluateSubmission, gradeEnvelope, isLocalJudgeAllowed, judge0AuthHeaders, resolveJudgeMode } from '../../../server/judge/evaluator.js'

const TWO_SUM_CASES = [
  { caseIndex: 1, args: [[2, 7, 11, 15], 9], expected: [0, 1], isSample: true, compareMode: 'exact' },
  { caseIndex: 2, args: [[3, 2, 4], 6], expected: [1, 2], isSample: false, compareMode: 'exact' },
  { caseIndex: 3, args: [[3, 3], 6], expected: [0, 1], isSample: false, compareMode: 'exact' },
]

const CORRECT_JS = `function solve(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
    seen.set(nums[i], i);
  }
  return [];
}`

const hasPython = ['python3', 'python'].some(
  (bin) => spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0
)
const pythonBin = ['python3', 'python'].find(
  (bin) => spawnSync(bin, ['--version'], { stdio: 'ignore' }).status === 0
)

/**
 * Minimal fake Judge0: executes the submitted harness program locally (node / python) with the
 * given stdin and answers like Judge0's `wait=true` API. Records every request body.
 */
function installFakeJudge0() {
  const requests: Array<Record<string, unknown>> = []
  const b64 = (v: unknown) => Buffer.from(String(v ?? ''), 'base64').toString('utf8')
  const enc = (v: string) => Buffer.from(v, 'utf8').toString('base64')
  const fetchMock = vi.fn(async (url: string, init: { body: string; headers: Record<string, string> }) => {
    const sent = JSON.parse(init.body)
    expect(String(url)).toContain('base64_encoded=true')
    // Decode like Judge0 does, and keep the decoded request for assertions
    const body = { ...sent, source_code: b64(sent.source_code), stdin: b64(sent.stdin), headers: init.headers, url }
    requests.push(body)
    const isNode = body.language_id === 63
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-fake-j0-'))
    const file = path.join(tmp, isNode ? 'main.js' : 'main.py')
    fs.writeFileSync(file, body.source_code)
    const run = spawnSync(isNode ? process.execPath : String(pythonBin), [file], {
      input: body.stdin,
      timeout: 10_000,
    })
    fs.rmSync(tmp, { recursive: true, force: true })
    const payload = {
      status: { id: run.status === 0 ? 3 : 11, description: run.status === 0 ? 'Accepted' : 'Runtime Error (NZEC)' },
      stdout: enc(run.stdout.toString()),
      stderr: enc(run.stderr.toString()),
      time: '0.01',
      memory: 9000,
    }
    return { ok: true, status: 200, json: async () => payload }
  })
  vi.stubGlobal('fetch', fetchMock)
  return requests
}

describe('Judge0 grades every test case on the server', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('runs JavaScript through the Judge0 harness and grades all cases (not just the first)', async () => {
    const requests = installFakeJudge0()
    const ac = await evaluateSubmission({
      language: 'JavaScript',
      code: CORRECT_JS,
      testCases: TWO_SUM_CASES,
      judge0Url: 'http://judge0.test',
    })
    expect(ac.status).toBe('Accepted')
    expect(ac.judgeMode).toBe('judge0')
    expect(ac.passedCases).toBe('3 / 3')

    // Only right on the first case: must NOT be Accepted any more
    const firstOnly = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { return [0, 1] }',
      testCases: TWO_SUM_CASES,
      judge0Url: 'http://judge0.test',
    })
    expect(firstOnly.status).toBe('Wrong Answer')
    expect(firstOnly.passedCount).toBe(1)

    // Expected outputs never leave the server
    for (const req of requests) {
      expect(String(req.stdin)).not.toContain('expected')
      expect(req).not.toHaveProperty('expected_output')
    }
  })

  it.skipIf(!hasPython)('runs Python through the Judge0 harness', async () => {
    installFakeJudge0()
    const code = [
      'class Solution:',
      '    def solve(self, nums, target=None):',
      '        seen = {}',
      '        for i, x in enumerate(nums):',
      '            if target - x in seen:',
      '                return [seen[target - x], i]',
      '            seen[x] = i',
    ].join('\n')
    const ac = await evaluateSubmission({
      language: 'Python 3',
      code,
      testCases: TWO_SUM_CASES,
      judge0Url: 'http://judge0.test',
    })
    expect(ac.status).toBe('Accepted')
    expect(ac.passedCases).toBe('3 / 3')
    expect(ac.memory_mb).toBeGreaterThan(0)
  })

  it('maps Judge0 compile errors and time limits', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ status: { id: 5, description: 'Time Limit Exceeded' }, time: '2.0' }),
      }))
    )
    const tle = await evaluateSubmission({
      language: 'Python 3',
      code: 'def solve(*a):\n    while True: pass',
      testCases: TWO_SUM_CASES,
      judge0Url: 'http://judge0.test',
    })
    expect(tle.status).toBe('Time Limit Exceeded')
  })
})

describe('unsupported languages never get a fake verdict', () => {
  it('rejects Java with 422', async () => {
    await expect(
      evaluateSubmission({ language: 'Java', code: 'class Solution {}', testCases: TWO_SUM_CASES })
    ).rejects.toMatchObject({ status: 422 })
  })

  it('rejects syntactically valid C++ with 422 instead of a fake Wrong Answer', async () => {
    const code = 'class Solution { public: vector<int> solve(vector<int>& n, int t) { return {0, 1}; } };'
    // allowLocalJudge: false skips the local g++ syntax check (toolchains differ between machines)
    await expect(
      evaluateSubmission({ language: 'C++17', code, testCases: TWO_SUM_CASES, allowLocalJudge: false })
    ).rejects.toMatchObject({ status: 422 })
    await expect(
      evaluateSubmission({ language: 'C++17', code, testCases: TWO_SUM_CASES, judge0Url: 'http://judge0.test' })
    ).rejects.toMatchObject({ status: 422 })
  })
})

describe('local JavaScript judge resource limits', () => {
  it('stops a memory bomb with a memory-limit Runtime Error', async () => {
    const verdict = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { const a = []; for (;;) a.push(new Array(1e6).fill(1)); }',
      testCases: TWO_SUM_CASES,
      timeLimitMs: 3000,
    })
    expect(verdict.status).toBe('Runtime Error')
    expect(verdict.output).toBe('Memory Limit Exceeded')
  }, 20_000)

  it('keeps the main event loop responsive while a submission spins', async () => {
    let ticks = 0
    const timer = setInterval(() => (ticks += 1), 20)
    const verdict = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { for (;;) {} }',
      testCases: TWO_SUM_CASES,
      timeLimitMs: 300,
    })
    clearInterval(timer)
    expect(verdict.status).toBe('Time Limit Exceeded')
    expect(ticks).toBeGreaterThan(3)
  })
})

describe('host-side grading of backend envelopes', () => {
  const grade = (envelope: unknown) =>
    gradeEnvelope({ envelope, testCases: TWO_SUM_CASES, judgeMode: 'test', limitMs: 1000 })

  it('treats a harness that stops early as Runtime Error, never Accepted', () => {
    const v = grade({ phase: 'run', results: [{ kind: 'ok', json: '[0,1]' }] })
    expect(v.status).toBe('Runtime Error')
    expect(v.passedCount).toBe(1)
  })

  it('treats unknown / malformed envelopes as Runtime Error', () => {
    expect(grade(null).status).toBe('Runtime Error')
    expect(grade({ phase: 'weird' }).status).toBe('Runtime Error')
    expect(grade({ phase: 'run', results: 'nope' }).status).toBe('Runtime Error')
  })

  it('reports unmeasured memory as 0 instead of a made-up number', () => {
    const v = grade({ phase: 'compile', detail: 'x' })
    expect(v.memory_mb).toBe(0)
  })
})

describe('judge routes do not create problems from client input', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''
  let db: { get: (sql: string, ...a: unknown[]) => Promise<any>; all: (sql: string, ...a: unknown[]) => Promise<any[]>; run: (sql: string, ...a: unknown[]) => Promise<any> }

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-judge-p1-'))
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

  const post = (route: string, body: unknown) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

  it('answers 404 for unknown problem ids and inserts nothing', async () => {
    const before = (await db.get('SELECT COUNT(*) AS c FROM problems')).c
    const subsBefore = (await db.get('SELECT COUNT(*) AS c FROM submissions')).c

    for (const problem_id of [99999, 'abc', -1]) {
      const sub = await post('/api/submissions', { problem_id, language: 'JavaScript', code: CORRECT_JS })
      expect(sub.status).toBe(404)
      const run = await post('/api/judge/run', { problem_id, language: 'JavaScript', code: CORRECT_JS })
      expect(run.status).toBe(404)
    }

    expect((await db.get('SELECT COUNT(*) AS c FROM problems')).c).toBe(before)
    expect((await db.get('SELECT COUNT(*) AS c FROM submissions')).c).toBe(subsBefore)
  })

  it('still grades and records submissions for real problems', async () => {
    const res = await post('/api/submissions', { problem_id: 2, language: 'JavaScript', code: CORRECT_JS })
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.verdict).toBe('Accepted')
  })

  it('returns 422 for unsupported languages without recording a submission', async () => {
    const subsBefore = (await db.get('SELECT COUNT(*) AS c FROM submissions')).c
    const res = await post('/api/submissions', { problem_id: 2, language: 'Java', code: 'class A {}' })
    expect(res.status).toBe(422)
    expect((await db.get('SELECT COUNT(*) AS c FROM submissions')).c).toBe(subsBefore)
  })
})

describe('migrations directory is configurable', () => {
  it('reads migrations from MIGRATIONS_DIR', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-mig-'))
    const migDir = path.join(tmp, 'migs')
    fs.mkdirSync(migDir)
    fs.writeFileSync(
      path.join(migDir, '001_only.sql'),
      'CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, email TEXT); CREATE TABLE marker_table (id INTEGER);'
    )
    const dbFile = path.join(tmp, 'm.sqlite')
    const prev = process.env.MIGRATIONS_DIR
    process.env.MIGRATIONS_DIR = migDir
    try {
      const mdb = (await initDatabase(dbFile))
      const row = (await mdb.get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'marker_table'"))
      expect(row).toBeTruthy()
      await closeDatabase(dbFile)
    } finally {
      if (prev === undefined) delete process.env.MIGRATIONS_DIR
      else process.env.MIGRATIONS_DIR = prev
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe('Judge0 hosting and the Vercel guard', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends X-Auth-Token to a self-hosted Judge0', async () => {
    expect(judge0AuthHeaders('k2')).toEqual({ 'X-Auth-Token': 'k2' })
    expect(judge0AuthHeaders('')).toEqual({})
    const requests = installFakeJudge0()
    const verdict = await evaluateSubmission({
      language: 'JavaScript',
      code: CORRECT_JS,
      testCases: TWO_SUM_CASES,
      judge0Url: 'https://judge0.example.edu',
      judge0ApiKey: 'self-hosted-token',
    })
    expect(verdict.status).toBe('Accepted')
    expect(requests[0].headers).toMatchObject({ 'X-Auth-Token': 'self-hosted-token' })
  })

  it('never calls the paid RapidAPI Judge0, even when it is configured', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const verdict = await evaluateSubmission({
      language: 'JavaScript',
      code: CORRECT_JS,
      testCases: TWO_SUM_CASES,
      judge0Url: 'https://judge0-ce.p.rapidapi.com',
      judge0ApiKey: 'paid-key',
      allowLocalJudge: true,
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(verdict.judgeMode).not.toBe('judge0')
    expect(resolveJudgeMode({ JUDGE0_API_URL: 'https://judge0-ce.p.rapidapi.com', NODE_ENV: 'production' })).toBe('browser')
  })

  it('reports a busy Judge0 (429) as a 503 the UI can explain', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) })))
    await expect(
      evaluateSubmission({ language: 'JavaScript', code: CORRECT_JS, testCases: TWO_SUM_CASES, judge0Url: 'https://judge0.example.edu', judge0ApiKey: 'k' })
    ).rejects.toMatchObject({ status: 503 })
  })

  it('never allows the in-process sandbox on Vercel, even with the unsafe opt-in', () => {
    expect(isLocalJudgeAllowed({ VERCEL: '1', NODE_ENV: 'production', ALLOW_UNSAFE_LOCAL_JUDGE: 'true' })).toBe(false)
    expect(isLocalJudgeAllowed({ VERCEL: '1' })).toBe(false)
    expect(isLocalJudgeAllowed({ NODE_ENV: 'development' })).toBe(true)
  })
})
