// File: server/routes/chat.routes.js
// Endpoint: GET /api/chat?problem_id=... & POST /api/chat
import { getEnvConfig } from '../config/env.js'

export const SYSTEM_PROMPT =
  'Bạn là trợ lý lập trình trong bài tập online judge. Không đưa code giải hoàn chỉnh; chỉ gợi ý hướng đi, giải thích khái niệm, chỉ ra lỗi sai. Trả lời ngắn gọn, thân thiện.'

export function getChatHistory(db, problemId) {
  const pid = Number(problemId) || 2
  return db
    .prepare(
      'SELECT id, problem_id, role, content, create_time FROM chat_messages WHERE problem_id = ? ORDER BY id ASC LIMIT 50'
    )
    .all(pid)
}

export async function processChatTurn(db, { problem_id = 2, message = '', history = [] }) {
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

  if (!existingProblem) {
    db.prepare(
      `INSERT OR IGNORE INTO problems (id, _id, slug, title, description, input_description, output_description, samples, difficulty)
       VALUES (?, ?, ?, ?, ?, '-', '-', '[]', 'Easy')`
    ).run(pid, `OJ-00${pid}`, `problem-${pid}`, `Problem #${pid}`, `Bài tập #${pid}`)
  }

  db.prepare('INSERT INTO chat_messages (problem_id, role, content) VALUES (?, ?, ?)').run(
    pid,
    'user',
    trimmedMsg
  )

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

  db.prepare('INSERT INTO chat_messages (problem_id, role, content) VALUES (?, ?, ?)').run(
    pid,
    'assistant',
    reply
  )

  return { reply, messages: getChatHistory(db, pid) }
}

export function createChatMiddleware(db) {
  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')
    if (!urlObj.pathname.startsWith('/api/chat')) {
      return next ? next() : undefined
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8')

    if (req.method === 'GET') {
      const problemId = urlObj.searchParams.get('problem_id') || 2
      try {
        const messages = getChatHistory(db, problemId)
        res.statusCode = 200
        return res.end(JSON.stringify({ messages }))
      } catch (err) {
        res.statusCode = 500
        return res.end(JSON.stringify({ error: err.message }))
      }
    }

    if (req.method === 'POST') {
      try {
        let body = req.body
        if (!body) {
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const raw = Buffer.concat(chunks).toString('utf8')
          body = raw ? JSON.parse(raw) : {}
        }
        const result = await processChatTurn(db, body)
        res.statusCode = 200
        return res.end(JSON.stringify(result))
      } catch (err) {
        res.statusCode = err.status || 500
        return res.end(JSON.stringify({ error: err.message || 'Lỗi server khi xử lý chat' }))
      }
    }

    res.statusCode = 405
    return res.end(JSON.stringify({ error: 'Method Not Allowed' }))
  }
}
