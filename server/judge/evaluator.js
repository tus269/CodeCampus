// File: server/judge/evaluator.js
// Online Judge evaluator backed by SQLite `problem_test_cases`.
//
// Every backend only RUNS the submission and reports raw per-case outputs (an "envelope");
// expected outputs never leave this process and all grading happens in `gradeEnvelope` below.
// Backends:
//   1) Judge0 (when JUDGE0_API_URL is set): Python 3 / JavaScript harness programs, all test cases
//   2) Local JavaScript: node:vm context inside a resource-limited worker thread
//   3) Local Python 3: `python -I` subprocess with restricted builtins (+ RLIMIT_AS on POSIX)
// Local backends are NOT security boundaries and are refused in production unless explicitly
// enabled (see isLocalJudgeAllowed). C++17/Java have no `solve()` harness yet and are rejected.
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'

const JUDGE0_LANG_IDS = {
  python: 71, // Python 3
  javascript: 63, // Node.js
}

const VERDICT_CODE_MAP = {
  Accepted: 0,
  'Wrong Answer': -1,
  'Compile Error': -2,
  'Time Limit Exceeded': 1,
  'Runtime Error': 4,
}

const LOCAL_MEMORY_LIMIT_MB = 256
const NO_TEST_CASES_DETAIL =
  'Bài tập này chưa có bộ test case trong cơ sở dữ liệu nên không thể chấm Accepted.'

export function verdictToResultCode(verdict) {
  return VERDICT_CODE_MAP[verdict] ?? -1
}

/**
 * Local (in-process) judging is allowed outside production, or when explicitly opted in.
 * Never on Vercel: there the judge would run user code in the same function that holds the
 * deployment's secrets (AI provider keys, database token), and the local sandboxes are not a
 * security boundary. Vercel sets VERCEL=1 for every function, so no opt-in can override this.
 */
export function isLocalJudgeAllowed(env = process.env) {
  if (env.VERCEL) return false
  return env.NODE_ENV !== 'production' || env.ALLOW_UNSAFE_LOCAL_JUDGE === 'true'
}

/**
 * Auth headers for the configured Judge0. RapidAPI's hosted Judge0 CE (host *.rapidapi.com)
 * expects X-RapidAPI-Key/X-RapidAPI-Host; a self-hosted Judge0 uses X-Auth-Token.
 */
export function judge0AuthHeaders(judge0Url, judge0ApiKey) {
  if (!judge0ApiKey) return {}
  let host = ''
  try {
    host = new URL(judge0Url).host
  } catch {
    host = ''
  }
  if (/\.rapidapi\.com$/i.test(host)) {
    return { 'X-RapidAPI-Key': judge0ApiKey, 'X-RapidAPI-Host': host }
  }
  return { 'X-Auth-Token': judge0ApiKey }
}

const toBase64 = (text) => Buffer.from(String(text), 'utf8').toString('base64')
const fromBase64 = (value) => (value ? Buffer.from(String(value), 'base64').toString('utf8') : '')

/**
 * Load structured test cases from SQLite `problem_test_cases` for a problem.
 */
export async function getProblemTestCases(db, problemId, { sampleOnly = false } = {}) {
  const pid = Number(problemId)
  const sql = sampleOnly
    ? 'SELECT case_index, args_json, expected_json, is_sample, compare_mode, description FROM problem_test_cases WHERE problem_id = ? AND is_sample = 1 ORDER BY case_index ASC'
    : 'SELECT case_index, args_json, expected_json, is_sample, compare_mode, description FROM problem_test_cases WHERE problem_id = ? ORDER BY case_index ASC'

  const rows = (await db.all(sql, pid))
  return rows.map((row) => ({
    caseIndex: Number(row.case_index),
    args: JSON.parse(row.args_json),
    expected: JSON.parse(row.expected_json),
    isSample: Boolean(row.is_sample),
    compareMode: row.compare_mode || 'exact',
    description: row.description || '',
  }))
}

/**
 * Deep equality with support for `unordered_array` (e.g. Two Sum indices in any order).
 */
