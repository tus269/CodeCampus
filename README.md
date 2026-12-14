# CodeCampus

[![CI](https://github.com/tus269/CodeCampus/actions/workflows/ci.yml/badge.svg)](https://github.com/tus269/CodeCampus/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An online judge for practicing algorithms in Python and JavaScript, with game-style progression and an AI tutor that gives hints instead of answers. The UI is in English and Vietnamese.

Live demo: **https://codecampus-vn.vercel.app**

![Solving Two Sum in the workspace: problem statement on the left, Python editor and an Accepted result on the right](docs/screenshots/workspace.png)

| Problem set | Learning realms |
| :---: | :---: |
| ![Problem set with topic and difficulty filters](docs/screenshots/problems.png) | ![Learning realms page](docs/screenshots/learn.png) |

## What it does

- 65 problems with 239 test cases (109 of them hidden), graded for Python 3 and JavaScript.
- A split-pane workspace: problem statement, code editor, sample runs (`Run`) and full submissions (`Submit`), with verdicts `Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Runtime Error` and `Compile Error`.
- NIBI, a tutor built on Gemini that knows the current problem and is prompted to give the next step, an edge case or a complexity explanation, never a full solution. Replies that contain a complete `solve()` are dropped on the server.
- XP and levels for the first Accepted on each problem, six learning realms, a leaderboard, and a community forum with posts, comments and votes.
- Accounts with session cookies, a submission history, light and dark themes, and keyboard shortcuts.

## Engineering highlights

### Judging untrusted code at no cost

Running user code inside the Vercel function would put it next to the server's API keys, and hosted judges such as Judge0 on RapidAPI charge per submission. So in production the visitor's browser runs the code, and the server keeps the answers:

1. The page posts the code. The server replies with the test inputs only.
2. The browser runs `solve()` in a Web Worker: JavaScript directly, Python on [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly, served from this site). A worker that runs past the time limit is terminated, which stops infinite loops.
3. The page posts the raw outputs back. The server checks their shape and size, compares them with the expected outputs, and records the verdict and XP.

Expected outputs never leave the server. The judge workers get their own Content Security Policy; the JavaScript worker has `connect-src 'none'`, so submitted code cannot call the API with the user's cookies. The weak point: hidden test inputs reach the browser, so someone determined could hard-code answers. That is acceptable for a practice site; graded contests would need a self-hosted Judge0, which the server also supports.

```mermaid
sequenceDiagram
    participant B as Browser (Web Worker)
    participant S as Node server
    participant D as Database
    B->>S: POST /api/submissions { code }
    S->>D: load test cases
    S-->>B: { needsClientRun, cases: inputs only }
    B->>B: run solve() on each input (JS or Pyodide)
    B->>S: POST /api/submissions { code, clientResult: outputs }
    S->>S: validate, compare with expected outputs
    S->>D: save submission, update XP
    S-->>B: verdict
```

### One database layer, two drivers

The server talks to a small async interface (`get`, `all`, `run`, `transaction`). It runs on Node's built-in `node:sqlite` locally and in Docker, and on [Turso](https://turso.tech) (libSQL over HTTP) on Vercel, whose functions have no persistent disk. Foreign keys are off over Turso's HTTP API, so deletes that rely on cascades are written out explicitly inside a transaction. CI runs the unit tests against both drivers.

### Security

- Passwords hashed with scrypt and compared with `timingSafeEqual`. Sessions live in an `HttpOnly`, `SameSite=Lax`, `__Host-` prefixed cookie.
- A strict CSP built from hashes of the inline scripts (no `unsafe-inline`), plus HSTS, `X-Frame-Options` and a CORS allowlist.
- Rate limits on login, judging and chat, and request body size limits.
- Tests for data isolation between users, such as reading another user's submission by id.

### Running at $0

| Service | Plan | At the limit |
| :--- | :--- | :--- |
| Vercel | Hobby | The project pauses; there is no overage billing |
| Turso | Free, no card | Nothing to bill without a card on file |
| Gemini API | Free tier, `gemini-3.5-flash-lite` only | NIBI stops at a daily cap stored in the database (`GEMINI_DAILY_LIMIT`, default 200), below the free quota |
| Judging | In the browser | Nothing to pay |

The code calls no paid service: there is no paid AI provider, and a RapidAPI Judge0 URL is ignored. Google only charges if billing is turned on for the project that owns the Gemini key, so keep it off.

### Testing

- 167 unit and integration tests (Vitest), run in CI on SQLite and again on the libSQL driver.
- Playwright end-to-end tests for the judge flow and workspace tools, with axe-core accessibility checks.
- Lighthouse CI fails the build when the accessibility score drops below 0.9.
- Strict TypeScript, oxlint, and a production build on every push.

## Tech stack

| Area | Tools |
| :--- | :--- |
| Frontend | React 19, TypeScript 5.7, Tailwind CSS 4, Vite 8 |
| Backend | Node.js 22+ (`node:http`, no web framework), `node:sqlite`, libSQL / Turso |
| Judge | Web Workers, Pyodide (WebAssembly); optional self-hosted Judge0 |
| AI | Gemini API (`gemini-3.5-flash-lite`) |
| Testing | Vitest, React Testing Library, Playwright, axe-core, Lighthouse CI |
| Tooling | GitHub Actions, Docker (Node 24 Alpine), oxlint, oxfmt |

## Getting started

You need Node.js 22 or later and pnpm (npm also works).

```bash
pnpm install
cp .env.example .env    # optional: add GEMINI_API_KEY to enable NIBI
npm run dev             # frontend + API on http://localhost:5173
```

In development the server judges code in-process, so Python 3 must be on your `PATH` to run Python submissions. Set `JUDGE_MODE=browser` to use the in-browser judge instead.

To run the production build on one port:

```bash
npm run build
npm start               # http://localhost:3001
```

The database migrates itself on startup. To run the migrations on their own: `npm run db:migrate`.

### Checks

```bash
npm run typecheck
npm run lint
npm test                          # unit tests on node:sqlite
DB_DRIVER=libsql npm test         # the same tests on the libSQL driver
npm run test:e2e                  # Playwright
```

## Configuration

Copy `.env.example` to `.env`. All variables are optional in development.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3001` | Port for the server and API |
| `DB_PATH` | `./database/oj.sqlite` | SQLite file for local and Docker runs |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | *(empty)* | Use [Turso](https://turso.tech) instead of the local file. Required on serverless hosts such as Vercel, which have no persistent disk |
| `GEMINI_API_KEY` | *(empty)* | Server-only key for NIBI. Without it NIBI reports that it is unavailable |
| `GEMINI_DAILY_LIMIT` | `200` | Most Gemini requests NIBI makes per day, counted in Pacific time when Gemini quotas reset. Later questions get a "come back tomorrow" message |
| `ALLOWED_ORIGINS` | prod: `https://codecampus.edu.vn` | Comma-separated CORS allowlist (`*` is ignored) |
| `HSTS_MAX_AGE` | `300` | HSTS `max-age` in seconds |
| `JUDGE_MODE` | *(auto)* | `browser` forces the in-browser judge |
| `JUDGE0_API_URL` / `JUDGE0_API_KEY` | *(empty)* | Optional self-hosted Judge0 (the key is sent as `X-Auth-Token`). A `*.rapidapi.com` URL is ignored because it is paid |
| `ALLOW_UNSAFE_LOCAL_JUDGE` | `false` | Allow the in-process judge when `NODE_ENV=production`. It is not a security boundary, and it is always off on Vercel |
| `TRUST_PROXY` | `false` | Read the client IP from `X-Forwarded-For` (rightmost hop). Enable only behind your own reverse proxy |
| `MIGRATIONS_DIR` | `./database/migrations` | Where SQL migrations are read from (the Docker image uses `/app/migrations`) |

### Judge modes

| Mode | When | How code runs |
| :--- | :--- | :--- |
| `browser` | Production without Judge0 (the live site) | Web Worker for JavaScript, Pyodide for Python |
| `judge0` | `JUDGE0_API_URL` points at a self-hosted Judge0 | In Judge0's isolated containers |
| `sandbox-vm` / `python-sandbox` | Development, or `ALLOW_UNSAFE_LOCAL_JUDGE=true` outside Vercel | A memory-capped worker thread for JavaScript, a `python -I` subprocess for Python |

C++17 and Java have no `solve()` harness yet, so the server rejects those submissions with `422`.

## Deployment

### Vercel

The frontend and the `/api/*` server deploy together.

1. Add Turso from the Vercel Marketplace on the Free plan. It sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
2. Set `NODE_ENV=production`, `TRUST_PROXY=true`, `ALLOWED_ORIGINS=https://<your-domain>` and `GEMINI_API_KEY`.
3. Redeploy. Migrations run on the first request, and `GET /api/healthz` should return `"db": "ok"` and `"judgeMode": "browser"`.

### Docker

```bash
docker build -t codecampus:latest .
docker run -d -p 3001:3001 -v codecampus-data:/app/database --name codecampus-app codecampus:latest
```

The image is a two-stage Alpine build. The runtime stage holds only `server/`, `dist/` and the migrations, and runs as the unprivileged `node` user. Migrations live in `/app/migrations`, outside the data volume, so a newer image always applies its new migrations. Behind a reverse proxy, add `-e TRUST_PROXY=true` so rate limits see the real client IP. Code runs in the browser by default; set `JUDGE0_API_URL` to use Judge0, or build with `--build-arg INSTALL_PYTHON=true` and run with `-e ALLOW_UNSAFE_LOCAL_JUDGE=true` for the in-process judge.

## Project structure

```text
CodeCampus/
├── .github/workflows/ci.yml   # lint, typecheck, tests on both DB drivers, build, Lighthouse
├── database/migrations/       # numbered SQL migrations: schema, 65 problems, test cases
├── e2e/                       # Playwright tests (judge flow, workspace, accessibility)
├── public/judge/              # in-browser judge workers (JavaScript, Python on Pyodide)
├── scripts/                   # copy Pyodide into public/, prerender static pages
├── server/
│   ├── chat/mentor.js         # NIBI prompt and Gemini call
│   ├── db/                    # async DB facade, driver selection, migration runner
│   ├── judge/                 # judge modes, Python harness, server-side grading
│   ├── routes/                # auth, problems and submissions, community, chat
│   ├── utils/                 # HTTP helpers, rate limiter, security headers
│   └── index.js               # HTTP server, API routing, static SPA hosting
└── src/
    ├── components/            # UI primitives, workspace, layout
    ├── i18n/                  # English and Vietnamese strings
    ├── lib/browserJudge.ts    # runs submissions in Web Workers for the server
    ├── pages/                 # 13 pages, code-split per route
    └── test/unit/             # Vitest suites
```

## Limitations and next steps

- Hidden test inputs are visible to the browser in browser mode (see above).
- Memory use is not measured in the browser, so it shows as N/A.
- C++ and Java need per-problem typed `solve()` wrappers before they can be graded.
- Contests are static pages; a live scoreboard would need WebSockets.
- Accounts use passwords only; GitHub and Google sign-in are not built yet.

## Team

Built by [tus269](https://github.com/tus269), [SuDick11](https://github.com/SuDick11) and [nhatembo](https://github.com/nhatembo) as a course project for IE104 (Internet and Web Technologies) at UIT.

## License

[MIT](LICENSE)
