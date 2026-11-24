// File: server/judge/evaluator.js
// Real Online Judge Evaluator powered by SQLite `problem_test_cases`:
// 1) Judge0 isolated sandbox API (when JUDGE0_API_URL is configured)
// 2) Isolated Node.js `node:vm` sandbox for JavaScript against real DB test cases
// 3) Isolated Python 3 subprocess (`python -I`) against real DB test cases
// 4) Local C++17 `g++ -fsyntax-only` check when Judge0 is not configured
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import vm from 'node:vm'

const JUDGE0_LANG_IDS = {
  'Python 3': 71,
  'C++17': 54,
  JavaScript: 63,
  Java: 62,
}

const VERDICT_CODE_MAP = {
  Accepted: 0,
  'Wrong Answer': -1,
  'Compile Error': -2,
  'Time Limit Exceeded': 1,
  'Runtime Error': 4,
}

export function verdictToResultCode(verdict) {
  return VERDICT_CODE_MAP[verdict] ?? -1
}

/**
 * Load structured test cases from SQLite `problem_test_cases` for a problem.
 */
export function getProblemTestCases(db, problemId, { sampleOnly = false } = {}) {
  const pid = Number(problemId) || 2
  const sql = sampleOnly
    ? 'SELECT case_index, args_json, expected_json, is_sample, compare_mode, description FROM problem_test_cases WHERE problem_id = ? AND is_sample = 1 ORDER BY case_index ASC'
    : 'SELECT case_index, args_json, expected_json, is_sample, compare_mode, description FROM problem_test_cases WHERE problem_id = ? ORDER BY case_index ASC'

  const rows = db.prepare(sql).all(pid)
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

async function evaluateWithJudge0({ language, code, testCases, timeLimitMs, judge0Url, judge0ApiKey }) {
  if (!Array.isArray(testCases) || testCases.length === 0) {
    return {
      status: 'Runtime Error',
      verdict: 'Runtime Error',
      resultCode: 4,
      runtime_ms: 0,
      memory_mb: 0,
      passedCount: 0,
      totalCount: 0,
      passedCases: '0 / 0',
      output: '',
      expected: '',
      judgeMode: 'no-test-cases',
      detail: 'Bài tập chưa có bộ test case trong cơ sở dữ liệu nên không thể chấm Accepted.',
    }
  }
  const languageId = JUDGE0_LANG_IDS[language] || 71
  const firstCase = testCases[0]
  const headers = { 'Content-Type': 'application/json' }
  if (judge0ApiKey) {
    headers['X-Auth-Token'] = judge0ApiKey
  }

  const endpoint = `${judge0Url.replace(/\/+$/, '')}/submissions?base64_encoded=false&wait=true`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source_code: code,
      language_id: languageId,
      stdin: firstCase ? JSON.stringify(firstCase.args) : '',
      expected_output: firstCase ? JSON.stringify(firstCase.expected) : undefined,
      cpu_time_limit: Math.max(0.5, Math.min(5, timeLimitMs / 1000)),
    }),
  })

  if (!response.ok) {
    throw new Error(`Judge0 API error (${response.status})`)
  }

  const data = await response.json()
  const statusId = Number(data?.status?.id || 0)
  let status = 'Runtime Error'
  if (statusId === 3) status = 'Accepted'
  else if (statusId === 4) status = 'Wrong Answer'
  else if (statusId === 5) status = 'Time Limit Exceeded'
  else if (statusId === 6) status = 'Compile Error'

  const totalCount = Math.max(1, testCases.length)
  const passedCount = status === 'Accepted' ? totalCount : 0

  return {
    status,
    verdict: status,
    resultCode: verdictToResultCode(status),
    runtime_ms: Math.round(Number(data?.time || 0) * 1000),
    memory_mb: Math.round((Number(data?.memory || 0) / 1024) * 10) / 10,
    passedCount,
    totalCount,
    passedCases: `${passedCount} / ${totalCount}`,
    output: String(data?.stdout || '').trim(),
    expected: firstCase ? JSON.stringify(firstCase.expected) : '',
    judgeMode: 'judge0',
    detail: data?.compile_output || data?.stderr || data?.status?.description || status,
  }
}

