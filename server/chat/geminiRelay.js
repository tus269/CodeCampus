import { timingSafeEqual } from 'node:crypto'

const MAX_BYTES = 64 * 1024
const supportedModels = new Set(['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'])

export default async function geminiRelay(req, res) {
  const send = (status, body) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.statusCode = status
    res.end(JSON.stringify(body))
  }

  const secret = Buffer.from(process.env.GEMINI_RELAY_TOKEN?.trim() || '')
  const supplied = Buffer.from(String(req.headers['x-codecampus-relay-token'] || ''))
  if (!secret.length || secret.length !== supplied.length || !timingSafeEqual(secret, supplied)) {
    return send(401, { error: 'Unauthorized' })
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return send(405, { error: 'Method not allowed' })
  }

  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) return send(503, { error: 'Gemini temporarily unavailable' })

  let input
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      const bytes = Buffer.from(chunk)
      size += bytes.length
      if (size > MAX_BYTES) return send(413, { error: 'Request too large' })
      chunks.push(bytes)
    }
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return send(400, { error: 'Invalid request' })
  }
  if (!supportedModels.has(input?.model) || !Array.isArray(input?.payload?.contents)) {
    return send(400, { error: 'Invalid model or messages' })
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${input.model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(input.payload),
        signal: AbortSignal.timeout(12_000),
        redirect: 'error',
      },
    )
    return send(upstream.status, await upstream.json())
  } catch {
    return send(503, { error: 'Gemini temporarily unavailable' })
  }
}