export function compareOutputs(actual, expected, compareMode = 'exact') {
  if (compareMode === 'unordered_array' && Array.isArray(actual) && Array.isArray(expected)) {
    if (actual.length !== expected.length) return false
    const aSorted = [...actual].map((x) => JSON.stringify(x)).sort()
    const bSorted = [...expected].map((x) => JSON.stringify(x)).sort()
    return aSorted.every((val, i) => val === bSorted[i])
  }
  if (compareMode === 'unordered_groups' && Array.isArray(actual) && Array.isArray(expected)) {
    if (actual.length !== expected.length) return false
    const norm = (groups) =>
      groups
        .map((g) => (Array.isArray(g) ? [...g].map((x) => JSON.stringify(x)).sort() : g))
        .map((g) => JSON.stringify(g))
        .sort()
    const aSorted = norm(actual)
    const bSorted = norm(expected)
    return aSorted.every((val, i) => val === bSorted[i])
  }
  if (typeof actual === 'number' && typeof expected === 'number' && compareMode === 'float') {
    return Math.abs(actual - expected) <= 1e-5
  }
  return deepEqual(actual, expected)
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true
  if (typeof a === 'number' && typeof b === 'number' && a === 0 && b === 0) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]))
}

/**
 * Bounded async concurrency queue to protect CPU/RAM under submission bursts.
 */