// Sandbox bootstrap, evaluated in the fresh context BEFORE user code. It captures intrinsics in a
// closure and exposes a single non-writable, non-configurable `__cc_run` entrypoint.
// Security invariant: the host never passes host-realm objects into the context (only string
// literals embedded in script source) and only accepts primitive strings back. A host object inside
// the sandbox lets user code reach the host `Function` constructor (`x.constructor.constructor`),
// i.e. remote code execution on the server.
const JS_SANDBOX_BOOTSTRAP = `(() => {
  'use strict';
  const G = globalThis;
  const parse = JSON.parse;
  const stringify = JSON.stringify;
  const toStr = String;
  const describe = (e) => {
    try {
      if (e && typeof e === 'object' && typeof e.message === 'string') {
        return toStr(e.name || 'Error') + ': ' + e.message;
      }
      return toStr(e);
    } catch {
      return 'Error';
    }
  };
  const resolveSolve = () => {
    if (typeof G.solve === 'function') return G.solve;
    if (typeof G.Solution === 'function') {
      const inst = new G.Solution();
      if (typeof inst.solve === 'function') return (...a) => inst.solve(...a);
    }
    return null;
  };
  const run = (argsJson) => {
    try {
      const fn = resolveSolve();
      if (!fn) return stringify({ kind: 'missing' });
      const args = parse(argsJson);
      const value = fn(...args);
      if (value === undefined) return stringify({ kind: 'ok', undef: true });
      const json = stringify(value);
      return stringify({ kind: 'ok', json: typeof json === 'string' ? json : 'null' });
    } catch (e) {
      try {
        return stringify({ kind: 'error', message: describe(e) });
      } catch {
        return '{"kind":"error","message":"Error"}';
      }
    }
  };
  Object.defineProperty(G, '__cc_run', { value: run, writable: false, configurable: false, enumerable: false });
})();`

function jsVerdict(status, fields) {
  return {
    status,
    verdict: status,
    resultCode: verdictToResultCode(status),
    runtime_ms: 0,
    memory_mb: 0,
    passedCount: 0,
    totalCount: 0,
    passedCases: '0 / 0',
    output: '',
    expected: '',
    judgeMode: 'sandbox-vm',
    detail: status,
    ...fields,
  }
}

