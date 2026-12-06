import { cp, copyFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const [stageDir, backendOrigin] = process.argv.slice(2)
if (!stageDir || !backendOrigin) throw new Error('Supply a new staging directory and the Render backend URL.')
const backend = new URL(backendOrigin)
if (backend.protocol !== 'https:' || !backend.hostname.endsWith('.onrender.com')) {
  throw new Error('The backend must be an HTTPS Render service.')
}

const output = path.resolve(stageDir, '.vercel/output')
const relay = path.join(output, 'functions/_internal/gemini.func')
await mkdir(output, { recursive: true })
await cp('dist', path.join(output, 'static'), { recursive: true, force: false, errorOnExist: true })
await mkdir(relay, { recursive: true })
await copyFile('server/chat/geminiRelay.js', path.join(relay, 'relay.mjs'))

await writeFile(path.join(relay, '.vc-config.json'), JSON.stringify({
  runtime: 'nodejs24.x',
  handler: 'relay.mjs',
  launcherType: 'Nodejs',
  regions: ['iad1'],
  maxDuration: 15,
}, null, 2))

await writeFile(path.join(output, 'config.json'), JSON.stringify({
  version: 3,
  routes: [
    { src: '^(/api(?:/.*)?)$', dest: backend.origin + '$1' },
    { src: '^/learn/?$', dest: '/learn/index.html' },
    { handle: 'filesystem' },
    {
      src: '^/(problems(/[^/]+)?|learn/[^/]+|profile/[^/]+|submissions|contests|contest|community|daily|leaderboard|login|register|settings)/?$',
      dest: '/index.html',
    },
  ],
}, null, 2))
