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
  - Powered by Google Gemini 1.5 Flash via REST endpoints (`/api/chat`).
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
| **AI Integration** | Google Gemini 1.5 Flash REST API |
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
│   └── migrations/
│       └── 001_add_oj_schema.sql  # Schema definition & initial seed data (QingdaoU standard)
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
│   ├── routes/
│   │   ├── chat.routes.js         # AI Mentor API routes (/api/chat)
│   │   └── problems.routes.js     # Problems & Submissions API routes (/api/problems)
│   └── index.js                   # Unified Fullstack HTTP server & Static SPA host
├── src/
│   ├── components/
│   │   ├── common/                # Atomic UI primitives (Button, Badge, Editor, Modal, Skeleton)
│   │   ├── judge/                 # Workspace-specific components (ChatAssistant)
│   │   └── layout/                # Layout structures (Header, Footer, HeroScene)
│   ├── data/                      # Mock database, problems bank, and configuration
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
| `DB_PATH` | `./database/oj.sqlite` | Filepath for the SQLite database instance |
| `GEMINI_API_KEY` | *(Optional)* | Google Gemini API key for live AI Mentor suggestions. If omitted, the platform uses intelligent contextual fallback hints. |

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

The frontend application will be accessible at `http://localhost:5173` (or the configured `$PORT`).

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

## Deployment with Docker

Build and run the application in a standalone Docker container:

```bash
# Build the Docker image
docker build -t codecampus:latest .

# Run the container mapping port 3001
docker run -d -p 3001:3001 --name codecampus-app codecampus:latest
```

The Docker container utilizes a multi-stage Alpine build, creating a lightweight, hardened production container that runs the unified server.

---

## Future Improvements

1. **Sandboxed Code Execution Engine:** Integrate an isolated container execution runner (e.g., Isolate, WebAssembly, or microVMs) to safely execute and benchmark user code with memory and CPU constraints.
2. **Real-time Live Contest Socket:** Implement WebSocket broadcasting for live scoreboard updates and real-time contest announcements.
3. **OAuth Authentication:** Provide sign-in integrations with GitHub and Google alongside the existing local session system.
4. **Additional Compilers & Languages:** Expand the judge workspace to support Rust, Go, Java, and C#.
5. **Submission Telemetry & Flamegraphs:** Introduce execution flamegraphs and memory profiling diagrams to help learners diagnose suboptimal algorithmic solutions.