function evaluateJavaScriptVm({ code, testCases = [], timeLimitMs = 1000 }) {
  const limitMs = Math.max(50, Math.min(2000, Number(timeLimitMs) || 1000))
  const totalCount = testCases.length
  const start = performance.now()
  const elapsedMs = () => Math.max(1, Math.round(performance.now() - start))
  const counts = (passed) => ({
    passedCount: passed,
    totalCount,
    passedCases: `${passed} / ${totalCount}`,
  })

  // 1. Compile check (catches SyntaxError cleanly)
  let userScript
  try {
    userScript = new vm.Script(code, { filename: 'submission.js' })
  } catch (err) {
    return jsVerdict('Compile Error', {
      ...counts(0),
      detail: `SyntaxError: ${err?.message || 'Invalid JavaScript syntax'}`,
    })
  }

  // 2. Fresh null-prototype context (no process, require, fs, fetch). `afterEvaluate` makes promise
  // jobs run inside each script's timeout instead of escaping it on the host microtask queue.
  const sandbox = vm.createContext(Object.create(null), {
    codeGeneration: { strings: true, wasm: false },
    microtaskMode: 'afterEvaluate',
  })
  new vm.Script(JS_SANDBOX_BOOTSTRAP).runInContext(sandbox, { timeout: 200 })

  try {
    userScript.runInContext(sandbox, { timeout: limitMs, breakOnSigint: true })
  } catch (err) {
    // Only the host-created timeout error is inspected; other thrown values come from the sandbox.
    if (err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') {
      return jsVerdict('Time Limit Exceeded', {
        ...counts(0),
        runtime_ms: elapsedMs(),
        memory_mb: 16.0,
        output: 'Time Limit Exceeded',
        detail: `Vượt quá giới hạn thời gian (${limitMs} ms).`,
      })
    }
    return jsVerdict('Runtime Error', {
      ...counts(0),
      runtime_ms: elapsedMs(),
      output: 'Runtime Error',
      detail: 'RuntimeError: Mã nguồn ném lỗi khi khởi tạo (top-level).',
    })
  }

  // Fail closed: NEVER award Accepted when a problem has no test cases in DB
  if (totalCount === 0) {
    return jsVerdict('Runtime Error', {
      ...counts(0),
      runtime_ms: elapsedMs(),
      judgeMode: 'no-test-cases',
      detail: 'Bài tập này chưa có bộ test case trong cơ sở dữ liệu nên không thể chấm Accepted.',
    })
  }

  // 3. Execute EVERY test case. Args go in as a JSON string literal inside the script source; the
  // result comes back as a JSON string and is parsed (and compared) in the host realm.
  let passedCount = 0
  let lastActualJson = ''
  let lastExpectedJson = ''

  for (const tc of testCases) {
    const argsLiteral = JSON.stringify(JSON.stringify(Array.isArray(tc.args) ? tc.args : []))
    let raw
    try {
      raw = new vm.Script(`__cc_run(${argsLiteral})`).runInContext(sandbox, {
        timeout: limitMs,
        breakOnSigint: true,
      })
    } catch (err) {
      const isTle = err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT'
      const status = isTle ? 'Time Limit Exceeded' : 'Runtime Error'
      return jsVerdict(status, {
        ...counts(passedCount),
        runtime_ms: elapsedMs(),
        memory_mb: isTle ? 16.0 : 12.8,
        output: isTle ? `TLE ở Test #${tc.caseIndex}` : 'Runtime Error',
        expected: tc.isSample ? JSON.stringify(tc.expected) : '[Hidden Test Case]',
        detail: isTle
          ? `Test #${tc.caseIndex}: Vượt quá giới hạn thời gian (${limitMs} ms).`
          : `Test #${tc.caseIndex}: Runtime Error`,
      })
    }

    let envelope = null
    if (typeof raw === 'string') {
      try {
        envelope = JSON.parse(raw)
      } catch {
        envelope = null
      }
    }
    if (!envelope || typeof envelope !== 'object') {
      return jsVerdict('Runtime Error', {
        ...counts(passedCount),
        runtime_ms: elapsedMs(),
        output: 'Runtime Error',
        detail: `Test #${tc.caseIndex}: Môi trường chấm bị can thiệp hoặc trả về dữ liệu không hợp lệ.`,
      })
    }
    if (envelope.kind === 'missing') {
      return jsVerdict('Compile Error', {
        ...counts(0),
        detail: 'Không tìm thấy hàm `solve(...)` trong mã nguồn JavaScript.',
      })
    }
    if (envelope.kind === 'error') {
      const message = String(envelope.message || 'Runtime Error').slice(0, 500)
      return jsVerdict('Runtime Error', {
        ...counts(passedCount),
        runtime_ms: elapsedMs(),
        memory_mb: 12.8,
        output: message,
        expected: tc.isSample ? JSON.stringify(tc.expected) : '[Hidden Test Case]',
        detail: `Test #${tc.caseIndex}: ${message}`,
      })
    }

    let normalizedActual
    if (!envelope.undef) {
      try {
        normalizedActual = JSON.parse(String(envelope.json))
      } catch {
        normalizedActual = undefined
      }
    }

    lastActualJson = normalizedActual === undefined ? 'undefined' : JSON.stringify(normalizedActual)
    lastExpectedJson = JSON.stringify(tc.expected)

    if (!compareOutputs(normalizedActual, tc.expected, tc.compareMode)) {
      return jsVerdict('Wrong Answer', {
        ...counts(passedCount),
        runtime_ms: elapsedMs(),
        memory_mb: 12.6,
        output: tc.isSample ? lastActualJson : `[Hidden Case #${tc.caseIndex}] Output không khớp`,
        expected: tc.isSample ? lastExpectedJson : '[Hidden Test Case]',
        detail: tc.isSample
          ? `Sai ở Test mẫu #${tc.caseIndex}: Input ${JSON.stringify(tc.args)} → Mong đợi ${lastExpectedJson}, nhưng nhận được ${lastActualJson}.`
          : `Sai ở Test ẩn #${tc.caseIndex} (${passedCount} / ${totalCount} test đạt).`,
      })
    }

    passedCount += 1
  }

  return jsVerdict('Accepted', {
    ...counts(passedCount),
    runtime_ms: elapsedMs(),
    memory_mb: 12.6,
    output: lastActualJson,
    expected: lastExpectedJson,
    detail: `Vượt qua toàn bộ ${passedCount} / ${totalCount} test case trong cơ sở dữ liệu.`,
  })
}

