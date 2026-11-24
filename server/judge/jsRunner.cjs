// File: server/judge/jsRunner.cjs
// Runs a JavaScript submission against a list of argument arrays and returns a raw "envelope" of
// per-case results. It never sees expected outputs: grading happens on the host (evaluator.js), so
// tampering with this process can at most misreport the user's own outputs.
//
// Kept as CommonJS + ES2017 syntax on purpose: the same source runs (a) inside a resource-limited
// worker thread for local judging and (b) as a standalone program on Judge0 (Node 12).
'use strict'

const vm = require('vm')
const { performance } = require('perf_hooks')

// Evaluated in the fresh context BEFORE user code. Captures intrinsics in a closure and exposes a
// single non-writable, non-configurable `__cc_run` entrypoint.
// Security invariant: the host never passes host-realm objects into the context (arguments travel
// as string literals embedded in script source) and only accepts primitive strings back. A host
// object inside the sandbox would let user code reach the host `Function` constructor
// (`x.constructor.constructor`), i.e. code execution outside the sandbox.
const BOOTSTRAP = `(() => {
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
    } catch (_) {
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
      const value = fn(...parse(argsJson));
      if (value === undefined) return stringify({ kind: 'ok', undef: true });
      const json = stringify(value);
      return stringify({ kind: 'ok', json: typeof json === 'string' ? json : 'null' });
    } catch (e) {
      try {
        return stringify({ kind: 'error', message: describe(e) });
      } catch (_) {
        return '{"kind":"error","message":"Error"}';
      }
    }
  };
  Object.defineProperty(G, '__cc_run', { value: run, writable: false, configurable: false, enumerable: false });
})();`

function isTimeout(err) {
  return Boolean(err && err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT')
}

/**
 * @param {{ code: string, cases: unknown[][], limitMs: number }} input
 * @returns {{ phase: string, detail?: string, results?: object[], elapsedMs: number }}
 */
function runJavaScriptCases(input) {
  const code = String(input.code || '')
  const cases = Array.isArray(input.cases) ? input.cases : []
  const limitMs = Math.max(50, Math.min(5000, Number(input.limitMs) || 1000))
  const start = performance.now()
  const elapsedMs = () => Math.max(1, Math.round(performance.now() - start))

  let userScript
  try {
    userScript = new vm.Script(code, { filename: 'submission.js' })
  } catch (err) {
    return {
      phase: 'compile',
      detail: 'SyntaxError: ' + ((err && err.message) || 'Invalid JavaScript syntax'),
      elapsedMs: 0,
    }
  }

  // `afterEvaluate` makes promise jobs run inside each script's timeout (Node >= 14; ignored before).
  const context = vm.createContext(Object.create(null), {
    codeGeneration: { strings: true, wasm: false },
    microtaskMode: 'afterEvaluate',
  })
  new vm.Script(BOOTSTRAP).runInContext(context, { timeout: 500 })

  try {
    userScript.runInContext(context, { timeout: limitMs, breakOnSigint: true })
  } catch (err) {
    // Only the host-created timeout error is inspected; other thrown values come from user code.
    if (isTimeout(err)) return { phase: 'tle', elapsedMs: elapsedMs() }
    return {
      phase: 'init',
      detail: 'RuntimeError: Mã nguồn ném lỗi khi khởi tạo (top-level).',
      elapsedMs: elapsedMs(),
    }
  }

  const results = []
  for (const args of cases) {
    const argsLiteral = JSON.stringify(JSON.stringify(Array.isArray(args) ? args : []))
    let raw
    try {
      raw = new vm.Script('__cc_run(' + argsLiteral + ')').runInContext(context, {
        timeout: limitMs,
        breakOnSigint: true,
      })
    } catch (err) {
      results.push(isTimeout(err) ? { kind: 'tle' } : { kind: 'error', message: 'Runtime Error' })
      break
    }

    let envelope = null
    if (typeof raw === 'string') {
      try {
        envelope = JSON.parse(raw)
      } catch (_) {
        envelope = null
      }
    }
    if (!envelope || typeof envelope !== 'object') {
      results.push({ kind: 'error', message: 'Môi trường chấm bị can thiệp hoặc trả về dữ liệu không hợp lệ.' })
      break
    }
    if (envelope.kind === 'missing') {
      return { phase: 'missing', elapsedMs: elapsedMs() }
    }
    if (envelope.kind === 'error') {
      results.push({ kind: 'error', message: String(envelope.message || 'Runtime Error').slice(0, 500) })
      break
    }
    results.push(
      envelope.undef
        ? { kind: 'ok', undef: true }
        : { kind: 'ok', json: String(envelope.json) }
    )
  }

  return { phase: 'run', results, elapsedMs: elapsedMs() }
}

module.exports = { runJavaScriptCases }
