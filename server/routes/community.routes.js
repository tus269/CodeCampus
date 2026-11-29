// File: server/routes/community.routes.js
// Real SQLite-backed endpoints for Leaderboard, Community (posts/votes/comments), and User Progress (contests/learn)
import { createRateLimiter, getClientIp, readJsonBody, sendError, sendJson } from '../utils/http.js'
import { CONTEST_IDS, LESSON_IDS } from '../config/contentIds.js'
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

/**
 * Recomputes a post's denormalised `upvotes` column from the votes table and returns the count.
 */
export function syncPostUpvotes(db, postId) {
  db.prepare(
    'UPDATE community_posts SET upvotes = (SELECT COUNT(*) FROM community_post_votes WHERE post_id = ?) WHERE id = ?'
  ).run(postId, postId)
  return Number(
    db.prepare('SELECT COUNT(*) AS c FROM community_post_votes WHERE post_id = ?').get(postId).c
  )
}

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
  { rateLimitWindowMs = 60_000, rateLimitMax = 40, writeRateLimitMax = 30 } = {}
) {
  const checkRateLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  })
  // Per-account limit for small writes (comments, votes, progress toggles): keyed by user, not IP,
  // so people behind one proxy/NAT do not throttle each other.
  const checkWriteLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: writeRateLimitMax,
  })

  /** Returns a 429 response when the user exceeded the write limit, otherwise null. */
  function rejectIfWriteLimited(req, res, action, userId) {
    const limit = checkWriteLimit(`${action}:${userId}`)
    res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
    if (limit.allowed) return null
    res.setHeader('Retry-After', String(limit.retryAfterSeconds))
    return sendJson(req, res, 429, { error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.' })
  }

  function formatPosts(currentUserId) {
    const postRows = db
      .prepare(
        `SELECT p.id, p.user_id, p.author_name, p.author_avatar, p.author_level, p.category, p.title, p.excerpt,
                p.code_snippet, p.tags_json, p.create_time,
                (SELECT COUNT(*) FROM community_post_votes v WHERE v.post_id = p.id) AS vote_count
         FROM community_posts p
         ORDER BY p.id DESC
         LIMIT 100`
      )
      .all()

    // Only the comments of the posts being returned (the posts query is capped at 100)
    const postIds = postRows.map((p) => Number(p.id))
    const commentRows =
      postIds.length === 0
        ? []
        : db
            .prepare(
              `SELECT id, post_id, author_name, content, create_time
               FROM community_comments
               WHERE post_id IN (${postIds.map(() => '?').join(',')})
               ORDER BY id ASC`
            )
            .all(...postIds)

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
        // Always derived from the votes table, so it can never drift from who actually voted
        upvotes: Number(p.vote_count || 0),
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
      const currentUserId = session ? Number(session.userId) : null

      // Only players who solved at least one problem; XP = sum of distinct solved problems' XP
      const rows = db
        .prepare(
          `WITH solved AS (
             SELECT DISTINCT user_id, problem_id
             FROM submissions
             WHERE result = 0 AND user_id IS NOT NULL
           )
           SELECT u.id, u.username, u.display_name,
                  COUNT(*) AS solved,
                  COALESCE(SUM(p.xp), 0) AS computed_xp
           FROM solved s
           JOIN users u ON u.id = s.user_id
           JOIN problems p ON p.id = s.problem_id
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
      const currentUserId = session ? Number(session.userId) : null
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
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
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
        return sendError(req, res, err)
      }
    }

    // POST /api/community/posts/:id/vote
    const voteMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/vote$/)
    if (voteMatch && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để bình chọn.' })
      }
      const limited = rejectIfWriteLimited(req, res, 'vote', session.userId)
      if (limited) return limited
      const postId = Number(voteMatch[1])
      const userId = Number(session.userId)
      const post = db.prepare('SELECT id, upvotes FROM community_posts WHERE id = ?').get(postId)
      if (!post) {
        return sendJson(req, res, 404, { error: 'Không tìm thấy bài viết.' })
      }

      const existing = db
        .prepare('SELECT 1 FROM community_post_votes WHERE post_id = ? AND user_id = ?')
        .get(postId, userId)

      let upvoted = false
      if (existing) {
        db.prepare('DELETE FROM community_post_votes WHERE post_id = ? AND user_id = ?').run(
          postId,
          userId
        )
      } else {
        db.prepare('INSERT INTO community_post_votes (post_id, user_id) VALUES (?, ?)').run(
          postId,
          userId
        )
        upvoted = true
      }

      const upvotes = syncPostUpvotes(db, postId)
      return sendJson(req, res, 200, { postId, upvoted, upvotes })
    }

    // POST /api/community/posts/:id/comments
    const commentMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/comments$/)
    if (commentMatch && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để bình luận.' })
      }
      const limited = rejectIfWriteLimited(req, res, 'comment', session.userId)
      if (limited) return limited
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
          .run(postId, Number(session.userId), authorLabel, content)

        return sendJson(req, res, 201, {
          comment: {
            id: Number(ins.lastInsertRowid),
            author: authorLabel,
            text: content,
            time: { vi: 'Vừa xong', en: 'Just now' },
          },
        })
      } catch (err) {
        return sendError(req, res, err)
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
        ...getProgressForUser(session.userId),
      })
    }

    // POST /api/progress/contests — toggle contest registration
    if (pathname === '/api/progress/contests' && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để đăng ký kỳ thi.' })
      }
      const limited = rejectIfWriteLimited(req, res, 'contest', session.userId)
      if (limited) return limited
      try {
        const body = await readJsonBody(req, 4096)
        const contestId = String(body.contestId || '').trim()
        if (!CONTEST_IDS.has(contestId)) {
          return sendJson(req, res, 400, { error: 'Mã kỳ thi không hợp lệ.' })
        }
        const userId = Number(session.userId)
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
        return sendError(req, res, err)
      }
    }

    // POST /api/progress/lessons — toggle lesson completion
    if (pathname === '/api/progress/lessons' && req.method === 'POST') {
      const session = getSessionUser(db, req)
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để lưu tiến độ bài học.' })
      }
      const limited = rejectIfWriteLimited(req, res, 'lesson', session.userId)
      if (limited) return limited
      try {
        const body = await readJsonBody(req, 4096)
        const lessonId = String(body.lessonId || '').trim()
        if (!LESSON_IDS.has(lessonId)) {
          return sendJson(req, res, 400, { error: 'Mã bài học không hợp lệ.' })
        }
        const userId = Number(session.userId)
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
        return sendError(req, res, err)
      }
    }

    return next ? next() : undefined
  }
}
