// File: server/routes/problems.routes.js
// Endpoints: GET /api/problems, POST /api/judge/run, POST /api/submissions, GET /api/submissions/:id
import { getEnvConfig } from '../config/env.js'
import {
  createJudgeQueue,
  evaluateSubmission,
  getProblemTestCases,
  gradeBrowserResult,
  prepareBrowserJudge,
  resolveJudgeMode,
} from '../judge/evaluator.js'
import { createRateLimiter, getClientIp, readJsonBody, sendError, sendJson } from '../utils/http.js'
import { getSessionUser } from './auth.routes.js'

// Code (≤ 64 KB) plus, in browser judging, the outputs the browser reports for every test case
const MAX_SUBMISSION_BODY_BYTES = 256 * 1024

export function createProblemsMiddleware(
  db,
  {
    rateLimitWindowMs = 60_000,
    rateLimitMax = 30,
    maxBodyBytes = MAX_SUBMISSION_BODY_BYTES,
    judgeConcurrency = 4,
  } = {}
) {
  const checkRateLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  })
  const judgeQueue = createJudgeQueue({ concurrency: judgeConcurrency, maxQueueSize: 50 })

  /**
   * Judges a submission. In browser mode the first call (no clientResult) returns
   * { needsClientRun, cases, limitMs, language } for the browser to run; the second call carries
   * the outputs in clientResult and returns the verdict.
   */
  async function runJudgeForProblem({ problemId, language, code, sampleOnly, clientResult }) {
    const pid = Number(problemId)
    const problemRow = Number.isInteger(pid)
      ? (await db.get('SELECT id, time_limit FROM problems WHERE id = ?', pid))
      : undefined
    if (!problemRow) {
      // Never fall back to another problem or auto-create one from client input.
      const err = new Error('Không tìm thấy bài tập.')
      err.status = 404
      throw err
    }

    const testCases = (await getProblemTestCases(db, pid, { sampleOnly }))
    const timeLimitMs = Number(problemRow?.time_limit) || 1000

    if (resolveJudgeMode() === 'browser') {
      if (clientResult === undefined || clientResult === null) {
        const prepared = prepareBrowserJudge({ language, code, testCases, timeLimitMs })
        return prepared.verdict || prepared
      }
      // Refuse outputs for a language the browser runner does not support
      prepareBrowserJudge({ language, code: code || ' ', testCases, timeLimitMs })
      return gradeBrowserResult({ clientResult, testCases, timeLimitMs })
    }

    const { judge0ApiUrl, judge0ApiKey } = getEnvConfig()

    return judgeQueue.enqueue(() =>
      evaluateSubmission({
        language: String(language),
        code: String(code),
        testCases,
        timeLimitMs,
        judge0Url: judge0ApiUrl,
        judge0ApiKey,
      })
    )
  }

  async function syncUserXpAndLevel(userId) {
    if (userId === null || userId === undefined) return
    const solvedRows = (await db.all(`SELECT DISTINCT p.id, p.xp
         FROM submissions s
         JOIN problems p ON p.id = s.problem_id
         WHERE s.user_id = ? AND s.result = 0`, Number(userId)))
    const xp = solvedRows.reduce((sum, r) => sum + (Number(r.xp) || 40), 0)
    const level = Math.max(1, 1 + Math.floor(xp / 150))
    await db.run('UPDATE users SET xp = ?, level = ? WHERE id = ?', xp, level, Number(userId))
  }

  function formatSubmissionRow(row) {
    let info = {}
    try {
      info = JSON.parse(row.info || '{}')
    } catch {
      info = {}
    }
    const verdict =
      info.verdict ||
      (row.result === 0
        ? 'Accepted'
        : row.result === -2
          ? 'Compile Error'
          : row.result === 1
            ? 'Time Limit Exceeded'
            : row.result === 4
              ? 'Runtime Error'
              : 'Wrong Answer')
    return {
      id: `SUB-${row.id}`,
      problemId: Number(row.problem_id),
      problemSlug: row.slug || `problem-${row.problem_id}`,
      problemTitle: row.title || `Problem #${row.problem_id}`,
      difficulty: row.difficulty || 'Easy',
      verdict,
      language: row.language,
      runtime: row.runtime_ms ? `${row.runtime_ms} ms` : 'N/A',
      memory: row.memory_mb ? `${row.memory_mb} MB` : 'N/A',
      submittedAt: row.create_time || 'Just now',
      passedCases: info.passedCases || '0 / 0',
      code: row.code || '',
    }
  }

  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')

    if (urlObj.pathname === '/api/problems' && req.method === 'GET') {
      const rows = (await db.all(`SELECT p.*,
                  (SELECT COUNT(*) FROM problem_test_cases tc WHERE tc.problem_id = p.id) AS testCaseCount,
                  (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = p.id) AS submissionCount,
                  (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = p.id AND s.result = 0) AS acceptedCount
           FROM problems p
           ORDER BY p.id ASC`))
      const problems = rows.map((row) => {
        const submissionCount = Number(row.submissionCount || 0)
        const acceptedCount = Number(row.acceptedCount || 0)
        return {
          ...row,
          testCaseCount: Number(row.testCaseCount || 0),
          submissionCount,
          acceptedCount,
          // Real acceptance from submissions (the seeded column held invented numbers); null = no data
          acceptance: submissionCount > 0 ? Math.round((acceptedCount / submissionCount) * 1000) / 10 : null,
        }
      })
      return sendJson(req, res, 200, { problems, data: problems })
    }

    const problemMatch = urlObj.pathname.match(/^\/api\/problems\/([a-z0-9-]+)$/)
    if (problemMatch && req.method === 'GET') {
      const problem = (await db.get(`SELECT p.id, p.slug, p.description, p.input_description, p.output_description,
                  p.constraints_text, p.time_limit, p.memory_limit,
                  (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = p.id) AS submissionCount,
                  (SELECT COUNT(*) FROM submissions s WHERE s.problem_id = p.id AND s.result = 0) AS acceptedCount
           FROM problems p WHERE p.slug = ?`, problemMatch[1]))
      if (!problem) return sendJson(req, res, 404, { error: 'Problem not found' })

      const { submissionCount, acceptedCount, ...statement } = problem
      const samples = (await getProblemTestCases(db, problem.id, { sampleOnly: true }))
        .map(({ args, expected }) => ({ args, expected }))
      return sendJson(req, res, 200, {
        problem: {
          ...statement,
          samples,
          acceptance: submissionCount > 0 ? Math.round((acceptedCount / submissionCount) * 1000) / 10 : null,
        },
      })
    }

    // GET /api/submissions — list authenticated user's persisted submissions from SQLite
    if (urlObj.pathname === '/api/submissions' && req.method === 'GET') {
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 200, { authenticated: false, submissions: [] })
      }
      const userId = Number(session.userId)
      const problemIdParam = urlObj.searchParams.get('problem_id')
      const pid = problemIdParam ? Number(problemIdParam) : null
      const rows =
        pid && Number.isFinite(pid)
          ? (await db.all(`SELECT s.id, s.problem_id, s.language, s.code, s.result, s.runtime_ms, s.memory_mb, s.info, s.create_time,
                        p.slug, p.title, p.difficulty
                 FROM submissions s
                 LEFT JOIN problems p ON p.id = s.problem_id
                 WHERE s.user_id = ? AND s.problem_id = ?
                 ORDER BY s.id DESC
                 LIMIT 100`, userId, pid))
          : (await db.all(`SELECT s.id, s.problem_id, s.language, s.code, s.result, s.runtime_ms, s.memory_mb, s.info, s.create_time,
                        p.slug, p.title, p.difficulty
                 FROM submissions s
                 LEFT JOIN problems p ON p.id = s.problem_id
                 WHERE s.user_id = ?
                 ORDER BY s.id DESC
                 LIMIT 100`, userId))

      return sendJson(req, res, 200, {
        authenticated: true,
        submissions: rows.map(formatSubmissionRow),
      })
    }

    // GET /api/submissions/:id — retrieve persisted verdict for polling (ownership enforced)
    if (urlObj.pathname.startsWith('/api/submissions/') && req.method === 'GET') {
      const idParam = urlObj.pathname.slice('/api/submissions/'.length).trim()
      const numericId = Number(idParam.replace(/^SUB-/i, ''))
      if (!Number.isFinite(numericId)) {
        return sendJson(req, res, 404, { error: 'Submission not found' })
      }
      const row = (await db.get('SELECT id, problem_id, user_id, language, result, runtime_ms, memory_mb, info, create_time FROM submissions WHERE id = ?', numericId))
      if (!row) {
        return sendJson(req, res, 404, { error: 'Submission not found' })
      }
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để xem bài nộp này.' })
      }
      if (row.user_id === null || Number(session.userId) !== Number(row.user_id)) {
        return sendJson(req, res, 403, { error: 'Bạn không có quyền xem bài nộp này.' })
      }
      let info = {}
      try {
        info = JSON.parse(row.info || '{}')
      } catch {
        info = {}
      }
      return sendJson(req, res, 200, {
        id: `SUB-${row.id}`,
        verdict: info.verdict || (row.result === 0 ? 'Accepted' : 'Wrong Answer'),
        runtime: row.runtime_ms ? `${row.runtime_ms} ms` : 'N/A',
        memory: row.memory_mb ? `${row.memory_mb} MB` : 'N/A',
        passedCases: info.passedCases || '0 / 0',
        judgeMode: info.judgeMode || 'sandbox-vm',
      })
    }

    // POST /api/judge/run — grade against sample test cases only (no DB submission insert)
    if (urlObj.pathname === '/api/judge/run' && req.method === 'POST') {
      const limit = checkRateLimit(getClientIp(req))
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, {
          error: 'Bạn chạy thử quá nhanh. Vui lòng thử lại sau ít giây.',
        })
      }

      try {
        const { problem_id = 2, language = 'Python 3', code = '', clientResult } = await readJsonBody(
          req,
          maxBodyBytes
        )
        const verdict = await runJudgeForProblem({
          problemId: problem_id,
          language,
          code,
          sampleOnly: true,
          clientResult,
        })
        // Browser judging: hand the test inputs to the browser, it posts the outputs back
        if (verdict.needsClientRun) return sendJson(req, res, 200, verdict)
        return sendJson(req, res, 200, {
          verdict: verdict.verdict,
          status: verdict.status,
          judgeMode: verdict.judgeMode,
          runtime_ms: verdict.runtime_ms,
          memory_mb: verdict.memory_mb,
          passedCount: verdict.passedCount,
          totalCount: verdict.totalCount,
          passedCases: verdict.passedCases,
          output: verdict.output,
          expected: verdict.expected,
          sampleInput: verdict.sampleInput,
          detail: verdict.detail,
        })
      } catch (err) {
        return sendError(req, res, err)
      }
    }

    // POST /api/submissions — grade against ALL sample + hidden test cases and persist to SQLite
    if (urlObj.pathname === '/api/submissions' && req.method === 'POST') {
      const limit = checkRateLimit(getClientIp(req))
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, {
          error: 'Bạn nộp bài quá nhanh. Vui lòng thử lại sau ít giây.',
        })
      }

      try {
        const { problem_id = 2, language = 'Python 3', code = '', clientResult } = await readJsonBody(
          req,
          maxBodyBytes
        )
        const pid = Number(problem_id)
        const verdict = await runJudgeForProblem({
          problemId: pid,
          language,
          code,
          sampleOnly: false,
          clientResult,
        })
        // Browser judging: nothing is recorded until the browser posts the outputs back
        if (verdict.needsClientRun) return sendJson(req, res, 200, verdict)

        const session = (await getSessionUser(db, req))
        const userId = session ? Number(session.userId) : null

        const insertRes = (await db.run('INSERT INTO submissions (problem_id, user_id, language, code, result, runtime_ms, memory_mb, info) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', pid,
            userId,
            String(language),
            String(code),
            verdict.resultCode,
            verdict.runtime_ms,
            verdict.memory_mb,
            JSON.stringify({
              verdict: verdict.verdict,
              passedCases: verdict.passedCases,
              passedCount: verdict.passedCount,
              totalCount: verdict.totalCount,
              judgeMode: verdict.judgeMode,
            })))

        if (userId !== null && verdict.resultCode === 0) {
          await syncUserXpAndLevel(userId)
        }

        const history =
          userId !== null
            ? (await db.all('SELECT id, problem_id, language, result, runtime_ms, memory_mb, create_time FROM submissions WHERE problem_id = ? AND user_id = ? ORDER BY id DESC LIMIT 10', pid, userId))
            : (await db.all('SELECT id, problem_id, language, result, runtime_ms, memory_mb, create_time FROM submissions WHERE id = ?', insertRes.lastInsertRowid))

        return sendJson(req, res, 200, {
          id: `SUB-${insertRes.lastInsertRowid}`,
          verdict: verdict.verdict,
          status: verdict.status,
          judgeMode: verdict.judgeMode,
          runtime_ms: verdict.runtime_ms,
          memory_mb: verdict.memory_mb,
          passedCount: verdict.passedCount,
          totalCount: verdict.totalCount,
          passedCases: verdict.passedCases,
          detail: verdict.detail,
          submissions: history,
        })
      } catch (err) {
        return sendError(req, res, err)
      }
    }

    return next ? next() : undefined
  }
}