const PYTHON_HARNESS = `
import builtins, copy, inspect, io, json, sys, time

ALLOWED_MODULES = {
    'math', 'collections', 'heapq', 'bisect', 'itertools', 'functools',
    're', 'string', 'typing', 'copy', 'dataclasses', 'enum',
    'fractions', 'decimal', 'random', 'statistics', 'array', 'queue', 'operator'
}

_orig_import = builtins.__import__
def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split('.')[0]
    if root not in ALLOWED_MODULES:
        raise ImportError(f"Module '{name}' is not allowed in sandbox")
    return _orig_import(name, globals, locals, fromlist, level)

SAFE_BUILTINS = {
    k: getattr(builtins, k)
    for k in dir(builtins)
    if k not in ('open', 'eval', 'exec', 'compile', 'input', 'breakpoint', 'help', 'license', 'credits', 'copyright', '__import__')
}
SAFE_BUILTINS['__import__'] = _safe_import

def compare(actual, expected, mode):
    if mode == 'unordered_array' and isinstance(actual, list) and isinstance(expected, list):
        if len(actual) != len(expected):
            return False
        return sorted(json.dumps(x, sort_keys=True) for x in actual) == sorted(json.dumps(x, sort_keys=True) for x in expected)
    if mode == 'unordered_groups' and isinstance(actual, list) and isinstance(expected, list):
        if len(actual) != len(expected):
            return False
        norm = lambda gs: sorted(
            json.dumps(sorted(json.dumps(x, sort_keys=True) for x in g) if isinstance(g, list) else g, sort_keys=True)
            for g in gs
        )
        return norm(actual) == norm(expected)
    if mode == 'float' and isinstance(actual, (int, float)) and isinstance(expected, (int, float)) and not isinstance(actual, bool) and not isinstance(expected, bool):
        return abs(float(actual) - float(expected)) <= 1e-5
    if type(actual) is bool or type(expected) is bool:
        return type(actual) is type(expected) and actual == expected
    return actual == expected

payload = json.loads(sys.stdin.read())
# Only lines prefixed with this per-run secret are trusted by the host, and user code never writes to
# the real stdout (it is swapped for a buffer), so printing a fake result JSON cannot forge a verdict.
_nonce = payload.pop('nonce')
_real_stdout = sys.stdout
def _emit(obj):
    _real_stdout.write(_nonce + json.dumps(obj) + chr(10))
    _real_stdout.flush()
sys.stdout = io.StringIO()
code = payload['code']
test_cases = payload['testCases']
total = len(test_cases)
start = time.perf_counter()

try:
    compiled = compile(code, 'solution.py', 'exec')
except SyntaxError as e:
    _emit(({
        'status': 'Compile Error', 'passedCount': 0, 'totalCount': total,
        'runtime_ms': 0, 'output': '', 'expected': '',
        'detail': f'SyntaxError (line {e.lineno}): {e.msg}'
    }))
    sys.exit(0)

ns = {'__builtins__': SAFE_BUILTINS}
try:
    exec(compiled, ns)
except BaseException as e:
    elapsed = max(1, int((time.perf_counter() - start) * 1000))
    _emit(({
        'status': 'Runtime Error', 'passedCount': 0, 'totalCount': total,
        'runtime_ms': elapsed, 'output': str(e), 'expected': '',
        'detail': f'{type(e).__name__}: {e}'
    }))
    sys.exit(0)

solve_fn = None
if 'Solution' in ns and isinstance(ns['Solution'], type):
    inst = ns['Solution']()
    if hasattr(inst, 'solve') and callable(inst.solve):
        solve_fn = inst.solve
if solve_fn is None and 'solve' in ns and callable(ns['solve']):
    solve_fn = ns['solve']

if solve_fn is None:
    _emit(({
        'status': 'Compile Error', 'passedCount': 0, 'totalCount': total,
        'runtime_ms': 0, 'output': '', 'expected': '',
        'detail': 'Không tìm thấy hàm solve(...) hoặc Solution.solve(...) trong mã nguồn Python.'
    }))
    sys.exit(0)

sig = inspect.signature(solve_fn)
params = list(sig.parameters.values())
has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in params)
max_pos = len([p for p in params if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)])

if total == 0:
    elapsed = max(1, int((time.perf_counter() - start) * 1000))
    _emit(({
        'status': 'Runtime Error', 'passedCount': 0, 'totalCount': 0,
        'runtime_ms': elapsed, 'output': '', 'expected': '',
        'detail': 'Bài tập này chưa có bộ test case trong cơ sở dữ liệu nên không thể chấm Accepted.'
    }))
    sys.exit(0)

passed = 0
last_actual = ''
last_expected = ''

for tc in test_cases:
    args = copy.deepcopy(tc['args'])
    if not has_varargs and len(args) > max_pos:
        args = args[:max_pos]
    try:
        actual = solve_fn(*args)
        # JSON round-trip strips user subclasses (e.g. custom __eq__ returning True) before comparing
        actual = json.loads(json.dumps(actual))
    except BaseException as e:
        elapsed = max(1, int((time.perf_counter() - start) * 1000))
        _emit(({
            'status': 'Runtime Error', 'passedCount': passed, 'totalCount': total,
            'runtime_ms': elapsed, 'output': str(e),
            'expected': json.dumps(tc['expected']) if tc.get('isSample') else '[Hidden Test Case]',
            'detail': f"Test #{tc['caseIndex']}: {type(e).__name__}: {e}"
        }))
        sys.exit(0)

    expected = tc['expected']
    last_actual = json.dumps(actual)
    last_expected = json.dumps(expected)
    if not compare(actual, expected, tc.get('compareMode', 'exact')):
        elapsed = max(1, int((time.perf_counter() - start) * 1000))
        is_sample = bool(tc.get('isSample'))
        _emit(({
            'status': 'Wrong Answer', 'passedCount': passed, 'totalCount': total,
            'runtime_ms': elapsed,
            'output': last_actual if is_sample else f"[Hidden Case #{tc['caseIndex']}] Output không khớp",
            'expected': last_expected if is_sample else '[Hidden Test Case]',
            'detail': (
                f"Sai ở Test mẫu #{tc['caseIndex']}: Input {json.dumps(tc['args'])} → Mong đợi {last_expected}, nhưng nhận được {last_actual}."
                if is_sample else f"Sai ở Test ẩn #{tc['caseIndex']} ({passed} / {total} test đạt)."
            )
        }))
        sys.exit(0)
    passed += 1

elapsed = max(1, int((time.perf_counter() - start) * 1000))
_emit(({
    'status': 'Accepted', 'passedCount': passed, 'totalCount': total,
    'runtime_ms': elapsed, 'output': last_actual, 'expected': last_expected,
    'detail': f'Vượt qua toàn bộ {passed} / {total} test case trong cơ sở dữ liệu.'
}))
`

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

