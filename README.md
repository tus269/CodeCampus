# CodeCampus

> **Academic Online Judge & RPG Coding Adventure Platform**

CodeCampus is a modern, high-performance web platform that bridges rigorous algorithmic practice with RPG-inspired gamification. Inspired by the split-pane problem-solving environment of LeetCode and the learning progression of Codédex, CodeCampus delivers an interactive code arena featuring an embedded Socratic AI Mentor powered by Google Gemini.

---

## Key Features

- **Split-Pane Code Arena (Workspace):**
  - Multi-language support: Python 3, C++17, and JavaScript.
  - Custom syntax highlighting and line numbering in an accessible, low-latency editor.
  - Real-time testcase execution and verdict simulation for 7 distinct evaluation states: `Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Runtime Error`, `Compile Error`, `Pending`, and `Judging`.
  - Resizable columns with keyboard navigation support (`role="separator"`, ARIA value attributes).
  - Unsaved changes protection via browser navigation guards.

- **Socratic AI Mentor (NIBI):**
  - Integrated directly into the coding workspace.
  - NIBI uses Gemini or Ollama Cloud via `/api/chat`, with Gemini preferred when configured. The configured model can share short code examples. The API returns a temporary-unavailable error if no model can answer.
  - Configured with pedagogical system prompts to guide algorithmic thinking, explain edge cases, and analyze Big-O complexity without spoiling solutions.
  - Offline fallback hints when running without external API keys.

- **RPG Gamification & Progression:**
  - 6 Algorithmic Realms: Beginner Valley, Memory Coast, Monotonic Towers, Binary Peaks, Connected Woodlands, and Memoization Citadel.
  - Real-time XP rewards, level tracking, streak tracking, and Adventurer Dossier profile statistics.
  - Global podium leaderboard and Guild Tavern community forum.

- **Accessible & Academic Design System:**
  - Classic Navy & Ivory academic aesthetic inspired by monograph typography.
  - Dual theme support (Light Mode Ivory `#F4EFE6` / Dark Mode Navy `#141A26` / System preference sync).
  - Full WCAG 2.1 AA compliance: all interactive elements and text pass contrast ratios $\ge 4.5:1$.
  - Zero external CDN dependencies: self-hosted WOFF2 subsets for Inter, JetBrains Mono, Lora, and Pixelify Sans.
  - Motion reduction support (`prefers-reduced-motion: reduce`).

- **Internationalization (i18n):**
  - Full dual-language support (English and Vietnamese) with instant tab synchronization and dynamic HTML lang updates.
  - Standardized English algorithmic verdicts preserved across all locales.

- **Zero-Bloat Fullstack Architecture:**
  - Native Node.js HTTP server (`node:http`) with zero heavyweight web framework dependencies.
  - Embedded SQLite storage using Node 22+ built-in `node:sqlite` (`DatabaseSync`), requiring no native C++ compilation toolchains.
  - Static SPA hosting with automated HTML5 History API routing fallback.

---

## Tech Stack

| Domain | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.7, Tailwind CSS v4, Vite 8 |
| **Backend** | Node.js 22+, `node:http`, `node:sqlite` (SQLite3) |
| **AI Integration** | Google Gemini REST API (configurable model) |
| **Testing** | Vitest 5, React Testing Library, jsdom, Playwright |
| **Linting & Formatting** | oxlint, oxfmt |
| **CI / DevOps** | GitHub Actions, Docker (Node 24 Alpine), Lighthouse CI |

---

## Project Structure

