// File: src/lib/browserJudge.ts
// Runs a submission in the visitor's browser when the server asks for it (judge mode "browser").
// The server sends only the test inputs; this returns the raw outputs ("envelope"), which the page
// posts back for the server to grade against the expected outputs it keeps to itself.
//   JavaScript: a Web Worker (public/judge/js-worker.js), restarted for every run.
//   Python:     Pyodide in a Web Worker (public/judge/python-worker.mjs), kept warm between runs.
// Infinite loops are stopped by terminating the worker once the time budget runs out.

export type ClientCaseResult =
  | { kind: 'ok'; json?: string; undef?: boolean }
  | { kind: 'error'; message: string }
  | { kind: 'tle' }

export type ClientEnvelope = {
  phase: 'run' | 'compile' | 'missing' | 'init' | 'tle' | 'oom' | 'crash'
  elapsedMs?: number
  detail?: string
  results?: ClientCaseResult[]
}

export type ClientRunRequest = {
  language: 'javascript' | 'python'
  code: string
  cases: unknown[][]
  limitMs: number
}

/** Grace on top of the per-case limit for worker start-up and messaging. */
const SLACK_MS = 400
/** Top-level code (outside solve) gets this long before it counts as a time-out. */
const INIT_BUDGET_MS = 3000
/** Downloading and starting Pyodide the first time (≈ 13 MB, cached afterwards). */
const PYODIDE_LOAD_BUDGET_MS = 90_000

export function runJavaScriptInBrowser({ code, cases, limitMs }: Omit<ClientRunRequest, 'language'>) {
  return new Promise<ClientEnvelope>((resolve) => {
    const worker = new Worker('/judge/js-worker.js')
    const results: ClientCaseResult[] = []
    const started = performance.now()
    let timer: ReturnType<typeof setTimeout> | undefined
    let settled = false

    const finish = (envelope: ClientEnvelope) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      worker.terminate()
      resolve(envelope)
    }
    const arm = (ms: number, onExpire: () => void) => {
      clearTimeout(timer)
      timer = setTimeout(onExpire, ms)
    }
    const elapsed = () => Math.max(1, Math.round(performance.now() - started))

    arm(INIT_BUDGET_MS, () => finish({ phase: 'tle', elapsedMs: elapsed() }))

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data || {}
      if (msg.type === 'case-start') {
        // A case that runs past its limit is a time-out (stops an infinite loop)
        arm(limitMs + SLACK_MS, () => {
          results.push({ kind: 'tle' })
          finish({ phase: 'run', results, elapsedMs: elapsed() })
        })
      } else if (msg.type === 'case-done') {
        clearTimeout(timer)
        results.push(msg.result)
      } else if (msg.type === 'done') {
        finish(msg.envelope)
      }
    }
    worker.onerror = (event) => {
      event.preventDefault()
      finish({ phase: 'crash', detail: event.message || 'Worker error', elapsedMs: elapsed() })
    }
    worker.postMessage({ code, cases, limitMs })
  })
}

let pythonWorker: Worker | null = null

function getPythonWorker() {
  if (!pythonWorker) pythonWorker = new Worker('/judge/python-worker.mjs', { type: 'module' })
  return pythonWorker
}

function dropPythonWorker() {
  pythonWorker?.terminate()
  pythonWorker = null
}

export function runPythonInBrowser(
  { code, cases, limitMs }: Omit<ClientRunRequest, 'language'>,
  { onLoading }: { onLoading?: () => void } = {}
) {
  return new Promise<ClientEnvelope>((resolve, reject) => {
    const worker = getPythonWorker()
    let started = 0
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      worker.onmessage = null
      worker.onerror = null
      fn()
    }

    // Until the worker says it is ready, the time spent is Pyodide loading, not the user's code
    onLoading?.()
    timer = setTimeout(() => {
      dropPythonWorker()
      finish(() => reject(new Error('Không tải được Python (Pyodide) trong trình duyệt.')))
    }, PYODIDE_LOAD_BUDGET_MS)

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data || {}
      if (msg.type === 'ready') {
        started = performance.now()
        clearTimeout(timer)
        // The harness checks each case's time itself; this stops code that never returns
        timer = setTimeout(() => {
          dropPythonWorker()
          finish(() => resolve({ phase: 'tle', elapsedMs: Math.round(performance.now() - started) }))
        }, INIT_BUDGET_MS + Math.max(1, cases.length) * (limitMs + SLACK_MS))
      } else if (msg.type === 'done') {
        finish(() => resolve(msg.envelope))
      } else if (msg.type === 'error') {
        dropPythonWorker()
        finish(() => reject(new Error(`Không tải được Python (Pyodide): ${msg.message}`)))
      }
    }
    worker.onerror = (event) => {
      event.preventDefault()
      dropPythonWorker()
      finish(() => reject(new Error(event.message || 'Python worker error')))
    }
    worker.postMessage({ code, cases })
  })
}

export function runInBrowser(request: ClientRunRequest, options: { onLoading?: () => void } = {}) {
  if (request.language === 'python') return runPythonInBrowser(request, options)
  return runJavaScriptInBrowser(request)
}