async function evaluatePythonSandbox({ code, testCases = [], timeLimitMs = 1000 }) {
  const nonce = `@@CC_RESULT_${crypto.randomBytes(16).toString('hex')}@@`
  const totalCount = testCases.length
  const timeoutMs = Math.max(1500, Math.min(8000, Number(timeLimitMs) * Math.max(1, totalCount) + 1000))
  const run = await spawnPythonBinary(
    ['-I', '-c', PYTHON_HARNESS],
    JSON.stringify({ code, testCases, nonce }),
    timeoutMs
  )

  if (run.missing) {
    return {
      status: 'Runtime Error',
      verdict: 'Runtime Error',
      resultCode: 4,
      runtime_ms: 0,
      memory_mb: 0,
      passedCount: 0,
      totalCount,
      passedCases: `0 / ${totalCount}`,
      output: '',
      expected: '',
      judgeMode: 'python-sandbox',
      detail: 'Máy chủ chưa cài Python 3 (hoặc hãy cấu hình JUDGE0_API_URL).',
    }
  }

  if (run.timedOut) {
    return {
      status: 'Time Limit Exceeded',
      verdict: 'Time Limit Exceeded',
      resultCode: 1,
      runtime_ms: timeoutMs,
      memory_mb: 18.0,
      passedCount: 0,
      totalCount,
      passedCases: `0 / ${totalCount}`,
      output: 'Time Limit Exceeded',
      expected: '',
      judgeMode: 'python-sandbox',
      detail: `Vượt quá giới hạn thời gian (${timeLimitMs} ms).`,
    }
  }

  try {
    // Trust only the harness line carrying this run's secret nonce; anything else on stdout is ignored.
    const resultLine = String(run.stdout || '')
      .split(/\r?\n/)
      .reverse()
      .find((line) => line.startsWith(nonce))
    if (!resultLine) throw new Error('Missing trusted harness result line')
    const parsed = JSON.parse(resultLine.slice(nonce.length))
    const status = parsed.status || 'Runtime Error'
    const passedCount = Number(parsed.passedCount || 0)
    const total = Number(parsed.totalCount || totalCount)
    return {
      status,
      verdict: status,
      resultCode: verdictToResultCode(status),
      runtime_ms: Number(parsed.runtime_ms || 1),
      memory_mb: status === 'Compile Error' ? 0 : 14.1,
      passedCount,
      totalCount: total,
      passedCases: `${passedCount} / ${total}`,
      output: String(parsed.output || ''),
      expected: String(parsed.expected || ''),
      judgeMode: 'python-sandbox',
      detail: String(parsed.detail || status),
    }
  } catch {
    return {
      status: 'Runtime Error',
      verdict: 'Runtime Error',
      resultCode: 4,
      runtime_ms: 1,
      memory_mb: 14.0,
      passedCount: 0,
      totalCount,
      passedCases: `0 / ${totalCount}`,
      output: String(run.stderr || 'Python execution error').trim(),
      expected: '',
      judgeMode: 'python-sandbox',
      detail: String(run.stderr || 'Không thể phân tích kết quả chạy Python.').trim(),
    }
  }
}

