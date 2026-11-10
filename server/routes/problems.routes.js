// File: server/routes/problems.routes.js
// Endpoint: GET /api/problems & POST /api/submissions

export function createProblemsMiddleware(db) {
  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')

    if (urlObj.pathname === '/api/problems' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      const problems = db.prepare('SELECT * FROM problems ORDER BY id ASC').all()
      res.statusCode = 200
      return res.end(JSON.stringify({ problems }))
    }

    if (urlObj.pathname === '/api/submissions' && req.method === 'POST') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      try {
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const raw = Buffer.concat(chunks).toString('utf8')
        const { problem_id = 2, language = 'Python 3', code = '' } = raw ? JSON.parse(raw) : {}

        db.prepare(
          'INSERT INTO submissions (problem_id, language, code, result, runtime_ms, memory_mb) VALUES (?, ?, ?, 0, 31, 14.1)'
        ).run(Number(problem_id) || 2, String(language), String(code))

        const history = db
          .prepare(
            'SELECT id, problem_id, language, result, runtime_ms, memory_mb, create_time FROM submissions WHERE problem_id = ? ORDER BY id DESC LIMIT 10'
          )
          .all(Number(problem_id) || 2)

        res.statusCode = 200
        return res.end(JSON.stringify({ status: 'Accepted', submissions: history }))
      } catch (err) {
        res.statusCode = 500
        return res.end(JSON.stringify({ error: err.message }))
      }
    }

    return next ? next() : undefined
  }
}
