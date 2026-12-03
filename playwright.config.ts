import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'

const testUrl = process.env.PLAYWRIGHT_TEST_BASE_URL
const localUrl = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: testUrl || localUrl,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: testUrl
    ? undefined
    : {
        command: 'npm start',
        url: `${localUrl}/healthz`,
        reuseExistingServer: false,
        timeout: 30000,
        env: {
          PORT: '4173',
          NODE_ENV: 'development',
          DB_PATH: path.join(tmpdir(), `codecampus-e2e-${randomUUID()}.sqlite`),
          MIGRATIONS_DIR: './database/migrations',
          JUDGE0_API_URL: '',
          OLLAMA_API_KEY: '',
          GEMINI_API_KEY: '',
        },
      },
})
