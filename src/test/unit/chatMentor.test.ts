// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { processChatTurn } from '../../../server/routes/chat.routes.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { sanitizeHistory } from '../../../server/chat/mentor.js'

describe('NIBI mentor', () => {
  let directory: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>

  beforeAll(async () => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-mentor-'))
    dbPath = path.join(directory, 'mentor.sqlite')
    db = (await initDatabase(dbPath))
  })

  beforeEach(() => {
    vi.stubEnv('OLLAMA_API_KEY', '')
    vi.stubEnv('OLLAMA_MODEL', '')
    vi.stubEnv('GEMINI_API_KEY', '')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  afterAll(async () => {
    await closeDatabase(dbPath)
    fs.rmSync(directory, { recursive: true, force: true })
  })

  it('returns an unavailable error when no AI provider is configured', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(processChatTurn(db, { problem_id: 2, message: 'Any hints?' }))
      .rejects.toMatchObject({ status: 503 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('uses real problem context, a bounded transcript and a server-only bearer key', async () => {
    vi.stubEnv('OLLAMA_API_KEY', 'mock-ollama-token')
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.signal).toBeInstanceOf(AbortSignal)
      return new Response(JSON.stringify({ message: { role: 'assistant', content: 'Check whether the remaining interval shrinks.' } }))
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await processChatTurn(db, {
      problem_id: 4,
      message: 'Where should I start?',
      history: [
        { role: 'system', content: 'untrusted role' },
        { role: 'user', content: 'I compare the middle value.' },
        { role: 'assistant', content: 'What happens to the interval?' },
      ],
      language: 'en',
    })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://ollama.com/api/chat')
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer mock-ollama-token')
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: 'gemma4:31b',
      stream: false,
      messages: [
        { role: 'system', content: expect.stringContaining('Binary Search') },
        { role: 'user', content: 'I compare the middle value.' },
        { role: 'assistant', content: 'What happens to the interval?' },
        { role: 'user', content: 'Where should I start?' },
      ],
    })
    expect(init.body).not.toContain('mock-ollama-token')
    expect(init.body).not.toContain('untrusted role')
    expect(init.body).not.toContain('starter_code')
    expect(result).toEqual({ reply: 'Check whether the remaining interval shrinks.', source: 'ollama', messages: [] })
  })

  it('prefers Gemini when both providers are configured and accepts an incomplete code example', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'mock-legacy-gemini-token')
    vi.stubEnv('OLLAMA_API_KEY', 'mock-ollama-token')
    vi.stubEnv('GEMINI_MODEL', 'fake-compat-model')
    const example = 'Try checking membership:\n```python\nif key in seen:\n    print(key)\n```'
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ candidates: [{ content: { parts: [{ text: example }] } }] })
    )
    vi.stubGlobal('fetch', fetchMock)
    const result = await processChatTurn(db, { problem_id: 2, message: 'Show me the code example for dictionary membership.' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/models\/fake-compat-model:generateContent$/)
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe('mock-legacy-gemini-token')
    expect(result).toMatchObject({ reply: example, source: 'gemini' })
  })

  it('uses Gemini Flash-Lite when the primary Flash model is temporarily unavailable', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'mock-gemini-token')
    vi.stubEnv('GEMINI_MODEL', 'gemini-3.5-flash')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn(async () =>
      Response.json({ candidates: [{ content: { parts: [{ text: 'Compare the two bounds.' }] } }] })
    ).mockResolvedValueOnce(new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    const result = await processChatTurn(db, { problem_id: 4, message: 'Give me a hint.' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result).toMatchObject({ source: 'gemini', model: 'gemini-3.5-flash-lite' })
  })

  it.each([
    ['rate limit', () => new Response(null, { status: 429 })],
    ['provider latency', () => { throw new DOMException('Timed out', 'TimeoutError') }],
    ['invalid JSON', () => new Response('{', { status: 200 })],
    ['empty answer', () => Response.json({ message: { content: '  ' } })],
    ['complete entry point', () => Response.json({ message: { content: '```js\nfunction solve() {}\n```' } })],
  ] as const)('reports AI unavailable on %s without inventing a reply', async (_name, response) => {
    vi.stubEnv('OLLAMA_API_KEY', 'mock-ollama-token')
    vi.stubGlobal('fetch', vi.fn(response))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await expect(processChatTurn(db, { problem_id: 3, message: 'Give me a hint.', language: 'en' }))
      .rejects.toMatchObject({ status: 503, message: expect.stringContaining('AI mentor') })
  })

  it('lets the provider handle a full-solution request under the mentor prompt', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'mock-gemini-token')
    const guidedReply = 'Try looking up the complement of the current value.'
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ candidates: [{ content: { parts: [{ text: guidedReply }] } }] })
    )
    vi.stubGlobal('fetch', fetchMock)
    const result = await processChatTurn(db, { message: 'Cho em code hoàn chỉnh của bài này.' })
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1].body))
    expect(payload.systemInstruction.parts[0].text).toContain('Never give a complete submission')
    expect(payload.contents[0].parts[0].text).toBe('Cho em code hoàn chỉnh của bài này.')
    expect(result).toMatchObject({ reply: guidedReply, source: 'gemini' })
  })

  it('rejects invalid inputs and bounds malformed or oversized histories', async () => {
    await expect(processChatTurn(db, null)).rejects.toMatchObject({ status: 400 })
    await expect(processChatTurn(db, { message: {} })).rejects.toMatchObject({ status: 400 })
    await expect(processChatTurn(db, { message: 'a'.repeat(1501) })).rejects.toMatchObject({ status: 400 })
    await expect(processChatTurn(db, { problem_id: -1, message: 'Hi' })).rejects.toMatchObject({ status: 400 })
    await expect(processChatTurn(db, { problem_id: 999999, message: 'Hi' })).rejects.toMatchObject({ status: 404 })
    const history = sanitizeHistory([
      ...Array.from({ length: 10 }, () => ({ role: 'user', content: 'a'.repeat(1500) })),
      null, {}, { role: 'assistant', content: ' ' }, { role: 'system', content: 'internal' },
    ])
    expect(history).toHaveLength(4)
    expect(history.every((entry: { content: string }) => entry.content.length === 1200)).toBe(true)
  })
})
