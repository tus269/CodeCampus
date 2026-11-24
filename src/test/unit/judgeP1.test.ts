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
import { evaluateSubmission, gradeEnvelope } from '../../../server/judge/evaluator.js'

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
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const body = JSON.parse(init.body)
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
      stdout: run.stdout.toString(),
      stderr: run.stderr.toString(),
      time: '0.01',
      memory: 9000,
    }
    return { ok: true, status: 200, json: async () => payload }
  })
  vi.stubGlobal('fetch', fetchMock)
  return requests
}

describe('P1: Judge0 grades every test case on the server', () => {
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

describe('P1: unsupported languages never get a fake verdict', () => {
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

describe('P1: local JavaScript judge resource limits', () => {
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

describe('P1: host-side grading of backend envelopes', () => {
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

describe('P1: judge routes do not create problems from client input', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''
  let db: { prepare: (sql: string) => { get: (...a: unknown[]) => { c: number } } }

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-judge-p1-'))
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

  const post = (route: string, body: unknown) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

  it('answers 404 for unknown problem ids and inserts nothing', async () => {
    const before = db.prepare('SELECT COUNT(*) AS c FROM problems').get().c
    const subsBefore = db.prepare('SELECT COUNT(*) AS c FROM submissions').get().c

    for (const problem_id of [99999, 'abc', -1]) {
      const sub = await post('/api/submissions', { problem_id, language: 'JavaScript', code: CORRECT_JS })
      expect(sub.status).toBe(404)
      const run = await post('/api/judge/run', { problem_id, language: 'JavaScript', code: CORRECT_JS })
      expect(run.status).toBe(404)
    }

    expect(db.prepare('SELECT COUNT(*) AS c FROM problems').get().c).toBe(before)
    expect(db.prepare('SELECT COUNT(*) AS c FROM submissions').get().c).toBe(subsBefore)
  })

  it('still grades and records submissions for real problems', async () => {
    const res = await post('/api/submissions', { problem_id: 2, language: 'JavaScript', code: CORRECT_JS })
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.verdict).toBe('Accepted')
  })

  it('returns 422 for unsupported languages without recording a submission', async () => {
    const subsBefore = db.prepare('SELECT COUNT(*) AS c FROM submissions').get().c
    const res = await post('/api/submissions', { problem_id: 2, language: 'Java', code: 'class A {}' })
    expect(res.status).toBe(422)
    expect(db.prepare('SELECT COUNT(*) AS c FROM submissions').get().c).toBe(subsBefore)
  })
})

describe('P1: migrations directory is configurable', () => {
  it('reads migrations from MIGRATIONS_DIR', () => {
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
      const mdb = initDatabase(dbFile)
      const row = mdb
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'marker_table'")
        .get()
      expect(row).toBeTruthy()
      closeDatabase(dbFile)
    } finally {
      if (prev === undefined) delete process.env.MIGRATIONS_DIR
      else process.env.MIGRATIONS_DIR = prev
      fs.rmSync(tmp, { recursive: true, force: true })
    }
  })
})
