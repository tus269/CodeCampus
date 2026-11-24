// File: server/routes/community.routes.js
// Real SQLite-backed endpoints for Leaderboard, Community (posts/votes/comments), and User Progress (contests/learn)
import { createRateLimiter, getClientIp, readJsonBody, sendJson } from '../utils/http.js'
import { getSessionUser } from './auth.routes.js'

const MAX_POST_BODY_BYTES = 32 * 1024
const ALLOWED_CATEGORIES = new Set([
  'Solution Showcase',
  'Algorithm Strategy',
  'Bug Bounties',
  'Guild Tavern',
  'Algorithm Q&A',
  'Contest Debrief',
  'Study Notes',
])

function computeAvatarInitials(displayName, username) {
  const source = String(displayName || username || 'CC').trim()
  const words = source.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function createCommunityMiddleware(
  db,
  { rateLimitWindowMs = 60_000, rateLimitMax = 40 } = {}
) {
  const checkRateLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  })

  function formatPosts(currentUserId) {
    const postRows = db
      .prepare(
        `SELECT id, user_id, author_name, author_avatar, author_level, category, title, excerpt, code_snippet, tags_json, upvotes, create_time
         FROM community_posts
         ORDER BY id DESC
         LIMIT 100`
      )
      .all()

    const commentRows = db
      .prepare(
        `SELECT id, post_id, author_name, content, create_time
         FROM community_comments
         ORDER BY id ASC`
      )
      .all()

    const commentsByPost = new Map()
    for (const c of commentRows) {
      const pid = Number(c.post_id)
      if (!commentsByPost.has(pid)) commentsByPost.set(pid, [])
      commentsByPost.get(pid).push({
        id: Number(c.id),
        author: c.author_name,
        text: c.content,
        time: c.create_time || 'Just now',
      })
    }

    const upvotedIds = currentUserId
      ? db
          .prepare('SELECT post_id FROM community_post_votes WHERE user_id = ?')
          .all(Number(currentUserId))
          .map((r) => Number(r.post_id))
      : []

    const posts = postRows.map((p) => {
      let tags = []
      try {
        const parsed = JSON.parse(p.tags_json || '[]')
        tags = Array.isArray(parsed) ? parsed : []
      } catch {
        tags = []
      }
      return {
        id: Number(p.id),
        author: p.author_name,
        avatar: p.author_avatar || 'CC',
        level: Number(p.author_level || 1),
        guild: { vi: 'Thành viên CodeCampus', en: 'CodeCampus Member' },
        category: p.category || 'Solution Showcase',
        title: p.title,
        excerpt: p.excerpt,
        codeSnippet: p.code_snippet || undefined,
        tags,
        upvotes: Number(p.upvotes || 0),
        timeAgo: p.create_time || 'Just now',
        comments: commentsByPost.get(Number(p.id)) || [],
      }
    })

    return { posts, upvotedIds }
  }

  function getProgressForUser(userId) {
    const contestRegistrations = db
      .prepare('SELECT contest_id FROM contest_registrations WHERE user_id = ? ORDER BY create_time ASC')
      .all(Number(userId))
      .map((r) => String(r.contest_id))

    const completedLessons = db
      .prepare('SELECT lesson_id FROM user_lesson_progress WHERE user_id = ? ORDER BY completed_at ASC')
      .all(Number(userId))
      .map((r) => String(r.lesson_id))

    return { contestRegistrations, completedLessons }
  }

  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')
    const pathname = urlObj.pathname

    // GET /api/leaderboard — real SQLite ranking from users + distinct Accepted submissions
    if (pathname === '/api/leaderboard' && req.method === 'GET') {
      const session = getSessionUser(db, req)
      const currentUserId = session ? Number(session.user.id) : null

      const rows = db
        .prepare(
          `SELECT u.id, u.username, u.display_name, u.streak_days,
                  COUNT(DISTINCT CASE WHEN s.result = 0 THEN s.problem_id END) AS solved,
                  COALESCE(
                    (SELECT SUM(p.xp) FROM (
                      SELECT DISTINCT s2.problem_id
                      FROM submissions s2
                      WHERE s2.user_id = u.id AND s2.result = 0
                    ) solved_ids JOIN problems p ON p.id = solved_ids.problem_id),
                    0
                  ) AS computed_xp
           FROM users u
           LEFT JOIN submissions s ON s.user_id = u.id
           GROUP BY u.id
           ORDER BY computed_xp DESC, solved DESC, u.id ASC
           LIMIT 200`
        )
        .all()

      const leaderboard = rows.map((r, idx) => {
        const displayName = r.display_name || r.username
        const xp = Number(r.computed_xp || 0)
        const solved = Number(r.solved || 0)
        const level = Math.max(1, 1 + Math.floor(xp / 150))
        return {
          rank: idx + 1,
          id: String(r.id),
          username: r.username,
          displayName,
          avatarInitials: computeAvatarInitials(displayName, r.username),
          xp,
          level,
          solved,
          streak: Number(r.streak_days || 1),
        }
      })

      const myEntry = currentUserId
        ? leaderboard.find((entry) => Number(entry.id) === currentUserId) || null
        : null

      return sendJson(req, res, 200, {
        leaderboard,
        currentUserRank: myEntry ? myEntry.rank : null,
        totalUsers: leaderboard.length,
      })
    }

    // GET /api/community/posts
    if (pathname === '/api/community/posts' && req.method === 'GET') {
      const session = getSessionUser(db, req)
      const currentUserId = session ? Number(session.user.id) : null
      return sendJson(req, res, 200, formatPosts(currentUserId))
    }

    // POST /api/community/posts
    if (pathname === '/api/community/posts' && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để đăng bài thảo luận.' })
      }
      const limit = checkRateLimit(getClientIp(req))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, { error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.' })
      }

      try {
        const body = await readJsonBody(req, MAX_POST_BODY_BYTES)
        const title = String(body.title || '').trim()
        const excerpt = String(body.excerpt || '').trim()
        const codeSnippet = String(body.codeSnippet || '').trim().slice(0, 8000)
        const rawCategory = String(body.category || 'Solution Showcase').trim()
        const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'Solution Showcase'
        const tags = Array.isArray(body.tags)
          ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
          : []

        if (title.length < 3 || title.length > 180) {
          return sendJson(req, res, 400, { error: 'Tiêu đề bài viết cần từ 3 đến 180 ký tự.' })
        }
        if (excerpt.length < 5 || excerpt.length > 4000) {
          return sendJson(req, res, 400, { error: 'Nội dung bài viết cần từ 5 đến 4000 ký tự.' })
        }

        const user = session.user
        const insert = db
          .prepare(
            `INSERT INTO community_posts (user_id, author_name, author_avatar, author_level, category, title, excerpt, code_snippet, tags_json, upvotes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
          )
          .run(
            Number(user.id),
            user.displayName,
            user.avatarInitials || 'CC',
            Number(user.level || 1),
            category,
            title,
            excerpt,
            codeSnippet,
            JSON.stringify(tags)
          )

        const postId = Number(insert.lastInsertRowid)
        const { posts } = formatPosts(Number(user.id))
        const created = posts.find((p) => p.id === postId)
        return sendJson(req, res, 201, { post: created })
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
    }

    // POST /api/community/posts/:id/vote
    const voteMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/vote$/)
    if (voteMatch && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để bình chọn.' })
      }
      const postId = Number(voteMatch[1])
      const userId = Number(session.user.id)
      const post = db.prepare('SELECT id, upvotes FROM community_posts WHERE id = ?').get(postId)
      if (!post) {
        return sendJson(req, res, 404, { error: 'Không tìm thấy bài viết.' })
      }

      const existing = db
        .prepare('SELECT 1 FROM community_post_votes WHERE post_id = ? AND user_id = ?')
        .get(postId, userId)

      let upvoted = false
      let upvotes = Number(post.upvotes || 0)
      if (existing) {
        db.prepare('DELETE FROM community_post_votes WHERE post_id = ? AND user_id = ?').run(
          postId,
          userId
        )
        upvotes = Math.max(0, upvotes - 1)
        upvoted = false
      } else {
        db.prepare('INSERT INTO community_post_votes (post_id, user_id) VALUES (?, ?)').run(
          postId,
          userId
        )
        upvotes += 1
        upvoted = true
      }

      db.prepare('UPDATE community_posts SET upvotes = ? WHERE id = ?').run(upvotes, postId)
      return sendJson(req, res, 200, { postId, upvoted, upvotes })
    }

    // POST /api/community/posts/:id/comments
    const commentMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/comments$/)
    if (commentMatch && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để bình luận.' })
      }
      const postId = Number(commentMatch[1])
      const post = db.prepare('SELECT id FROM community_posts WHERE id = ?').get(postId)
      if (!post) {
        return sendJson(req, res, 404, { error: 'Không tìm thấy bài viết.' })
      }

      try {
        const body = await readJsonBody(req, 8 * 1024)
        const content = String(body.content || '').trim()
        if (!content || content.length > 2000) {
          return sendJson(req, res, 400, { error: 'Nội dung bình luận từ 1 đến 2000 ký tự.' })
        }

        const authorLabel = `${session.user.displayName} (Lv.${String(session.user.level || 1).padStart(2, '0')})`
        const ins = db
          .prepare(
            'INSERT INTO community_comments (post_id, user_id, author_name, content) VALUES (?, ?, ?, ?)'
          )
          .run(postId, Number(session.user.id), authorLabel, content)

        return sendJson(req, res, 201, {
          comment: {
            id: Number(ins.lastInsertRowid),
            author: authorLabel,
            text: content,
            time: { vi: 'Vừa xong', en: 'Just now' },
          },
        })
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
    }

    // GET /api/progress — contest registrations & lesson completions for current user
    if (pathname === '/api/progress' && req.method === 'GET') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 200, {
          authenticated: false,
          contestRegistrations: [],
          completedLessons: [],
        })
      }
      return sendJson(req, res, 200, {
        authenticated: true,
        ...getProgressForUser(session.user.id),
      })
    }

    // POST /api/progress/contests — toggle contest registration
    if (pathname === '/api/progress/contests' && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để đăng ký kỳ thi.' })
      }
      try {
        const body = await readJsonBody(req, 4096)
        const contestId = String(body.contestId || '').trim()
        if (!contestId || contestId.length > 80) {
          return sendJson(req, res, 400, { error: 'Mã kỳ thi không hợp lệ.' })
        }
        const userId = Number(session.user.id)
        const existing = db
          .prepare('SELECT 1 FROM contest_registrations WHERE user_id = ? AND contest_id = ?')
          .get(userId, contestId)
        if (existing) {
          db.prepare('DELETE FROM contest_registrations WHERE user_id = ? AND contest_id = ?').run(
            userId,
            contestId
          )
        } else {
          db.prepare(
            'INSERT INTO contest_registrations (user_id, contest_id) VALUES (?, ?)'
          ).run(userId, contestId)
        }
        return sendJson(req, res, 200, {
          authenticated: true,
          ...getProgressForUser(userId),
        })
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
    }

    // POST /api/progress/lessons — toggle lesson completion
    if (pathname === '/api/progress/lessons' && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để lưu tiến độ bài học.' })
      }
      try {
        const body = await readJsonBody(req, 4096)
        const lessonId = String(body.lessonId || '').trim()
        if (!lessonId || lessonId.length > 80) {
          return sendJson(req, res, 400, { error: 'Mã bài học không hợp lệ.' })
        }
        const userId = Number(session.user.id)
        const existing = db
          .prepare('SELECT 1 FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?')
          .get(userId, lessonId)
        if (existing) {
          db.prepare('DELETE FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?').run(
            userId,
            lessonId
          )
        } else {
          db.prepare('INSERT INTO user_lesson_progress (user_id, lesson_id) VALUES (?, ?)').run(
            userId,
            lessonId
          )
        }
        return sendJson(req, res, 200, {
          authenticated: true,
          ...getProgressForUser(userId),
        })
      } catch (err) {
        return sendJson(req, res, err.status || 400, { error: err.message })
      }
    }

    return next ? next() : undefined
  }
}
