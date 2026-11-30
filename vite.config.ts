import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
// @ts-ignore - Unified backend API middleware (SQLite + Gemini Chat + Problems)
import { createApiMiddleware } from './server/index.js'

// Vite config — https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), backendApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    watch: {
      // The SQLite database changes on every request; never trigger a reload for it
      ignored: ['**/database/**', '**/data/**', '**/*.sqlite*'],
    },
  },
})

/** Serves the backend API (/api/*, SQLite, judge, chat) from the Vite dev server. */
function backendApiPlugin(): Plugin {
  return {
    name: 'codecampus-backend-api',
    configureServer(server) {
      try {
        const apiMiddleware = createApiMiddleware()
        server.middlewares.use((req, res, next) => apiMiddleware(req, res, next))
      } catch (err) {
        console.warn('[backend-api] SQLite middleware init warning:', err)
      }
    },
  }
}
