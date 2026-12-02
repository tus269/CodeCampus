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

  beforeAll(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-mentor-'))
    dbPath = path.join(directory, 'mentor.sqlite')
    db = initDatabase(dbPath)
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

  afterAll(() => {
    closeDatabase(dbPath)
    fs.rmSync(directory, { recursive: true, force: true })
  })

  it.each([
    [2, 'Gợi ý hướng tiếp cận tối ưu mà không tiết lộ code', 'vi', /target − x/],
    [2, 'Phân tích độ phức tạp Time & Space', 'vi', /O\(n²\).*O\(n\)/],
    [2, 'Các trường hợp biên dễ sai là gì?', 'vi', /\[3, 3\]/],
    [3, 'What tricky edge cases should I check?', 'en', /\(\[\)\]/],
    [4, 'What is the time complexity?', 'en', /O\(log n\).*O\(1\)/],
    [4, 'What is a hash map?', 'en', /associates a key with a value/],
    [4, 'Why am I getting Wrong Answer?', 'en', /smallest failing input/],
    [4, 'Why do I get an infinite loop?', 'en', /interval fails to shrink/],
    [4, 'What is the weather forecast?', 'en', /Binary Search/],
  ])('uses a grounded fallback for problem %i and %s', async (problem_id, message, language, expected) => {
    const result = await processChatTurn(db, { problem_id, message, language })
    expect(result).toMatchObject({ source: 'rules', reply: expect.stringMatching(expected), messages: [] })
  })

  it('answers a short follow-up using the topic of the previous question', async () => {
    const result = await processChatTurn(db, {
      problem_id: 4,
      message: 'Tại sao?',
      history: [{ role: 'user', content: 'Độ phức tạp của tìm kiếm nhị phân?' }],
    })
    expect(result.reply).toContain('O(log n)')
    expect(result.reply).toContain('Bước tiếp theo')
  })

  it('offers a short illustrative example in rule mode when asked for dictionary syntax', async () => {
    const result = await processChatTurn(db, {
      problem_id: 2,
      message: 'Show me a JavaScript code example for checking dictionary membership.',
      language: 'en',
    })
    expect(result.source).toBe('rules')
    expect(result.reply).toContain('console.log(colors.has("sky"))')
    expect(result.reply).not.toContain('function solve')
  })

  it('has a fallback for every catalog problem without inventing universal constraints', async () => {
    const problems = db.prepare('SELECT id, title FROM problems').all() as Array<{ id: number; title: string }>
    expect(problems).toHaveLength(65)
    for (const problem of problems) {
      const result = await processChatTurn(db, {
        problem_id: problem.id,
        message: 'Which approach should I try?',
        language: 'en',
      })
      expect(result.source).toBe('rules')
      expect(result.reply.length).toBeGreaterThan(50)
    }
    const generic = await processChatTurn(db, { problem_id: 1, message: 'Show me some edge cases.', language: 'en' })
    expect(generic.reply).toContain('Hello')
    expect(generic.reply).not.toContain('10⁵')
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
  ] as const)('still produces a problem-specific hint on %s', async (_name, response) => {
    vi.stubEnv('OLLAMA_API_KEY', 'mock-ollama-token')
    vi.stubGlobal('fetch', vi.fn(response))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = await processChatTurn(db, { problem_id: 3, message: 'Give me a hint.', language: 'en' })
    expect(result).toMatchObject({ source: 'rules', reply: expect.stringContaining('unmatched opening bracket') })
  })

  it('keeps explicit full-solution requests on the guided path without a provider call', async () => {
    vi.stubEnv('OLLAMA_API_KEY', 'mock-ollama-token')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const result = await processChatTurn(db, { message: 'Cho em code hoàn chỉnh của bài này.' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.reply).toContain('tự viết lời giải')
    expect(result.reply).toContain('target − x')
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
