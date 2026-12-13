// File: server/routes/auth.routes.js
// Real backend authentication & account management:
// scrypt password hashing, DB-backed sessions, HttpOnly/SameSite=Lax/__Host- cookies,
// profile update, password rotation (revoking other sessions), logout-all, and Clear-Site-Data.
import crypto from 'node:crypto'
import { createRateLimiter, getClientIp, readJsonBody, sendError, sendJson } from '../utils/http.js'
import { syncPostUpvotes } from './community.routes.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const MAX_AUTH_BODY_BYTES = 8 * 1024
const AUTH_ROUTES = new Set(
  ['me', 'logout', 'logout-all', 'profile', 'change-password', 'export', 'account', 'register', 'login'].map(
    (name) => `/api/auth/${name}`
  )
)

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `scrypt$${salt}$${derived}`
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false
  const parts = storedHash.split('$')
  if (parts.length !== 3) return false
  const [, salt, hexHash] = parts
  const expected = Buffer.from(hexHash, 'hex')
  const actual = crypto.scryptSync(String(password), salt, 64)
  if (expected.length !== actual.length) return false
  return crypto.timingSafeEqual(expected, actual)
}

// Hash of a random secret nobody knows. Verifying against it when an account does not exist makes
// "unknown user" cost the same scrypt time as "wrong password", so response timing cannot be used
// to find out which usernames/emails are registered.
let dummyPasswordHash = null
function getDummyPasswordHash() {
  if (!dummyPasswordHash) dummyPasswordHash = hashPassword(crypto.randomBytes(32).toString('hex'))
  return dummyPasswordHash
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex')
}

function isSecureRequest(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase()
  return Boolean(req.socket?.encrypted) || proto === 'https' || process.env.NODE_ENV === 'production'
}

function parseCookies(cookieHeader) {
  const result = {}
  if (!cookieHeader) return result
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (!k) continue
    try {
      result[k] = decodeURIComponent(v)
    } catch {
      // Malformed percent-encoding: ignore this cookie instead of throwing (would crash the server)
    }
  }
  return result
}