export function createJudgeQueue({ concurrency = 4, maxQueueSize = 50 } = {}) {
  let running = 0
  const pending = []

  function drain() {
    while (running < concurrency && pending.length > 0) {
      const { task, resolve, reject } = pending.shift()
      running += 1
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          running -= 1
          drain()
        })
    }
  }

  return {
    get size() {
      return pending.length
    },
    get active() {
      return running
    },
    enqueue(task) {
      if (pending.length >= maxQueueSize) {
        const err = new Error('Hàng đợi chấm bài đang quá tải. Vui lòng thử lại sau ít giây.')
        err.status = 503
        return Promise.reject(err)
      }
      return new Promise((resolve, reject) => {
        pending.push({ task, resolve, reject })
        drain()
      })
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Verdicts & grading
// ---------------------------------------------------------------------------------------------

function makeVerdict(status, fields = {}) {
  const passedCount = fields.passedCount ?? 0
  const totalCount = fields.totalCount ?? 0
  return {
    status,
    verdict: status,
    resultCode: verdictToResultCode(status),
    runtime_ms: fields.runtime_ms ?? 0,
    // 0 means "not measured"; the UI renders it as N/A instead of inventing a number.
    memory_mb: fields.memory_mb ?? 0,
    passedCount,
    totalCount,
    passedCases: `${passedCount} / ${totalCount}`,
    output: fields.output ?? '',
    expected: fields.expected ?? '',
    sampleInput: fields.sampleInput ?? '',
    judgeMode: fields.judgeMode ?? 'unknown',
    detail: fields.detail ?? status,
  }
}

function parseActual(result) {
  if (!result || result.undef) return undefined
  try {
    return JSON.parse(String(result.json))
  } catch {
    return undefined
  }
}

/**
 * Turn a backend envelope into a verdict by comparing each reported output with the expected
 * value held on the host. Envelope phases: compile | missing | init | tle | oom | crash | run.
 */
export function gradeEnvelope({ envelope, testCases, judgeMode, limitMs }) {
  const totalCount = testCases.length
  const env = envelope && typeof envelope === 'object' ? envelope : { phase: 'crash' }
  const canShowDiagnostics = testCases.every((testCase) => testCase.isSample)
  const base = {
    judgeMode,
    totalCount,
    runtime_ms: Math.max(0, Math.round(Number(env.elapsedMs) || 0)),
    memory_mb: Math.max(0, Number(env.memoryMb) || 0),
  }

  switch (env.phase) {
    case 'compile':
      return makeVerdict('Compile Error', {
        ...base,
        runtime_ms: 0,
        memory_mb: 0,
        detail: String(env.detail || 'Compile Error').slice(0, 2000),
      })
    case 'missing':
      return makeVerdict('Compile Error', {
        ...base,
        runtime_ms: 0,
        memory_mb: 0,
        detail: 'Không tìm thấy hàm `solve(...)` hoặc `Solution.solve(...)` trong mã nguồn.',
      })
    case 'init':
      return makeVerdict('Runtime Error', {
        ...base,
        output: 'Runtime Error',
        detail: canShowDiagnostics ? String(env.detail || 'Runtime Error').slice(0, 2000) : 'Runtime Error',
      })
    case 'tle':
      return makeVerdict('Time Limit Exceeded', {
        ...base,
        output: 'Time Limit Exceeded',
        detail: `Vượt quá giới hạn thời gian (${limitMs} ms mỗi test).`,
      })
    case 'oom':
      return makeVerdict('Runtime Error', {
        ...base,
        output: 'Memory Limit Exceeded',
        detail: 'Vượt quá giới hạn bộ nhớ cho phép.',
      })
    case 'run':
      break
    default:
      return makeVerdict('Runtime Error', {
        ...base,
        output: 'Runtime Error',
        detail: canShowDiagnostics
          ? String(env.detail || 'Không thể phân tích kết quả chạy bài.').slice(0, 2000)
          : 'Không thể phân tích kết quả chạy bài.',
      })
  }

  // Fail closed: NEVER award Accepted when a problem has no test cases in DB
  if (totalCount === 0) {
    return makeVerdict('Runtime Error', { ...base, judgeMode: 'no-test-cases', detail: NO_TEST_CASES_DETAIL })
  }

  const results = Array.isArray(env.results) ? env.results : []
  let passedCount = 0
  let lastSample = {}

  for (let i = 0; i < totalCount; i++) {
    const tc = testCases[i]
    const result = results[i]
    const shownExpected = tc.isSample ? JSON.stringify(tc.expected) : '[Hidden Test Case]'
    const sampleInput = tc.isSample ? JSON.stringify(tc.args) : ''

    if (!result) {
      return makeVerdict('Runtime Error', {
        ...base,
        passedCount,
        output: 'Runtime Error',
        expected: shownExpected,
        sampleInput,
        detail: `Test #${tc.caseIndex}: chương trình dừng trước khi trả kết quả.`,
      })
    }
    if (result.kind === 'tle') {
      return makeVerdict('Time Limit Exceeded', {
        ...base,
        passedCount,
        output: `TLE ở Test #${tc.caseIndex}`,
        expected: shownExpected,
        sampleInput,
        detail: `Test #${tc.caseIndex}: Vượt quá giới hạn thời gian (${limitMs} ms).`,
      })
    }
    if (result.kind !== 'ok') {
      const message = tc.isSample
        ? String(result.message || 'Runtime Error').slice(0, 500)
        : 'Runtime Error'
      return makeVerdict('Runtime Error', {
        ...base,
        passedCount,
        output: message,
        expected: shownExpected,
        sampleInput,
        detail: `Test #${tc.caseIndex}: ${message}`,
      })
    }

    const actual = parseActual(result)
    const actualJson = actual === undefined ? 'undefined' : JSON.stringify(actual)
    lastSample = tc.isSample ? { output: actualJson, expected: shownExpected, sampleInput } : {}

    if (!compareOutputs(actual, tc.expected, tc.compareMode)) {
      return makeVerdict('Wrong Answer', {
        ...base,
        passedCount,
        output: tc.isSample ? actualJson : `[Hidden Case #${tc.caseIndex}] Output không khớp`,
        expected: shownExpected,
        sampleInput,
        detail: tc.isSample
          ? `Sai ở Test mẫu #${tc.caseIndex}: Input ${JSON.stringify(tc.args)} → Mong đợi ${shownExpected}, nhưng nhận được ${actualJson}.`
          : `Sai ở Test ẩn #${tc.caseIndex} (${passedCount} / ${totalCount} test đạt).`,
      })
    }
    passedCount += 1
  }

  return makeVerdict('Accepted', {
    ...base,
    passedCount,
    ...lastSample,
    detail: `Vượt qua toàn bộ ${passedCount} / ${totalCount} test case trong cơ sở dữ liệu.`,
  })
}

// ---------------------------------------------------------------------------------------------
// Harness programs (only see the code and the argument lists, never expected outputs)
// ---------------------------------------------------------------------------------------------

// Shared with the in-browser Pyodide judge (copied to public/judge/ at build). Read on first use.
let pythonHarness = null
function getPythonHarness() {
  if (pythonHarness === null) {
    pythonHarness = fs.readFileSync(path.join(JUDGE_DIR, 'python_harness.py'), 'utf8')
  }
  return pythonHarness
}

// Plain paths (not URL objects): test environments such as jsdom replace the global URL class.
const JUDGE_DIR = path.dirname(fileURLToPath(import.meta.url))
const JS_RUNNER_SOURCE = fs.readFileSync(path.join(JUDGE_DIR, 'jsRunner.cjs'), 'utf8')

// Standalone Node program for Judge0: the shared runner + a stdin/stdout wrapper.
const JS_JUDGE0_PROGRAM = `var module = { exports: {} };
(function (module, exports, require) {
${JS_RUNNER_SOURCE}
})(module, module.exports, require);
var fs = require('fs');
var payload = JSON.parse(fs.readFileSync(0, 'utf8'));
var envelope = module.exports.runJavaScriptCases(payload);
fs.writeSync(1, payload.nonce + JSON.stringify(envelope) + String.fromCharCode(10));
`

function newNonce() {
  return `@@CC_RESULT_${crypto.randomBytes(16).toString('hex')}@@`
}

// Trust only the harness line carrying this run's secret nonce; anything else on stdout is ignored.
function extractEnvelope(stdout, nonce) {
  const line = String(stdout || '')
    .split(/\r?\n/)
    .reverse()
    .find((l) => l.startsWith(nonce))
  if (!line) return null
  try {
    return JSON.parse(line.slice(nonce.length))
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------------------------
// Backends
// ---------------------------------------------------------------------------------------------

function runJavaScriptInWorker({ code, cases, limitMs }) {
  // Wall-clock backstop on top of the per-script vm timeouts (worker start-up + all cases).
  const deadlineMs = limitMs * (cases.length + 1) + 2000

  return new Promise((resolve) => {
    let settled = false
    const worker = new Worker(path.join(JUDGE_DIR, 'jsWorker.js'), {
      workerData: { code, cases, limitMs },
      env: {},
      resourceLimits: {
        maxOldGenerationSizeMb: LOCAL_MEMORY_LIMIT_MB / 2,
        maxYoungGenerationSizeMb: 16,
        stackSizeMb: 4,
      },
    })
    const finish = (envelope) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      worker.terminate().catch(() => {})
      resolve(envelope)
    }
    const timer = setTimeout(() => finish({ phase: 'tle', elapsedMs: deadlineMs }), deadlineMs)

    worker.once('message', (envelope) => finish(envelope))
    worker.once('error', (err) => {
      if (err?.code === 'ERR_WORKER_OUT_OF_MEMORY') return finish({ phase: 'oom' })
      finish({ phase: 'crash', detail: 'Tiến trình chấm JavaScript gặp lỗi.' })
    })
    worker.once('exit', () => finish({ phase: 'crash', detail: 'Tiến trình chấm JavaScript dừng bất thường.' }))
  })
}

function spawnPythonBinary(args, inputJson, timeoutMs) {
  const candidates = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']

  return new Promise((resolve) => {
    let idx = 0
    function tryNext() {
      if (idx >= candidates.length) {
        return resolve({ missing: true })
      }
      const bin = candidates[idx++]
      const child = spawn(bin, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { PYTHONIOENCODING: 'utf-8' },
      })

      let stdout = ''
      let stderr = ''
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        child.kill('SIGKILL')
      }, timeoutMs)

      child.stdout.on('data', (d) => {
        if (stdout.length < 256 * 1024) stdout += d.toString('utf8')
      })
      child.stderr.on('data', (d) => {
        if (stderr.length < 64 * 1024) stderr += d.toString('utf8')
      })
      child.stdin.on('error', () => {})
      child.on('error', (err) => {
        clearTimeout(timer)
        if (err.code === 'ENOENT') return tryNext()
        resolve({ error: err.message })
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolve({ code, stdout, stderr, timedOut })
      })

      child.stdin.write(inputJson)
      child.stdin.end()
    }
    tryNext()
  })
}