```text
CodeCampus/
├── .github/
│   ├── workflows/ci.yml           # Automated CI: Install, Lint, Typecheck, Test, Build, LHCI
│   └── lighthouserc.json          # Lighthouse accessibility threshold configurations
├── database/
│   └── migrations/                # Applied once each, in order, tracked in `schema_migrations`
│       ├── 001_add_oj_schema.sql  # Core OJ schema & initial seed data (QingdaoU standard)
│       ├── 002_auth_and_indexes.sql            # Sessions, auth columns, indexes
│       ├── 003_problem_test_cases.sql          # Structured sample + hidden test cases
│       ├── 004_complete_problems_and_test_cases.sql  # Full 65-problem bank with test cases
│       ├── 005_community_progress_and_indexes.sql    # Community posts/votes/comments, progress
│       ├── 006_remove_seed_user.sql            # Drops the placeholder seed account
│       └── 007_resync_post_upvotes.sql         # Recomputes post vote counts from the votes table
├── docker/
│   └── entrypoint.sh              # Fixes DB volume ownership, then drops to the `node` user
├── public/
│   ├── fonts/                     # Local WOFF2 font files (Inter, JetBrains Mono, Lora, Pixelify)
│   ├── favicon.svg                # Application favicon
│   ├── logo.png                   # Brand icon
│   ├── robots.txt                 # Search engine directives
│   └── sitemap.xml                # SEO sitemap
├── scripts/
│   └── prerender.mjs              # Post-build semantic HTML static prerendering script
├── server/
│   ├── config/
│   │   └── env.js                 # Zero-dependency environment variable parser
│   ├── db/
│   │   └── sqlite.js              # Native SQLite connection & auto-migration runner
│   ├── judge/
│   │   ├── evaluator.js           # Judge backends (Judge0 / local) + host-side grading
│   │   ├── jsRunner.cjs           # JS solve() runner (shared by the worker and Judge0)
│   │   └── jsWorker.js            # Memory-capped worker thread for local JS judging
│   ├── routes/
│   │   ├── auth.routes.js         # Accounts & sessions (/api/auth)
│   │   ├── chat.routes.js         # AI Mentor API routes (/api/chat)
│   │   ├── community.routes.js    # Community, leaderboard & progress (/api/community, ...)
│   │   └── problems.routes.js     # Problems, judge & submissions (/api/problems, /api/judge)
│   ├── utils/                     # HTTP helpers, rate limiter, security headers, logger
│   └── index.js                   # Unified Fullstack HTTP server & Static SPA host
├── src/
│   ├── components/
│   │   ├── common/                # Atomic UI primitives (Button, Badge, Editor, Modal, Skeleton)
│   │   ├── judge/                 # Workspace-specific components (ChatAssistant)
│   │   └── layout/                # Layout structures (Header, Footer, HeroScene)
│   ├── data/                      # Static content: problem bank, learning tracks, community seed data
│   ├── hooks/                     # Custom React hooks (useTheme, useProgression, useFetch, etc.)
│   ├── i18n/                      # Internationalization dictionaries (EN/VI) & context
│   ├── pages/                     # 13 Application views (Home, Problems, Workspace, Learn, etc.)
│   ├── test/                      # Vitest unit test suites & test setup
│   ├── types/                     # TypeScript domain models and interface declarations
│   ├── utils/                     # Client runtime utilities (router, storage, formatters, hotkeys)
│   ├── App.tsx                    # Central client router with code-splitting
│   ├── index.css                  # Global design tokens and Tailwind CSS v4 layer styles
│   └── main.tsx                   # React DOM root entrypoint
├── .env.example                   # Environment configuration template
├── .gitattributes                 # Line-ending normalization rules
├── .gitignore                     # Production Git exclusion specification
├── .oxlintrc.json                 # Fast Rust-based linter configuration
├── Dockerfile                     # Multi-stage production container definition
├── index.html                     # SPA HTML shell with Open Graph and preloads
├── package.json                   # Dependency declarations and npm scripts
├── playwright.config.ts           # End-to-End testing configuration
├── pnpm-lock.yaml                 # Reproducible dependency lockfile
├── server.js                      # Root PaaS hosting entrypoint bridge
├── tsconfig.json                  # Strict TypeScript compiler options
├── vite.config.ts                 # Vite bundler configuration & API middleware plugin
└── vitest.config.ts               # Unit test runner configuration
```

---

## Prerequisites

- **Node.js:** `v22.0.0` or later (required for native `node:sqlite` and modern ECMAScript features).
- **Package Manager:** `pnpm` (recommended) or `npm`.

---

## Environment Configuration

Copy `.env.example` to create your local `.env` file:

```bash
cp .env.example .env
```

Available environment variables:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3001` | Port for the unified backend server and API endpoints |
| `DB_PATH` | `./database/oj.sqlite` | Filepath for the SQLite database instance (local / Docker with a volume) |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | *(empty)* | Use [Turso](https://turso.tech) (libSQL over HTTP) instead of the local file. **Required on serverless hosts such as Vercel**, which have no persistent disk |
| `OLLAMA_API_KEY` | *(Optional)* | Backend-only key for [Ollama Cloud](https://docs.ollama.com/api/authentication). Never configure it on the frontend. |
| `OLLAMA_MODEL` | `gemma4:31b` | Model name for the Ollama Cloud chat API. |
| `GEMINI_API_KEY` | *(Optional)* | Backend-only key for Gemini, the preferred provider when configured. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model id used by the AI Mentor |
| `ALLOWED_ORIGINS` | prod: `https://codecampus.edu.vn` | Comma-separated CORS allowlist (`*` is ignored) |
| `HSTS_MAX_AGE` | `300` | HSTS `max-age` in seconds |
| `JUDGE0_API_URL` / `JUDGE0_API_KEY` | *(empty)* | Judge0 endpoint for isolated grading. **Required in production.** A `*.rapidapi.com` URL (Judge0 CE on RapidAPI) gets `X-RapidAPI-*` headers; anything else gets `X-Auth-Token` |
| `ALLOW_UNSAFE_LOCAL_JUDGE` | `false` | Allow in-process JS/Python judging when `NODE_ENV=production`. These sandboxes are **not** a security boundary. **Ignored on Vercel**, where local judging is always off |
| `TRUST_PROXY` | `false` | Read the client IP from `X-Forwarded-For` (rightmost hop). Enable only behind your own reverse proxy |
| `MIGRATIONS_DIR` | `./database/migrations` | Where SQL migrations are read from (the Docker image uses `/app/migrations`) |

