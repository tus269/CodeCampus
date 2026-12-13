// File: server/routes/chat.routes.js
// Endpoint: GET /api/chat?problem_id=... & POST /api/chat
import { getEnvConfig } from '../config/env.js'
import { requestMentorReply, sanitizeHistory } from '../chat/mentor.js'
import { createRateLimiter, getClientIp, readJsonBody, sendError, sendJson } from '../utils/http.js'
import { getSessionUser } from './auth.routes.js'

const MAX_CHAT_BODY_BYTES = 32 * 1024
const MAX_QUESTION_LENGTH = 1500

export async function getChatHistory(db, problemId, userId = null) {
  if (!userId) return []
  const pid = Number(problemId) || 2
  return (await db.all('SELECT id, problem_id, role, content, create_time FROM chat_messages WHERE problem_id = ? AND user_id = ? ORDER BY id DESC LIMIT 50', pid, Number(userId)))
    .reverse()
}

export async function processChatTurn(db, body, { userId = null } = {}) {
  const { problem_id = 2, message, history, language } = body ?? {}
  const pid = Number(problem_id)
  const question = typeof message === 'string' ? message.trim() : ''
  if (!Number.isSafeInteger(pid) || pid < 1) {
    throw Object.assign(new Error('Mã bài tập không hợp lệ.'), { status: 400 })
  }
  if (!question || question.length > MAX_QUESTION_LENGTH) {
    throw Object.assign(new Error('Câu hỏi phải có từ 1 đến 1500 ký tự.'), { status: 400 })
  }

  const problem = (await db.get('SELECT title, description, input_description, output_description, constraints_text, difficulty FROM problems WHERE id = ?', pid))
  if (!problem) {
    throw Object.assign(new Error('Không tìm thấy bài tập.'), { status: 404 })
  }

  const context = {
    problem,
    question,
    history: sanitizeHistory(userId ? (await getChatHistory(db, pid, userId)) : history),
    language: language === 'en' ? 'en' : 'vi',
  }
  const result = await requestMentorReply(getEnvConfig(), context)
  if (!result) {
    const message = context.language === 'vi'
      ? 'Trợ lý AI tạm thời chưa thể trả lời. Vui lòng thử lại sau.'
      : 'The AI mentor is temporarily unavailable. Please try again later.'
    throw Object.assign(new Error(message), { status: 503 })
  }

  if (userId) {
    await db.run(`INSERT INTO chat_messages (problem_id, user_id, role, content)
       VALUES (?, ?, 'user', ?), (?, ?, 'assistant', ?)`, pid, Number(userId), question, pid, Number(userId), result.reply)
  }

  return { ...result, messages: (await getChatHistory(db, pid, userId)) }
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
    if (urlObj.pathname !== '/api/chat') {
      return next ? next() : undefined
    }

    const session = (await getSessionUser(db, req))
    const userId = session ? Number(session.userId) : null

    if (req.method === 'GET') {
      const problemId = urlObj.searchParams.get('problem_id') || 2
      try {
        const messages = (await getChatHistory(db, problemId, userId))
        return sendJson(req, res, 200, { messages })
      } catch (err) {
        return sendError(req, res, err, 'Không tải được lịch sử trò chuyện.')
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
        return sendError(req, res, err, 'Trợ lý tạm thời không phản hồi. Vui lòng thử lại sau.')
      }
    }

    return sendJson(req, res, 405, { error: 'Method Not Allowed' })
  }
}