async function runPythonLocally({ code, cases, limitMs }) {
  const nonce = newNonce()
  const timeoutMs = Math.max(1500, Math.min(10000, limitMs * Math.max(1, cases.length) + 1000))
  const run = await spawnPythonBinary(
    ['-I', '-c', getPythonHarness()],
    JSON.stringify({ code, cases, nonce, memoryLimitMb: LOCAL_MEMORY_LIMIT_MB }),
    timeoutMs
  )

  if (run.missing) {
    return {
      phase: 'crash',
      detail: 'Máy chủ chưa cài Python 3 (hoặc hãy cấu hình JUDGE0_API_URL).',
    }
  }
  if (run.timedOut) return { phase: 'tle', elapsedMs: timeoutMs }

  const envelope = extractEnvelope(run.stdout, nonce)
  if (envelope) return envelope
  if (/MemoryError/.test(run.stderr || '')) return { phase: 'oom' }
  return {
    phase: 'crash',
    detail: String(run.stderr || run.error || 'Không thể phân tích kết quả chạy Python.').trim(),
  }
}

async function runOnJudge0({ lang, code, cases, limitMs, judge0Url, judge0ApiKey }) {
  const nonce = newNonce()
  const headers = { 'Content-Type': 'application/json', ...judge0AuthHeaders(judge0Url, judge0ApiKey) }

  // Judge0 CE caps cpu_time_limit at 15 s and wall_time_limit at 20 s by default.
  const cpuSeconds = Math.max(1, Math.min(15, (limitMs * Math.max(1, cases.length)) / 1000 + 1))
  // base64 avoids Judge0 rejecting non-ASCII source, input or output
  const endpoint = `${judge0Url.replace(/\/+$/, '')}/submissions?base64_encoded=true&wait=true`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      source_code: toBase64(lang === 'python' ? getPythonHarness() : JS_JUDGE0_PROGRAM),
      language_id: JUDGE0_LANG_IDS[lang],
      stdin: toBase64(JSON.stringify({ code, cases, nonce, limitMs })),
      cpu_time_limit: cpuSeconds,
      wall_time_limit: Math.min(20, cpuSeconds * 2),
      memory_limit: LOCAL_MEMORY_LIMIT_MB * 1024,
    }),
  })

  if (!response.ok) {
    // 429 = the hosted plan's daily quota is used up
    const err = new Error(
      response.status === 429
        ? 'Máy chấm đã hết lượt chấm trong hôm nay. Vui lòng thử lại sau.'
        : `Máy chấm Judge0 trả lỗi (${response.status}). Vui lòng thử lại sau.`
    )
    err.status = response.status === 429 ? 503 : 502
    throw err
  }

  const raw = await response.json()
  const data = {
    ...raw,
    stdout: fromBase64(raw?.stdout),
    stderr: fromBase64(raw?.stderr),
    compile_output: fromBase64(raw?.compile_output),
    message: fromBase64(raw?.message),
  }
  const statusId = Number(data?.status?.id || 0)
  if (statusId === 5) return { phase: 'tle', elapsedMs: Math.round(Number(data?.time || 0) * 1000) }
  if (statusId === 6) return { phase: 'compile', detail: data?.compile_output || 'Compile Error' }

  const envelope = extractEnvelope(data?.stdout, nonce)
  if (envelope) {
    // Judge0 measures the whole harness process; prefer its numbers when present.
    if (data?.memory) envelope.memoryMb = Math.round((Number(data.memory) / 1024) * 10) / 10
    return envelope
  }
  return {
    phase: 'crash',
    detail: String(data?.stderr || data?.message || data?.status?.description || 'Runtime Error').trim(),
  }
}

