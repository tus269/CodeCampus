// File: scripts/copy-judge-assets.mjs
// Prepares the static files the in-browser judge needs (run before `vite` and `vite build`):
//   public/pyodide/                  Pyodide runtime, self-hosted (no CDN, no third-party requests)
//   public/judge/python_harness.py   the same Python harness the server-side judges run
// Both are generated, so they are git-ignored.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pyodideSrc = path.join(root, 'node_modules', 'pyodide')
const pyodideDest = path.join(root, 'public', 'pyodide')
const SKIP = /\.(map|d\.ts|html|md)$|^package\.json$/

fs.rmSync(pyodideDest, { recursive: true, force: true })
fs.mkdirSync(pyodideDest, { recursive: true })
let bytes = 0
for (const name of fs.readdirSync(pyodideSrc)) {
  const from = path.join(pyodideSrc, name)
  if (SKIP.test(name) || !fs.statSync(from).isFile()) continue
  fs.copyFileSync(from, path.join(pyodideDest, name))
  bytes += fs.statSync(from).size
}

fs.copyFileSync(
  path.join(root, 'server', 'judge', 'python_harness.py'),
  path.join(root, 'public', 'judge', 'python_harness.py')
)

const version = JSON.parse(fs.readFileSync(path.join(pyodideSrc, 'package.json'), 'utf8')).version
console.log(`[judge-assets] Pyodide ${version} (${(bytes / 1048576).toFixed(1)} MB) and the Python harness copied to public/`)