function setSessionCookie(req, res, rawToken) {
  const secure = isSecureRequest(req)
  const name = secure ? '__Host-session' : 'cc_session'
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)
  const attrs = [
    `${name}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ]
  if (secure) attrs.push('Secure')
  res.setHeader('Set-Cookie', attrs.join('; '))
}

function clearSessionCookies(res) {
  res.setHeader('Set-Cookie', [
    '__Host-session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    'cc_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
  ])
  res.setHeader('Clear-Site-Data', '"cookies", "storage", "cache"')
}

function computeAvatarInitials(displayName, username) {
  const source = String(displayName || username || 'CC').trim()
  const words = source.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

async function formatPublicUser(db, row) {
  const displayName = row.display_name || row.username
  const solvedRows = (await db.all(`SELECT DISTINCT p.slug, p.xp
       FROM submissions s
       JOIN problems p ON p.id = s.problem_id
       WHERE s.user_id = ? AND s.result = 0`, row.id))
  const solvedSlugs = solvedRows.map((r) => r.slug)
  const solvedXp = solvedRows.reduce((sum, r) => sum + (Number(r.xp) || 40), 0)
  const subCountRow = (await db.get('SELECT COUNT(*) AS count FROM submissions WHERE user_id = ?', row.id))
  const submissionsCount = Number(subCountRow?.count || 0)
  const xp = solvedXp
  const level = Math.max(1, 1 + Math.floor(xp / 150))

  return {
    id: String(row.id),
    username: row.username,
    displayName,
    email: row.email,
    isDemo: false,
    avatarInitials: computeAvatarInitials(displayName, row.username),
    solvedSlugs,
    submissionsCount,
    xp,
    level,
  }
}

async function createSession(db, userId) {
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(rawToken)
  const expiresAt = Date.now() + SESSION_TTL_MS
  await db.run('DELETE FROM sessions WHERE expires_at < ?', Date.now())
  await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', tokenHash,
    userId,
    expiresAt)
  return rawToken
}

export async function getSessionUser(db, req) {
  const cookies = parseCookies(req.headers?.cookie)
  const rawToken = cookies['__Host-session'] || cookies.cc_session
  if (!rawToken) return null

  const tokenHash = hashToken(rawToken)
  const row = (await db.get(`SELECT u.id, u.username, u.email, u.display_name, u.password_hash, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`, tokenHash))

  if (!row) return null
  if (Number(row.expires_at) < Date.now()) {
    await db.run('DELETE FROM sessions WHERE token_hash = ?', tokenHash)
    return null
  }
  // Stats for the public profile cost two extra queries; compute them only when a caller awaits
  // `session.user` (a promise, cached). Most routes just need the id (`session.userId`).
  let cachedUser
  return {
    userId: String(row.id),
    get user() {
      if (!cachedUser) cachedUser = formatPublicUser(db, row)
      return cachedUser
    },
    userRow: row,
    tokenHash,
  }
}

export function createAuthMiddleware(
  db,
  { rateLimitWindowMs = 60_000, rateLimitMax = 15 } = {}
) {
  const checkAuthLimit = createRateLimiter({
    windowMs: rateLimitWindowMs,
    maxRequests: rateLimitMax,
  })

  return async (req, res, next) => {
    const urlObj = new URL(req.url || '/', 'http://localhost')
    if (!urlObj.pathname.startsWith('/api/auth')) {
      return next ? next() : undefined
    }

    // GET /api/auth/me
    if (urlObj.pathname === '/api/auth/me' && req.method === 'GET') {
      const session = (await getSessionUser(db, req))
      return sendJson(req, res, 200, { user: session ? await session.user : null })
    }

    // POST /api/auth/logout
    if (urlObj.pathname === '/api/auth/logout' && req.method === 'POST') {
      const session = (await getSessionUser(db, req))
      if (session) {
        await db.run('DELETE FROM sessions WHERE token_hash = ?', session.tokenHash)
      }
      clearSessionCookies(res)
      return sendJson(req, res, 200, { ok: true })
    }

    // POST /api/auth/logout-all — revoke every active session for this user
    if (urlObj.pathname === '/api/auth/logout-all' && req.method === 'POST') {
      const session = (await getSessionUser(db, req))
      if (session) {
        await db.run('DELETE FROM sessions WHERE user_id = ?', session.userRow.id)
      }
      clearSessionCookies(res)
      return sendJson(req, res, 200, { ok: true })
    }

    // PATCH /api/auth/profile — update display name
    if (urlObj.pathname === '/api/auth/profile' && req.method === 'PATCH') {
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để cập nhật hồ sơ.' })
      }
      try {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES)
        const displayName = String(body.displayName || '').trim()
        if (displayName.length < 2 || displayName.length > 40) {
          return sendJson(req, res, 400, { error: 'Tên hiển thị phải từ 2 đến 40 ký tự.' })
        }
        await db.run('UPDATE users SET display_name = ? WHERE id = ?', displayName,
          session.userRow.id)
        const updatedRow = (await db.get('SELECT id, username, email, display_name FROM users WHERE id = ?', session.userRow.id))
        return sendJson(req, res, 200, { user: (await formatPublicUser(db, updatedRow)) })
      } catch (err) {
        return sendError(req, res, err, 'Lỗi cập nhật hồ sơ.')
      }
    }

    // POST /api/auth/change-password — verify old password, hash new, revoke all other sessions & rotate current
    if (urlObj.pathname === '/api/auth/change-password' && req.method === 'POST') {
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để đổi mật khẩu.' })
      }
      const limit = checkAuthLimit(`pw:${getClientIp(req)}`)
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, { error: 'Quá nhiều yêu cầu đổi mật khẩu. Vui lòng thử lại sau.' })
      }
      try {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES)
        const currentPassword = String(body.currentPassword || '')
        const newPassword = String(body.newPassword || '')

        if (!verifyPassword(currentPassword, session.userRow.password_hash)) {
          return sendJson(req, res, 401, { error: 'Mật khẩu hiện tại không chính xác.' })
        }
        if (!PASSWORD_REGEX.test(newPassword)) {
          return sendJson(req, res, 400, {
            error: 'Mật khẩu mới cần tối thiểu 8 ký tự gồm cả chữ và số.',
          })
        }

        const nextHash = hashPassword(newPassword)
        await db.run('UPDATE users SET password_hash = ? WHERE id = ?', nextHash,
          session.userRow.id)
        // Revoke all old sessions (including other devices) and rotate a fresh session for current client
        await db.run('DELETE FROM sessions WHERE user_id = ?', session.userRow.id)
        const freshToken = (await createSession(db, session.userRow.id))
        setSessionCookie(req, res, freshToken)

        return sendJson(req, res, 200, { ok: true, user: await session.user })
      } catch (err) {
        return sendError(req, res, err, 'Lỗi đổi mật khẩu.')
      }
    }

    // GET /api/auth/export — GDPR/privacy data portability export for authenticated user
    if (urlObj.pathname === '/api/auth/export' && req.method === 'GET') {
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để xuất dữ liệu cá nhân.' })
      }
      const userId = Number(session.userRow.id)
      const safeAll = async (sql, ...params) => {
        try {
          return (await db.all(sql, ...params))
        } catch {
          return []
        }
      }
      const profileRow = (await db.get('SELECT id, username, email, display_name, xp, level, streak_days, create_time FROM users WHERE id = ?', userId))

      const submissions = (await safeAll(
        'SELECT id, problem_id, language, code, result, runtime_ms, memory_mb, create_time FROM submissions WHERE user_id = ? ORDER BY id DESC',
        userId
      ))
      const chatMessages = (await safeAll(
        'SELECT id, problem_id, role, content, create_time FROM chat_messages WHERE user_id = ? ORDER BY id ASC',
        userId
      ))
      const communityPosts = (await safeAll(
        'SELECT id, category, title, excerpt, code_snippet, tags_json, upvotes, create_time FROM community_posts WHERE user_id = ? ORDER BY id DESC',
        userId
      ))
      const communityComments = (await safeAll(
        'SELECT id, post_id, content, create_time FROM community_comments WHERE user_id = ? ORDER BY id ASC',
        userId
      ))
      const contestRegistrations = (await safeAll(
        'SELECT contest_id FROM contest_registrations WHERE user_id = ? ORDER BY create_time ASC',
        userId
      )).map((r) => String(r.contest_id))
      const completedLessons = (await safeAll(
        'SELECT lesson_id FROM user_lesson_progress WHERE user_id = ? ORDER BY completed_at ASC',
        userId
      )).map((r) => String(r.lesson_id))

      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Disposition', 'attachment; filename="codecampus-data-export.json"')
      return sendJson(req, res, 200, {
        exportedAt: new Date().toISOString(),
        profile: {
          ...profileRow,
          displayName: profileRow?.display_name || profileRow?.username,
        },
        submissions,
        chatMessages,
        communityPosts,
        communityComments,
        contestRegistrations,
        completedLessons,
      })
    }

    // DELETE /api/auth/account — verified self-service erasure of account & all personal records
    if (urlObj.pathname === '/api/auth/account' && req.method === 'DELETE') {
      const session = (await getSessionUser(db, req))
      if (!session) {
        return sendJson(req, res, 401, { error: 'Vui lòng đăng nhập để xóa tài khoản.' })
      }
      const limit = checkAuthLimit(`del:${getClientIp(req)}`)
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, { error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' })
      }
      try {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES)
        const password = String(body.password || '')
        if (!verifyPassword(password, session.userRow.password_hash)) {
          return sendJson(req, res, 401, { error: 'Mật khẩu xác nhận không chính xác.' })
        }

        const userId = Number(session.userRow.id)
        // Everything in one transaction. Rows are deleted explicitly rather than through ON DELETE
        // CASCADE: Turso serves each HTTP request on a fresh connection, where foreign keys are off.
        await db.transaction(async (tx) => {
          await tx.run('DELETE FROM chat_messages WHERE user_id = ?', userId)
          await tx.run('DELETE FROM submissions WHERE user_id = ?', userId)
          // Other people's comments and votes on this user's posts go with the posts
          await tx.run(
            'DELETE FROM community_comments WHERE post_id IN (SELECT id FROM community_posts WHERE user_id = ?)',
            userId
          )
          await tx.run(
            'DELETE FROM community_post_votes WHERE post_id IN (SELECT id FROM community_posts WHERE user_id = ?)',
            userId
          )
          // Keep other people's posts' vote counts right once this user's votes disappear
          const votedPostIds = (await tx.all('SELECT post_id FROM community_post_votes WHERE user_id = ?', userId))
            .map((r) => Number(r.post_id))
          await tx.run('DELETE FROM community_post_votes WHERE user_id = ?', userId)
          for (const postId of votedPostIds) await syncPostUpvotes(tx, postId)
          await tx.run('DELETE FROM community_comments WHERE user_id = ?', userId)
          await tx.run('DELETE FROM community_posts WHERE user_id = ?', userId)
          await tx.run('DELETE FROM contest_registrations WHERE user_id = ?', userId)
          await tx.run('DELETE FROM user_lesson_progress WHERE user_id = ?', userId)
          await tx.run('DELETE FROM sessions WHERE user_id = ?', userId)
          await tx.run('DELETE FROM users WHERE id = ?', userId)
        })

        clearSessionCookies(res)
        return sendJson(req, res, 200, { ok: true, deleted: true })
      } catch (err) {
        return sendError(req, res, err, 'Lỗi xóa tài khoản.')
      }
    }

    // POST /api/auth/register & POST /api/auth/login
    if (
      (urlObj.pathname === '/api/auth/register' || urlObj.pathname === '/api/auth/login') &&
      req.method === 'POST'
    ) {
      const limit = checkAuthLimit(getClientIp(req))
      res.setHeader('X-RateLimit-Remaining', String(limit.remaining))
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds))
        return sendJson(req, res, 429, { error: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau.' })
      }

      try {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES)

        if (urlObj.pathname === '/api/auth/register') {
          const username = String(body.username || '').trim().toLowerCase()
          const email = String(body.email || '').trim().toLowerCase()
          const password = String(body.password || '')

          if (!USERNAME_REGEX.test(username)) {
            return sendJson(req, res, 400, { error: 'Username phải từ 3–20 ký tự [a-z0-9_].' })
          }
          if (!EMAIL_REGEX.test(email)) {
            return sendJson(req, res, 400, { error: 'Email không hợp lệ.' })
          }
          if (!PASSWORD_REGEX.test(password)) {
            return sendJson(req, res, 400, { error: 'Mật khẩu cần tối thiểu 8 ký tự gồm chữ và số.' })
          }

          const existing = (await db.get('SELECT id FROM users WHERE email = ? OR username = ?', email, username))
          if (existing) {
            return sendJson(req, res, 409, { error: 'Email hoặc username đã tồn tại.' })
          }

          const passwordHash = hashPassword(password)
          const insert = (await db.run('INSERT INTO users (username, email, password_hash, display_name, xp, level, streak_days) VALUES (?, ?, ?, ?, 0, 1, 1)', username, email, passwordHash, username))

          const userRow = (await db.get('SELECT id, username, email, display_name FROM users WHERE id = ?', insert.lastInsertRowid))
          const rawToken = (await createSession(db, userRow.id))
          setSessionCookie(req, res, rawToken)
          return sendJson(req, res, 201, { user: (await formatPublicUser(db, userRow)) })
        }

        // POST /api/auth/login — supports login by email OR username
        const identifier = String(body.identifier || body.email || '').trim().toLowerCase()
        const password = String(body.password || '')
        const userRow = (await db.get('SELECT id, username, email, display_name, password_hash FROM users WHERE email = ? OR username = ?', identifier, identifier))

        const passwordOk = userRow
          ? verifyPassword(password, userRow.password_hash)
          : (verifyPassword(password, getDummyPasswordHash()), false)
        if (!userRow || !passwordOk) {
          return sendJson(req, res, 401, { error: 'Tài khoản hoặc mật khẩu không chính xác.' })
        }

        const rawToken = (await createSession(db, userRow.id))
        setSessionCookie(req, res, rawToken)
        return sendJson(req, res, 200, { user: (await formatPublicUser(db, userRow)) })
      } catch (err) {
        return sendError(req, res, err, 'Lỗi xác thực.')
      }
    }

    // Known endpoint with the wrong method -> 405; anything else under /api/auth -> 404
    if (AUTH_ROUTES.has(urlObj.pathname)) {
      return sendJson(req, res, 405, { error: 'Method Not Allowed' })
    }
    return sendJson(req, res, 404, { error: 'Endpoint not found' })
  }
}