### Judge modes

| Mode | When | Languages |
| :--- | :--- | :--- |
| `judge0` | `JUDGE0_API_URL` is set | Python 3, JavaScript (all sample + hidden cases, graded on the server) |
| `sandbox-vm` / `python-sandbox` | Development, or production with `ALLOW_UNSAFE_LOCAL_JUDGE=true` | JavaScript (memory-capped worker thread), Python 3 (`python -I` subprocess) |
| `disabled` | Production without Judge0 | Judge endpoints answer `503` |

C++17 and Java do not have a `solve()` harness yet: submissions in those languages are rejected with `422` (local mode still reports real C++ compile errors).

---

## Running Locally

### 1. Installation

Install all project dependencies:

```bash
# Using pnpm (recommended)
pnpm install

# Using npm
npm install
```

### 2. Development Mode

Start the Vite development server with Hot Module Replacement (HMR):

```bash
npm run dev
```

The app (frontend + API) will be accessible at `http://localhost:5173`.

### 3. Unified Production Server

To run the complete fullstack application (serving the compiled frontend and SQLite API backend on a single port):

```bash
# Step 1: Build the production bundle and generate prerendered HTML
npm run build

# Step 2: Launch the production server
npm start
```

Access the application at `http://localhost:3001`.

### 4. Database Initialization

The database migrates automatically upon server startup. To execute migrations manually:

```bash
npm run db:migrate
```

---

## Verification & Testing

The repository includes comprehensive quality gates:

```bash
# 1. TypeScript Strict Type Checking
npm run typecheck

# 2. Code Correctness & Accessibility Linting
npm run lint

# 3. Unit Test Suite (Vitest)
npm test

# 4. Production Build & Static Prerendering
npm run build
```

---

## Deployment on Vercel

The whole app (static frontend + `/api/*` Node server) runs on Vercel. A Vercel function has no persistent disk and holds the deployment's secrets, so two things live outside it:

| Concern | Service | Vercel environment variables |
| :--- | :--- | :--- |
| Database | [Turso](https://turso.tech) — add it from the Vercel Marketplace (free tier, no card); it fills the variables in | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` |
| Judging untrusted code | [Judge0 CE on RapidAPI](https://rapidapi.com/judge0-official/api/judge0-ce) (free tier) | `JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com`, `JUDGE0_API_KEY` |

Also set `NODE_ENV=production`, `TRUST_PROXY=true`, `ALLOWED_ORIGINS=https://<your-domain>` and the AI keys (`GEMINI_API_KEY` / `OLLAMA_API_KEY`), then redeploy. Remove `ALLOW_UNSAFE_LOCAL_JUDGE` and `DB_PATH` if they were set. Migrations run automatically on the first request. Check `GET /api/healthz`: it should report `"db": "ok"` and `"judgeMode": "judge0"`.

To run the test suite through the same libSQL driver Turso uses: `DB_DRIVER=libsql pnpm test`.

## Deployment with Docker

Build and run the application in a standalone Docker container:

```bash
# Build the Docker image
docker build -t codecampus:latest .

# Run the container mapping port 3001
docker run -d -p 3001:3001 --name codecampus-app codecampus:latest
```

The image is a two-stage Alpine build: dependencies and the frontend are built in the first stage; the runtime stage only contains `server/`, `dist/` and the migrations, and runs as the unprivileged `node` user.

- **Persistent data:** mount a volume on `/app/database` (e.g. `-v codecampus-data:/app/database`). Migrations live in `/app/migrations`, outside the volume, so new migrations from a newer image are always applied.
- **Judging:** set `JUDGE0_API_URL` (and `JUDGE0_API_KEY` if needed). Without it, judge endpoints answer `503`. To use the unsafe local judge anyway, build with `--build-arg INSTALL_PYTHON=true` and run with `-e ALLOW_UNSAFE_LOCAL_JUDGE=true`.
- **Behind a reverse proxy:** add `-e TRUST_PROXY=true` so rate limits use the real client IP.

---

## Future Improvements

1. **C++17 / Java harnesses:** Generate per-problem `solve()` wrappers (typed signatures) so compiled languages can be graded through Judge0.
2. **Real-time Live Contest Socket:** Implement WebSocket broadcasting for live scoreboard updates and real-time contest announcements.
3. **OAuth Authentication:** Provide sign-in integrations with GitHub and Google alongside the existing local session system.
4. **Additional Compilers & Languages:** Expand the judge workspace to support Rust, Go, Java, and C#.
5. **Submission Telemetry & Flamegraphs:** Introduce execution flamegraphs and memory profiling diagrams to help learners diagnose suboptimal algorithmic solutions.