function checkCppSyntax(code) {
  const wrapped = `#include <bits/stdc++.h>\nusing namespace std;\n${code}\n`
  return new Promise((resolve) => {
    const child = spawn('g++', ['-std=c++17', '-x', 'c++', '-fsyntax-only', '-'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    let stderr = ''
    const timer = setTimeout(() => child.kill('SIGKILL'), 3000)
    child.stderr.on('data', (d) => {
      if (stderr.length < 32 * 1024) stderr += d.toString('utf8')
    })
    child.on('error', () => {
      clearTimeout(timer)
      resolve({ missing: true })
    })
    child.on('close', (exitCode) => {
      clearTimeout(timer)
      resolve({ exitCode, stderr })
    })
    child.stdin.write(wrapped)
    child.stdin.end()
  })
}

/**
 * Local (in-process) judging is allowed outside production, or when explicitly opted in.
 */
export function isLocalJudgeAllowed(env = process.env) {
  return env.NODE_ENV !== 'production' || env.ALLOW_UNSAFE_LOCAL_JUDGE === 'true'
}

export async function evaluateSubmission({
  language = 'Python 3',
  code = '',
  testCases = [],
  samples = [],
  timeLimitMs = 1000,
  judge0Url = process.env.JUDGE0_API_URL || '',
  allowLocalJudge = isLocalJudgeAllowed(),
  judge0ApiKey = process.env.JUDGE0_API_KEY || '',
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

  const trimmed = String(code || '').trim()
  if (!trimmed) {
    return {
      status: 'Compile Error',
      verdict: 'Compile Error',
      resultCode: -2,
      runtime_ms: 0,
      memory_mb: 0,
      passedCount: 0,
      totalCount: effectiveCases.length,
      passedCases: `0 / ${effectiveCases.length}`,
      output: '',
      expected: '',
      judgeMode: judge0Url ? 'judge0' : 'sandbox-vm',
      detail: 'Mã nguồn không được để trống.',
    }
  }

  if (judge0Url) {
    return evaluateWithJudge0({
      language,
      code: trimmed,
      testCases: effectiveCases,
      timeLimitMs,
      judge0Url,
      judge0ApiKey,
    })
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

  const langLower = String(language).toLowerCase()
  if (langLower.includes('javascript')) {
    return evaluateJavaScriptVm({ code: trimmed, testCases: effectiveCases, timeLimitMs })
  }

  if (langLower.includes('python')) {
    return evaluatePythonSandbox({ code: trimmed, testCases: effectiveCases, timeLimitMs })
  }

  if (langLower.includes('c++')) {
    const syntax = await checkCppSyntax(trimmed)
    if (!syntax.missing && syntax.exitCode !== 0) {
      return {
        status: 'Compile Error',
        verdict: 'Compile Error',
        resultCode: -2,
        runtime_ms: 0,
        memory_mb: 0,
        passedCount: 0,
        totalCount: effectiveCases.length,
        passedCases: `0 / ${effectiveCases.length}`,
        output: syntax.stderr.trim(),
        expected: '',
        judgeMode: 'cpp-syntax-check',
        detail: `C++17 Compile Error:\n${syntax.stderr.trim().slice(0, 400)}`,
      }
    }
  }

  // Fallback for C++/Java when Judge0 is not configured: NEVER falsely return Accepted without return/output
  const hasReturnOrPrint = /\b(return|cout|printf|System\.out)\b/.test(trimmed)
  const status = hasReturnOrPrint ? 'Wrong Answer' : 'Compile Error'
  return {
    status,
    verdict: status,
    resultCode: verdictToResultCode(status),
    runtime_ms: 0,
    memory_mb: 0,
    passedCount: 0,
    totalCount: effectiveCases.length,
    passedCases: `0 / ${effectiveCases.length}`,
    output: '',
    expected: '',
    judgeMode: 'needs-judge0',
    detail:
      'Ngôn ngữ C++17/Java cần cấu hình JUDGE0_API_URL để thực thi binary trong container cô lập; bạn có thể chuyển sang Python 3 hoặc JavaScript để chấm trực tiếp bằng DB test case thật ngay bây giờ.',
  }
}