function checkCppSyntax(code) {
  const wrapped = `#include <bits/stdc++.h>\nusing namespace std;\n${code}\n`
  return new Promise((resolve) => {
    const child = spawn('g++', ['-std=c++17', '-x', 'c++', '-fsyntax-only', '-'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let stderr = ''
    let timedOut = false
    // Parsing <bits/stdc++.h> can take several seconds on some toolchains (e.g. MinGW)
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, 8000)
    child.stderr.on('data', (d) => {
      if (stderr.length < 32 * 1024) stderr += d.toString('utf8')
    })
    child.stdin.on('error', () => {})
    child.on('error', () => {
      clearTimeout(timer)
      resolve({ missing: true })
    })
    child.on('close', (exitCode) => {
      clearTimeout(timer)
      resolve({ exitCode, stderr, timedOut })
    })
    child.stdin.write(wrapped)
    child.stdin.end()
  })
}

function normalizeLanguage(language) {
  const lower = String(language || '').toLowerCase()
  if (lower.includes('python')) return 'python'
  if (lower.includes('javascript')) return 'javascript'
  if (lower.includes('c++')) return 'cpp'
  return 'other'
}

function unsupportedLanguageError(language) {
  const err = new Error(
    `Ngôn ngữ ${language} chưa được hỗ trợ chấm theo hàm solve(...). Vui lòng dùng Python 3 hoặc JavaScript.`
  )
  err.status = 422
  return err
}

// ---------------------------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------------------------

export async function evaluateSubmission({
  language = 'Python 3',
  code = '',
  testCases = [],
  samples = [],
  timeLimitMs = 1000,
  judge0Url = process.env.JUDGE0_API_URL || '',
  judge0ApiKey = process.env.JUDGE0_API_KEY || '',
  allowLocalJudge = isLocalJudgeAllowed(),
}) {
  const effectiveCases =
    Array.isArray(testCases) && testCases.length > 0
      ? testCases
      : Array.isArray(samples)
        ? samples.map((s, idx) => ({
            caseIndex: idx + 1,
            args: Array.isArray(s.args) ? s.args : [],
            expected: s.expected ?? s.output,
            isSample: true,
            compareMode: 'exact',
          }))
        : []
  const limitMs = Math.max(50, Math.min(5000, Number(timeLimitMs) || 1000))
  const lang = normalizeLanguage(language)
  const trimmed = String(code || '').trim()

  if (!trimmed) {
    return makeVerdict('Compile Error', {
      totalCount: effectiveCases.length,
      judgeMode: judge0Url ? 'judge0' : 'local',
      detail: 'Mã nguồn không được để trống.',
    })
  }

  // C++17/Java: no solve()-harness exists yet, so no honest verdict is possible. Still surface real
  // compile errors locally when allowed, but never record a fake Wrong Answer / Accepted.
  if (lang === 'cpp' || lang === 'other') {
    if (lang === 'cpp' && !judge0Url && allowLocalJudge) {
      const syntax = await checkCppSyntax(trimmed)
      // A killed (timed-out) compiler says nothing about the code: never report that as Compile Error
      if (!syntax.missing && !syntax.timedOut && syntax.exitCode !== 0) {
        return gradeEnvelope({
          envelope: { phase: 'compile', detail: `C++17 Compile Error:\n${syntax.stderr.trim()}` },
          testCases: effectiveCases,
          judgeMode: 'cpp-syntax-check',
          limitMs,
        })
      }
    }
    throw unsupportedLanguageError(language)
  }

  const cases = effectiveCases.map((tc) => (Array.isArray(tc.args) ? tc.args : []))

  if (judge0Url) {
    const envelope = await runOnJudge0({ lang, code: trimmed, cases, limitMs, judge0Url, judge0ApiKey })
    return gradeEnvelope({ envelope, testCases: effectiveCases, judgeMode: 'judge0', limitMs })
  }

  // In-process JS (node:vm) and Python sandboxes are NOT security boundaries: a determined user can
  // escape them and run code as the server. Refuse to run them in production unless an operator
  // explicitly opts in; production grading must go through Judge0 (isolated containers).
  if (!allowLocalJudge) {
    const err = new Error(
      'Máy chấm chưa được cấu hình: production yêu cầu JUDGE0_API_URL (sandbox cô lập). ' +
        'Quản trị viên có thể tạm bật ALLOW_UNSAFE_LOCAL_JUDGE=true nếu chấp nhận rủi ro.'
    )
    err.status = 503
    throw err
  }

  if (lang === 'javascript') {
    const envelope = await runJavaScriptInWorker({ code: trimmed, cases, limitMs })
    return gradeEnvelope({ envelope, testCases: effectiveCases, judgeMode: 'sandbox-vm', limitMs })
  }

  const envelope = await runPythonLocally({ code: trimmed, cases, limitMs })
  return gradeEnvelope({ envelope, testCases: effectiveCases, judgeMode: 'python-sandbox', limitMs })
}

// ---------------------------------------------------------------------------------------------
// Browser judging: the visitor's browser runs the code, the server grades the outputs
// ---------------------------------------------------------------------------------------------
//
// On free serverless hosting there is no isolated sandbox to run untrusted code in (Vercel functions
// hold the deployment's secrets, and hosted Judge0 is paid). In that case the code runs in the
// submitter's own browser (JavaScript in a Web Worker, Python on Pyodide) against the test inputs,
// and only the raw outputs come back. Expected outputs never leave the server and grading still
// happens here, so passing still requires producing the right answers. Trade-off: hidden test
// inputs reach the browser, so a determined user could hard-code answers for them.

/**
 * Which judge runs submissions: a configured Judge0, the in-process sandboxes when allowed
 * (development and tests), otherwise the submitter's browser.
 */
export function resolveJudgeMode(env = process.env) {
  if (env.JUDGE0_API_URL) return 'judge0'
  if (env.JUDGE_MODE === 'browser') return 'browser'
  return isLocalJudgeAllowed(env) ? 'local' : 'browser'
}

const ENVELOPE_PHASES = new Set(['run', 'compile', 'missing', 'init', 'tle', 'oom', 'crash'])
const RESULT_KINDS = new Set(['ok', 'error', 'tle'])
const MAX_OUTPUT_JSON = 64 * 1024

function badClientResult(reason) {
  const err = new Error(`Kết quả chạy từ trình duyệt không hợp lệ (${reason}).`)
  err.status = 400
  return err
}

const clampNumber = (value, max) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0
}

