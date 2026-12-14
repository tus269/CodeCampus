// File: public/judge/js-worker.js
// Runs a JavaScript submission's solve() over the test inputs in a Web Worker (no DOM, own thread),
// reporting each case as it finishes so the page can stop an infinite loop by terminating the worker.
// Expected outputs are never sent here: the page posts the raw outputs to the server, which grades.
// Message protocol (worker -> page):
//   { type: 'init-done' }                       top-level code ran
//   { type: 'case-start', index }               about to run case `index`
//   { type: 'case-done', index, result }        result: { kind: 'ok', json | undef } | { kind: 'error', message } | { kind: 'tle' }
//   { type: 'done', envelope }                  final envelope (same shape as the server-side judges)
'use strict'

function describe(err) {
  try {
    if (err && typeof err === 'object' && typeof err.message === 'string') {
      return String(err.name || 'Error') + ': ' + err.message
    }
    return String(err)
  } catch (_) {
    return 'Error'
  }
}

function finish(envelope) {
  self.postMessage({ type: 'done', envelope: envelope })
}

self.onmessage = function (event) {
  var data = event.data || {}
  var code = String(data.code || '')
  var cases = Array.isArray(data.cases) ? data.cases : []
  var limitMs = Math.max(50, Math.min(5000, Number(data.limitMs) || 1000))
  var started = performance.now()
  var elapsed = function () {
    return Math.max(1, Math.round(performance.now() - started))
  }

  // 1. Compile (a syntax error surfaces here)
  var factory
  try {
    factory = new Function(
      code +
        '\n;return (typeof solve === "function" ? solve : (typeof Solution === "function" ? ' +
        '(function () { var inst = new Solution(); return typeof inst.solve === "function" ? inst.solve.bind(inst) : null })() : null));'
    )
  } catch (err) {
    finish({ phase: 'compile', detail: 'SyntaxError: ' + ((err && err.message) || 'Invalid JavaScript syntax'), elapsedMs: 0 })
    return
  }

  // 2. Run the top-level code and find solve()
  var solve
  try {
    solve = factory()
  } catch (err) {
    finish({ phase: 'init', detail: describe(err), elapsedMs: elapsed() })
    return
  }
  self.postMessage({ type: 'init-done' })
  if (typeof solve !== 'function') {
    finish({ phase: 'missing', elapsedMs: elapsed() })
    return
  }

  // 3. Every case, stopping at the first error or time-out
  var results = []
  for (var i = 0; i < cases.length; i++) {
    self.postMessage({ type: 'case-start', index: i })
    var args = JSON.parse(JSON.stringify(Array.isArray(cases[i]) ? cases[i] : []))
    var t0 = performance.now()
    var result
    try {
      var value = solve.apply(null, args)
      if (performance.now() - t0 > limitMs) {
        result = { kind: 'tle' }
      } else if (value === undefined) {
        result = { kind: 'ok', undef: true }
      } else {
        var json = JSON.stringify(value)
        result = { kind: 'ok', json: typeof json === 'string' ? json : 'null' }
      }
    } catch (err) {
      result = { kind: 'error', message: describe(err).slice(0, 500) }
    }
    results.push(result)
    self.postMessage({ type: 'case-done', index: i, result: result })
    if (result.kind !== 'ok') break
  }

  finish({ phase: 'run', results: results, elapsedMs: elapsed() })
}
