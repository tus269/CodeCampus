import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import zlib from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { createRequestHandler } from '../../../server/index.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { MIME_TYPES, createRateLimiter, getCacheControl, readJsonBody, resolveSafeStaticPath } from '../../../server/utils/http.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { buildContentSecurityPolicy, computeInlineScriptHashes, parseAllowedOrigins } from '../../../server/utils/security.js'

describe('HTTP server: static files, caching, limits & security headers', () => {
  it('supports modern static MIME types (.woff2, .webp, .gif, .xml, .txt)', () => {
    expect(MIME_TYPES['.woff2']).toBe('font/woff2')
    expect(MIME_TYPES['.webp']).toBe('image/webp')
    expect(MIME_TYPES['.gif']).toBe('image/gif')
    expect(MIME_TYPES['.xml']).toBe('application/xml; charset=utf-8')
    expect(MIME_TYPES['.txt']).toBe('text/plain; charset=utf-8')
  })

  it('blocks path traversal and malformed URI sequences', () => {
    const dist = path.resolve('/tmp/fake-dist')
    expect(resolveSafeStaticPath(dist, '/../package.json').errorStatus).toBe(403)
    expect(resolveSafeStaticPath(dist, '/%2e%2e/package.json').errorStatus).toBe(403)
    expect(resolveSafeStaticPath(dist, '/assets/../../.env').errorStatus).toBe(403)
    expect(resolveSafeStaticPath(dist, '/%E0%A4%A').errorStatus).toBe(400)
    expect(resolveSafeStaticPath(dist, '/index.html\0.png').errorStatus).toBe(400)

    const ok = resolveSafeStaticPath(dist, '/fonts/inter-400.woff2')
    expect(ok.errorStatus).toBeUndefined()
    expect(ok.filePath).toBe(path.resolve(dist, 'fonts/inter-400.woff2'))
  })

  it('sets immutable Cache-Control for hashed assets/fonts and no-cache for HTML', () => {
    expect(getCacheControl('/assets/index-abc.js', '.js')).toBe(
      'public, max-age=31536000, immutable'
    )
    expect(getCacheControl('/fonts/inter.woff2', '.woff2')).toBe(
      'public, max-age=31536000, immutable'
    )
    expect(getCacheControl('/index.html', '.html')).toBe('no-cache')
    expect(getCacheControl('/logo.png', '.png')).toBe('public, max-age=86400')
  })

  it('enforces byte limit (413) and JSON validation (400) in readJsonBody', async () => {
    const validStream = Readable.from([Buffer.from('{"message":"hello"}')])
    const parsed = await readJsonBody(validStream, 1024)
    expect(parsed).toEqual({ message: 'hello' })

    const largeStream = Readable.from([Buffer.alloc(2048, 'a')])
    await expect(readJsonBody(largeStream, 512)).rejects.toMatchObject({ status: 413 })

    const invalidStream = Readable.from([Buffer.from('{not valid json')])
    await expect(readJsonBody(invalidStream, 1024)).rejects.toMatchObject({ status: 400 })
  })

  it('enforces per-IP rate limiting and resets after window expires', () => {
    const check = createRateLimiter({ windowMs: 1000, maxRequests: 2 })
    expect(check('1.2.3.4', 1000)).toMatchObject({ allowed: true, remaining: 1 })
    expect(check('1.2.3.4', 1100)).toMatchObject({ allowed: true, remaining: 0 })
    expect(check('1.2.3.4', 1200)).toMatchObject({ allowed: false, remaining: 0 })
    // Different IP is independent
    expect(check('5.6.7.8', 1200)).toMatchObject({ allowed: true, remaining: 1 })
    // Window resets after 1000ms
    expect(check('1.2.3.4', 2100)).toMatchObject({ allowed: true, remaining: 1 })
  })

  describe('Live HTTP static serving (MIME, Cache-Control, Gzip, Traversal)', () => {
    let tmpDir: string
    let server: http.Server
    let port: number

    beforeAll(async () => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-dist-'))
      fs.mkdirSync(path.join(tmpDir, 'fonts'), { recursive: true })
      fs.writeFileSync(
        path.join(tmpDir, 'index.html'),
        '<!doctype html><html><head><script>window.__theme="light";</script></head><body>Hello CodeCampus</body></html>'
      )
      fs.writeFileSync(path.join(tmpDir, 'fonts', 'test.woff2'), Buffer.from([0x77, 0x4f, 0x46, 0x32]))

      const handler = createRequestHandler({
        apiMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
        distDir: tmpDir,
        allowedOrigins: ['https://codecampus.edu.vn'],
        hstsMaxAge: 300,
        isProduction: false,
      })
      server = http.createServer(handler)
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address()
          port = typeof addr === 'object' && addr ? addr.port : 0
          resolve()
        })
      })
    })

    afterAll(async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()))
      fs.rmSync(tmpDir, { recursive: true, force: true })
    })

    function httpRequest(method: string, reqPath: string, headers: Record<string, string> = {}) {
      return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>(
        (resolve, reject) => {
          const req = http.request(
            { hostname: '127.0.0.1', port, path: reqPath, method, headers },
            (res) => {
              const chunks: Buffer[] = []
              res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
              res.on('end', () =>
                resolve({
                  status: res.statusCode || 0,
                  headers: res.headers,
                  body: Buffer.concat(chunks),
                })
              )
            }
          )
          req.on('error', reject)
          req.end()
        }
      )
    }

    const httpGet = (reqPath: string, headers: Record<string, string> = {}) =>
      httpRequest('GET', reqPath, headers)

    it('serves .woff2 with font/woff2 and immutable cache without re-compressing', async () => {
      const res = await httpGet('/fonts/test.woff2', { 'Accept-Encoding': 'gzip, br' })
      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('font/woff2')
      expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable')
      expect(res.headers['content-encoding']).toBeUndefined()
    })

    it('serves index.html with gzip compression, Vary (Origin + Accept-Encoding), and no-cache', async () => {
      const res = await httpGet('/', { 'Accept-Encoding': 'gzip' })
      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('text/html; charset=utf-8')
      expect(res.headers['cache-control']).toBe('no-cache')
      expect(res.headers['content-encoding']).toBe('gzip')
      expect(res.headers['vary']).toContain('Origin')
      expect(res.headers['vary']).toContain('Accept-Encoding')
      expect(zlib.gunzipSync(res.body).toString('utf8')).toContain('Hello CodeCampus')
    })

    it('rejects /%2e%2e/package.json with 403 Forbidden', async () => {
      const res = await httpGet('/%2e%2e/package.json')
      expect(res.status).toBe(403)
    })

    it('enforces strict CORS allowlist (never wildcard *)', async () => {
      expect(parseAllowedOrigins('*, https://app.example.com', 'production')).toEqual([
        'https://app.example.com',
      ])

      const allowed = await httpRequest('OPTIONS', '/api/chat', {
        Origin: 'https://codecampus.edu.vn',
      })
      expect(allowed.status).toBe(204)
      expect(allowed.headers['access-control-allow-origin']).toBe('https://codecampus.edu.vn')

      const blocked = await httpRequest('OPTIONS', '/api/chat', {
        Origin: 'https://evil.example',
      })
      expect(blocked.status).toBe(403)
      expect(blocked.headers['access-control-allow-origin']).toBeUndefined()
    })

    it('sets HTTP security headers, hash-based CSP, and HSTS on HTTPS', async () => {
      const hashes = computeInlineScriptHashes(path.join(tmpDir, 'index.html'))
      expect(hashes).toHaveLength(1)
      expect(hashes[0]).toMatch(/^'sha256-[A-Za-z0-9+/=]+'$/)
      expect(buildContentSecurityPolicy({ scriptHashes: hashes })).not.toContain(
        "script-src 'self' 'unsafe-inline'"
      )

      const res = await httpGet('/', { 'X-Forwarded-Proto': 'https' })
      expect(res.status).toBe(200)
      expect(res.headers['content-security-policy']).toContain(hashes[0])
      expect(res.headers['content-security-policy']).toContain("object-src 'none'")
      expect(res.headers['content-security-policy']).toContain("base-uri 'none'")
      expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'")
      expect(res.headers['x-content-type-options']).toBe('nosniff')
      expect(res.headers['x-frame-options']).toBe('DENY')
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
      expect(res.headers['permissions-policy']).toContain('camera=()')
      expect(res.headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups')
      expect(res.headers['cross-origin-resource-policy']).toBe('same-origin')
      expect(res.headers['strict-transport-security']).toBe('max-age=300; includeSubDomains')

      const plainHttp = await httpGet('/')
      expect(plainHttp.headers['strict-transport-security']).toBeUndefined()
    })
  })
})
