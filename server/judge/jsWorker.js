// File: server/judge/jsWorker.js
// Worker-thread entry for local JavaScript judging. Running in a worker (instead of on the main
// thread) gives each submission a V8 heap cap via `resourceLimits` and keeps a slow submission from
// blocking the HTTP event loop; the parent terminates the worker on a hard wall-clock deadline.
import { getHeapStatistics } from 'node:v8'
import { parentPort, workerData } from 'node:worker_threads'
import runner from './jsRunner.cjs'

const envelope = runner.runJavaScriptCases(workerData)
envelope.memoryMb = Math.round((getHeapStatistics().used_heap_size / (1024 * 1024)) * 10) / 10
parentPort.postMessage(envelope)
