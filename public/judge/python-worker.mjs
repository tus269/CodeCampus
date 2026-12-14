// File: public/judge/python-worker.mjs
// Runs a Python submission in the browser on Pyodide (CPython compiled to WebAssembly), using the
// same harness the server-side judges use (/judge/python_harness.py, copied there at build time).
// Pyodide is self-hosted under /pyodide/ (no CDN). The worker stays alive between runs so Python
// only loads once; the page terminates it on a time-out.
// Message protocol (worker -> page):
//   { type: 'ready' }              Pyodide is loaded and the run is starting (start the clock)
//   { type: 'done', envelope }     raw outputs, same shape as the server-side judges
//   { type: 'error', message }     Pyodide or the harness could not be loaded

let pyodidePromise = null
let harnessPromise = null

function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const { loadPyodide } = await import('/pyodide/pyodide.mjs')
      return loadPyodide({ indexURL: '/pyodide/' })
    })()
  }
  return pyodidePromise
}

function getHarness() {
  if (!harnessPromise) {
    harnessPromise = fetch('/judge/python_harness.py').then((res) => {
      if (!res.ok) throw new Error(`harness HTTP ${res.status}`)
      return res.text()
    })
  }
  return harnessPromise
}

function randomNonce() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return '@@CC_RESULT_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') + '@@'
}

self.onmessage = async (event) => {
  const { code = '', cases = [] } = event.data || {}
  let py
  let harness
  try {
    ;[py, harness] = await Promise.all([getPyodide(), getHarness()])
  } catch (err) {
    self.postMessage({ type: 'error', message: String((err && err.message) || err) })
    return
  }
  self.postMessage({ type: 'ready' })

  const nonce = randomNonce()
  const lines = []
  let stdinSent = false
  py.setStdin({
    stdin: () => {
      if (stdinSent) return undefined
      stdinSent = true
      return JSON.stringify({ code: String(code), cases, nonce })
    },
  })
  py.setStdout({ batched: (line) => lines.push(line) })
  py.setStderr({ batched: () => {} })

  // A fresh namespace per run; restore the real stdout the previous run swapped out
  py.runPython('import sys\nsys.stdout = sys.__stdout__\nsys.stdin = sys.__stdin__')
  const globals = py.globals.get('dict')()
  try {
    await py.runPythonAsync(harness, { globals })
  } catch (err) {
    // The harness ends with sys.exit(0) on some paths; anything else is reported below
    if (!/SystemExit/.test(String(err && err.message))) lines.push('')
  } finally {
    globals.destroy()
  }

  const line = [...lines].reverse().find((l) => l.startsWith(nonce))
  let envelope = { phase: 'crash', detail: 'Không thể phân tích kết quả chạy Python.' }
  if (line) {
    try {
      envelope = JSON.parse(line.slice(nonce.length))
    } catch {
      // keep the crash envelope
    }
  }
  self.postMessage({ type: 'done', envelope })
}