/**
 * Rebuilds an untrusted envelope from the browser with only known fields, types and sizes.
 * Throws 400 for anything malformed.
 */
export function sanitizeClientEnvelope(raw, caseCount) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw badClientResult('định dạng')
  const phase = String(raw.phase || '')
  if (!ENVELOPE_PHASES.has(phase)) throw badClientResult('phase')
  const envelope = {
    phase,
    elapsedMs: clampNumber(raw.elapsedMs, 120_000),
    memoryMb: 0, // the browser cannot measure it reliably; shown as N/A
  }
  if (raw.detail !== undefined) envelope.detail = String(raw.detail).slice(0, 2000)
  if (phase !== 'run') return envelope

  if (!Array.isArray(raw.results) || raw.results.length > caseCount) throw badClientResult('results')
  envelope.results = raw.results.map((r) => {
    if (!r || typeof r !== 'object' || !RESULT_KINDS.has(r.kind)) throw badClientResult('result')
    if (r.kind === 'ok') {
      if (r.undef === true) return { kind: 'ok', undef: true }
      const json = String(r.json ?? '')
      if (json.length > MAX_OUTPUT_JSON) throw badClientResult('output quá lớn')
      return { kind: 'ok', json }
    }
    if (r.kind === 'error') return { kind: 'error', message: String(r.message ?? 'Runtime Error').slice(0, 500) }
    return { kind: 'tle' }
  })
  return envelope
}

