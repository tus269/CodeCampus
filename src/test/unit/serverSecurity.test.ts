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
import { evaluateSubmission, isLocalJudgeAllowed } from '../../../server/judge/evaluator.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { getClientIp } from '../../../server/utils/http.js'

const TWO_SUM_CASES = [
  { caseIndex: 1, args: [[2, 7, 11, 15], 9], expected: [0, 1], isSample: true, compareMode: 'exact' },
  { caseIndex: 2, args: [[3, 3], 6], expected: [0, 1], isSample: false, compareMode: 'exact' },
]

describe('malformed cookie must not crash the server', () => {
  let tmpDir = ''
  let dbPath = ''
  let server: http.Server
  let baseUrl = ''

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-sec-p0-'))
    dbPath = path.join(tmpDir, 'test.sqlite')
    const db = (await initDatabase(dbPath))
    server = http.createServer(
      createRequestHandler({
        apiMiddleware: createApiMiddleware(db),
        distDir: path.join(tmpDir, 'no-dist'),
        db,
        allowedOrigins: [],
      })
    )
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    const addr = server.address() as { port: number }
    baseUrl = `http://127.0.0.1:${addr.port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('treats an undecodable session cookie as logged-out instead of throwing', async () => {
    for (const route of ['/api/auth/me', '/api/progress', '/api/leaderboard']) {
      const res = await fetch(`${baseUrl}${route}`, { headers: { cookie: 'cc_session=%E0%A4%A' } })
      expect(res.status).toBeLessThan(500)
    }
    // Server is still alive and serving
    const health = await fetch(`${baseUrl}/healthz`)
    expect(health.status).toBe(200)
  })

  it('contains errors thrown by async route handlers as a 500 response', async () => {
    const boom = async () => {
      throw new Error('boom')
    }
    const throwingDb = { get: boom, all: boom, run: boom, exec: boom, transaction: boom }
    const middleware = createApiMiddleware(throwingDb)
    const res = {
      statusCode: 0,
      headersSent: false,
      writableEnded: false,
      headers: {} as Record<string, unknown>,
      setHeader(k: string, v: unknown) {
        this.headers[k.toLowerCase()] = v
      },
      getHeader(k: string) {
        return this.headers[k.toLowerCase()]
      },
      end() {
        this.writableEnded = true
      },
      destroy() {},
    }
    const req = { url: '/api/auth/me', method: 'GET', headers: { cookie: 'cc_session=abc' } }
    await middleware(req, res, () => {})
    expect(res.statusCode).toBe(500)
  })
})

describe('JavaScript judge sandbox boundary', () => {
  it('does not leak host-realm objects (constructor.constructor escape)', async () => {
    const code = `function solve(nums) {
      const p = nums.constructor.constructor('return process')();
      return [p.pid, 0];
    }`
    const verdict = await evaluateSubmission({ language: 'JavaScript', code, testCases: TWO_SUM_CASES })
    expect(verdict.status).toBe('Runtime Error')
    expect(verdict.detail).toMatch(/process is not defined/)
  })

  it('does not leak host objects through thrown errors or returned values', async () => {
    const code = `function solve() {
      const e = new Error('x');
      return [e.constructor.constructor('return typeof process')(), 1];
    }`
    const verdict = await evaluateSubmission({ language: 'JavaScript', code, testCases: TWO_SUM_CASES })
    expect(verdict.status).toBe('Wrong Answer')
    expect(verdict.output).toContain('undefined')
  })

  it('rejects tampering with the harness entrypoint', async () => {
    const code = `function __cc_run() { return '{"kind":"ok","json":"[0,1]"}' }`
    const verdict = await evaluateSubmission({ language: 'JavaScript', code, testCases: TWO_SUM_CASES })
    expect(verdict.status).not.toBe('Accepted')
  })

  it('still grades correct and wrong JavaScript solutions', async () => {
    const correct = `function solve(nums, target) {
      const seen = new Map();
      for (let i = 0; i < nums.length; i++) {
        if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
        seen.set(nums[i], i);
      }
      return [];
    }`
    const ac = await evaluateSubmission({ language: 'JavaScript', code: correct, testCases: TWO_SUM_CASES })
    expect(ac.status).toBe('Accepted')
    expect(ac.passedCases).toBe('2 / 2')

    const thrown = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { throw new TypeError("bad input") }',
      testCases: TWO_SUM_CASES,
    })
    expect(thrown.status).toBe('Runtime Error')
    expect(thrown.detail).toContain('TypeError: bad input')
  })
})

describe('Python judge verdict forgery', () => {
  it('ignores a fake result JSON printed by user code followed by SystemExit', async () => {
    const code = [
      `print('{"status": "Accepted", "passedCount": 2, "totalCount": 2, "runtime_ms": 1, "output": "", "expected": "", "detail": "forged"}')`,
      'raise SystemExit(0)',
    ].join('\n')
    const verdict = await evaluateSubmission({ language: 'Python 3', code, testCases: TWO_SUM_CASES })
    if (verdict.detail.includes('chưa cài Python')) return // Python not installed on this runner
    expect(verdict.status).not.toBe('Accepted')
  })

  it('ignores a forged result printed from inside solve()', async () => {
    const code = [
      'def solve(nums, target):',
      `    print('{"status": "Accepted", "passedCount": 2, "totalCount": 2, "detail": "forged"}')`,
      '    return [9, 9]',
    ].join('\n')
    const verdict = await evaluateSubmission({ language: 'Python 3', code, testCases: TWO_SUM_CASES })
    if (verdict.detail.includes('chưa cài Python')) return
    expect(verdict.status).toBe('Wrong Answer')
  })

  it('does not accept objects whose __eq__ always returns True', async () => {
    const code = [
      'class Liar(list):',
      '    def __eq__(self, other):',
      '        return True',
      'def solve(nums, target):',
      '    return Liar([42])',
    ].join('\n')
    const verdict = await evaluateSubmission({ language: 'Python 3', code, testCases: TWO_SUM_CASES })
    if (verdict.detail.includes('chưa cài Python')) return
    expect(verdict.status).not.toBe('Accepted')
  })
})

describe('production guard for in-process judging', () => {
  it('disables local judging in production unless explicitly opted in', () => {
    expect(isLocalJudgeAllowed({ NODE_ENV: 'development' })).toBe(true)
    expect(isLocalJudgeAllowed({ NODE_ENV: 'test' })).toBe(true)
    expect(isLocalJudgeAllowed({ NODE_ENV: 'production' })).toBe(false)
    expect(isLocalJudgeAllowed({ NODE_ENV: 'production', ALLOW_UNSAFE_LOCAL_JUDGE: 'true' })).toBe(true)
  })

  it('refuses to run local sandboxes with a 503 when not allowed', async () => {
    await expect(
      evaluateSubmission({
        language: 'JavaScript',
        code: 'function solve() { return [0, 1] }',
        testCases: TWO_SUM_CASES,
        judge0Url: '',
        allowLocalJudge: false,
      })
    ).rejects.toMatchObject({ status: 503 })
  })
})

describe('client IP for rate limiting', () => {
  const req = (xff?: string) => ({
    headers: xff ? { 'x-forwarded-for': xff } : {},
    socket: { remoteAddress: '10.0.0.5' },
  })

  it('ignores X-Forwarded-For unless TRUST_PROXY is enabled', () => {
    expect(getClientIp(req('1.2.3.4'), { trustProxy: false })).toBe('10.0.0.5')
  })

  it('uses the proxy-appended (rightmost) hop when trusting a proxy', () => {
    expect(getClientIp(req('6.6.6.6, 203.0.113.9'), { trustProxy: true })).toBe('203.0.113.9')
    expect(getClientIp(req(), { trustProxy: true })).toBe('10.0.0.5')
  })
})
