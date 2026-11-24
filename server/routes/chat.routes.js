// File: server/routes/chat.routes.js
// Endpoint: GET /api/chat?problem_id=... & POST /api/chat
import { getEnvConfig } from '../config/env.js'
import { createRateLimiter, getClientIp, readJsonBody, sendJson } from '../utils/http.js'
import { getSessionUser } from './auth.routes.js'

const MAX_CHAT_BODY_BYTES = 16 * 1024 // 16 KB max per chat request

export const SYSTEM_PROMPT =
  'Bạn là trợ lý lập trình trong bài tập online judge. Không đưa code giải hoàn chỉnh; chỉ gợi ý hướng đi, giải thích khái niệm, chỉ ra lỗi sai. Trả lời ngắn gọn, thân thiện.'

export function getChatHistory(db, problemId, userId = null) {
  if (!userId) return []
  const pid = Number(problemId) || 2
  return db
    .prepare(
      'SELECT id, problem_id, role, content, create_time FROM chat_messages WHERE problem_id = ? AND user_id = ? ORDER BY id ASC LIMIT 50'
    )
    .all(pid, Number(userId))
}

export async function processChatTurn(
  db,
  { problem_id = 2, message = '', history = [] },
  { userId = null } = {}
) {
  const pid = Number(problem_id) || 2
  const trimmedMsg = String(message || '').trim()
  if (!trimmedMsg) {
    const err = new Error('Nội dung tin nhắn không được để trống.')
    err.status = 400
    throw err
  }

  const existingProblem = db
    .prepare('SELECT id, title, description, difficulty FROM problems WHERE id = ?')
    .get(pid)

  if (userId && !existingProblem) {
    db.prepare(
      `INSERT OR IGNORE INTO problems (id, _id, slug, title, description, input_description, output_description, samples, difficulty)
       VALUES (?, ?, ?, ?, ?, '-', '-', '[]', 'Easy')`
    ).run(pid, `OJ-00${pid}`, `problem-${pid}`, `Problem #${pid}`, `Bài tập #${pid}`)
  }

  if (userId) {
    db.prepare(
      'INSERT INTO chat_messages (problem_id, user_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(pid, Number(userId), 'user', trimmedMsg)
  }

  const problemContext = existingProblem
    ? `Bài tập: "${existingProblem.title}" (${existingProblem.difficulty}). Mô tả: ${existingProblem.description}`
    : `Bài tập ID #${pid}`

  const { geminiApiKey } = getEnvConfig()
  let reply = ''

  if (!geminiApiKey || geminiApiKey === 'your_gemini_api_key_here') {
    // TODO: thay bằng Gemini thật (thêm GEMINI_API_KEY vào file .env)
    reply =
      `💡 [Gợi ý từ Trợ lý NIBI - Chế độ Demo]:\n` +
      `Với ${existingProblem ? `bài "${existingProblem.title}"` : 'bài toán này'}, bạn hãy thử:\n` +
      `1. Xác định cấu trúc dữ liệu giúp tra cứu nhanh (ví dụ Hash Map cho Two Sum, Stack cho dấu ngoặc, hoặc Quy hoạch động/Kadane cho dãy con).\n` +
      `2. Kiểm tra kỹ điều kiện biên (mảng có 1-2 phần tử, số âm hoặc chuỗi rỗng).\n` +
      `Bạn đang vướng ở bước ý tưởng hay bị sai ở test case nào?`
  } else {
    const contents = [
      ...(Array.isArray(history) ? history.slice(-8) : []).map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(item.content || '') }],
      })),
      {
        role: 'user',
        parts: [{ text: `[Ngữ cảnh bài tập: ${problemContext}]\nCâu hỏi học viên: ${trimmedMsg}` }],
      },
    ]

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 400,
          },
        }),
      }
    )

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data?.error?.message || 'Lỗi khi gọi Gemini API')
    }

    reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Mình chưa phân tích được câu hỏi này, bạn mô tả rõ hơn đoạn code đang vướng nhé!'
  }

  if (userId) {
    db.prepare(
      'INSERT INTO chat_messages (problem_id, user_id, role, content) VALUES (?, ?, ?, ?)'
    ).run(pid, Number(userId), 'assistant', reply)
  }

  return { reply, messages: getChatHistory(db, pid, userId) }
}

export function createChatMiddleware(
  db,
  {
    rateLimitWindowMs = 60_000,
    rateLimitMax = 20,
    maxBodyBytes = MAX_CHAT_BODY_BYTES,
  } = {}
) {
  const checkRateLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  })

  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')
    if (!urlObj.pathname.startsWith('/api/chat')) {
      return next ? next() : undefined
    }

    const session = getSessionUser(db, req)
    const userId = session ? Number(session.user.id) : null

    if (req.method === 'GET') {
      const problemId = urlObj.searchParams.get('problem_id') || 2
      try {
        const messages = getChatHistory(db, problemId, userId)
        return sendJson(req, res, 200, { messages })
      } catch (err) {
        return sendJson(req, res, 500, { error: err.message })
      }
    }

    if (req.method === 'POST') {
      const ip = getClientIp(req)
      const limit = checkRateLimit(ip)
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, {
          error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.',
        })
      }

      try {
        const body = await readJsonBody(req, maxBodyBytes)
        const result = await processChatTurn(db, body, { userId })
        return sendJson(req, res, 200, result)
      } catch (err) {
        return sendJson(req, res, err.status || 500, {
          error: err.message || 'Lỗi server khi xử lý chat',
        })
      }
    }

    return sendJson(req, res, 405, { error: 'Method Not Allowed' })
  }
}