/**
 * First half of a browser judgement: validates the request and returns what the browser needs to
 * run (inputs only), or a final verdict when no run is needed (empty code).
 */
export function prepareBrowserJudge({ language, code, testCases, timeLimitMs }) {
  const lang = normalizeLanguage(language)
  if (lang !== 'python' && lang !== 'javascript') throw unsupportedLanguageError(language)
  if (!String(code || '').trim()) {
    return {
      verdict: makeVerdict('Compile Error', {
        totalCount: testCases.length,
        judgeMode: 'browser',
        detail: 'Mã nguồn không được để trống.',
      }),
    }
  }
  return {
    needsClientRun: true,
    judgeMode: 'browser',
    language: lang,
    limitMs: Math.max(50, Math.min(5000, Number(timeLimitMs) || 1000)),
    cases: testCases.map((tc) => (Array.isArray(tc.args) ? tc.args : [])),
  }
}

/** Second half of a browser judgement: grades the outputs the browser reported. */
export function gradeBrowserResult({ clientResult, testCases, timeLimitMs }) {
  const envelope = sanitizeClientEnvelope(clientResult, testCases.length)
  const limitMs = Math.max(50, Math.min(5000, Number(timeLimitMs) || 1000))
  return gradeEnvelope({ envelope, testCases, judgeMode: 'browser', limitMs })
}
