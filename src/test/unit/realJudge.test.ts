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
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { evaluateSubmission, getProblemTestCases } from '../../../server/judge/evaluator.js'

describe('Real Test-Case Database & Grading Engine', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>
  let server: http.Server
  let port: number

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-judge-'))
    dbPath = path.join(tmpDir, 'judge.sqlite')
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

  function postJson(reqPath: string, body: unknown) {
    return new Promise<{ status: number; json: Record<string, unknown> }>((resolve, reject) => {
      const payload = Buffer.from(JSON.stringify(body), 'utf8')
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: reqPath,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': String(payload.length),
          },
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8')
            resolve({ status: res.statusCode || 0, json: raw ? JSON.parse(raw) : {} })
          })
        }
      )
      req.on('error', reject)
      req.write(payload)
      req.end()
    })
  }

  it('seeds SQLite problem_test_cases with both sample and hidden test cases for Two Sum', async () => {
    const allCases = (await getProblemTestCases(db, 2, { sampleOnly: false }))
    const sampleCases = (await getProblemTestCases(db, 2, { sampleOnly: true }))
    expect(allCases.length).toBeGreaterThanOrEqual(4)
    expect(sampleCases.length).toBeGreaterThanOrEqual(2)
    expect(allCases.length).toBeGreaterThan(sampleCases.length)
  })

  it('grades JavaScript code against real DB test cases (Accepted vs Wrong Answer vs CE vs RE vs TLE vs Hardcoded)', async () => {
    const testCases = (await getProblemTestCases(db, 2, { sampleOnly: false }))

    // 1. Correct Two Sum -> Accepted (all cases passed)
    const correctJs = `
      function solve(nums, target) {
        const seen = new Map();
        for (let i = 0; i < nums.length; i++) {
          const need = target - nums[i];
          if (seen.has(need)) return [seen.get(need), i];
          seen.set(nums[i], i);
        }
        return [];
      }
    `
    const ac = await evaluateSubmission({ language: 'JavaScript', code: correctJs, testCases })
    expect(ac.status).toBe('Accepted')
    expect(ac.passedCount).toBe(testCases.length)
    expect(ac.totalCount).toBe(testCases.length)

    // 2. Wrong output -> Wrong Answer
    const wrongJs = `function solve(nums, target) { return [0, 0]; }`
    const wa = await evaluateSubmission({ language: 'JavaScript', code: wrongJs, testCases })
    expect(wa.status).toBe('Wrong Answer')
    expect(wa.passedCount).toBeLessThan(testCases.length)

    // 3. Hardcoded for sample #1 only -> fails hidden cases -> Wrong Answer
    const hardcodedJs = `function solve(nums, target) { return [0, 1]; }`
    const hardWa = await evaluateSubmission({ language: 'JavaScript', code: hardcodedJs, testCases })
    expect(hardWa.status).toBe('Wrong Answer')
    expect(hardWa.passedCount).toBeGreaterThanOrEqual(1)
    expect(hardWa.passedCount).toBeLessThan(testCases.length)

    // 4. Syntax error -> Compile Error
    const ce = await evaluateSubmission({ language: 'JavaScript', code: 'function solve( {', testCases })
    expect(ce.status).toBe('Compile Error')
    expect(ce.passedCount).toBe(0)

    // 5. Runtime error -> Runtime Error
    const re = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { throw new Error("kaboom"); }',
      testCases,
    })
    expect(re.status).toBe('Runtime Error')

    // 6. Infinite loop -> Time Limit Exceeded
    const tle = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { while (true) {} }',
      testCases,
      timeLimitMs: 120,
    })
    expect(tle.status).toBe('Time Limit Exceeded')
  }, 30_000) // six sequential worker-thread judgings; generous under a loaded CI runner

  it('grades Python 3 code against real DB test cases (Accepted vs Wrong Answer vs Compile Error)', async () => {
    const testCases = (await getProblemTestCases(db, 2, { sampleOnly: false }))

    const correctPy = `
class Solution:
    def solve(self, nums, target=None):
        seen = {}
        for i, x in enumerate(nums):
            if target - x in seen:
                return [seen[target - x], i]
            seen[x] = i
        return []
`
    const ac = await evaluateSubmission({ language: 'Python 3', code: correctPy, testCases })
    expect(ac.status).toBe('Accepted')
    expect(ac.passedCount).toBe(testCases.length)
    expect(ac.judgeMode).toBe('python-sandbox')

    const wrongPy = `
class Solution:
    def solve(self, nums, target=None):
        return [0, 0]
`
    const wa = await evaluateSubmission({ language: 'Python 3', code: wrongPy, testCases })
    expect(wa.status).toBe('Wrong Answer')
    expect(wa.passedCount).toBeLessThan(testCases.length)

    const syntaxErrPy = `class Solution:\n    def solve(self, nums:\n        pass`
    const ce = await evaluateSubmission({ language: 'Python 3', code: syntaxErrPy, testCases })
    expect(ce.status).toBe('Compile Error')
  }, 30_000)

  it('returns real Wrong Answer / Accepted via POST /api/judge/run and POST /api/submissions', async () => {
    // Run with wrong code -> Wrong Answer (sample cases only)
    const runWrong = await postJson('/api/judge/run', {
      problem_id: 2,
      language: 'JavaScript',
      code: 'function solve() { return [-1, -1]; }',
    })
    expect(runWrong.status).toBe(200)
    expect(runWrong.json.verdict).toBe('Wrong Answer')
    expect(runWrong.json.passedCount).toBe(0)
    expect(runWrong.json.sampleInput).toBeTruthy()
    expect(runWrong.json.expected).toBeTruthy()

    // Submit with wrong code -> Wrong Answer persisted in DB
    const subWrong = await postJson('/api/submissions', {
      problem_id: 2,
      language: 'JavaScript',
      code: 'function solve() { return [99, 99]; }',
    })
    expect(subWrong.status).toBe(200)
    expect(subWrong.json.verdict).toBe('Wrong Answer')

    // Submit with correct code -> Accepted persisted in DB
    const subRight = await postJson('/api/submissions', {
      problem_id: 2,
      language: 'JavaScript',
      code: 'function solve(nums, target) { const m = new Map(); for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); } }',
    })
    expect(subRight.status).toBe(200)
    expect(subRight.json.verdict).toBe('Accepted')
    expect(subRight.json.passedCount).toBe(subRight.json.totalCount)
    expect(subRight.json).not.toHaveProperty('output')
    expect(subRight.json).not.toHaveProperty('expected')
  })
})
