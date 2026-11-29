import { useCallback, useEffect, useState } from 'react'
import { translateInstant } from '../i18n'
import { syncSolvedSlugsForUser } from '../utils/solvedSlugs'
import { safeRemove, safeSet } from '../utils/storage'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  email: string
  isDemo: boolean
  avatarInitials: string
  solvedSlugs?: string[]
  submissionsCount?: number
  xp?: number
  level?: number
}

const LEGACY_AUTH_STORAGE_KEY = 'auth_user'
const AUTH_SCOPE_KEY = 'auth_scope'

// In-memory store for authenticated user profile (PII like email is NEVER persisted to localStorage)
let memoryAuthUser: AuthUser | null = null

export interface AuthActionResult {
  ok: boolean
  user?: AuthUser
  error?: string
}

function readActiveUser(): AuthUser | null {
  return memoryAuthUser
}

let sessionSync: Promise<void> | null = null

/**
 * Syncs the client with the server session (`/api/auth/me`), whichever page the visitor lands on.
 * Concurrent callers (App + Header mounting together) share one in-flight request. Sets the storage scope used for solved problems / submissions, or clears it when
 * the server says nobody is signed in (e.g. the session expired). Every useAuth() instance updates
 * through the `codecampus:auth` event.
 */
export function syncSession(): Promise<void> {
  if (sessionSync) return sessionSync
  // Dọn khóa PII cũ ngay khi khởi động
  safeRemove(LEGACY_AUTH_STORAGE_KEY)
  if (typeof fetch !== 'function') return Promise.resolve()
  sessionSync = fetch('/api/auth/me', { credentials: 'same-origin' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || !('user' in data)) return
      const serverUser: AuthUser | null = data.user ?? null
      if (serverUser) {
        memoryAuthUser = serverUser
        safeSet(AUTH_SCOPE_KEY, String(serverUser.id))
        if (Array.isArray(serverUser.solvedSlugs)) {
          syncSolvedSlugsForUser(serverUser.id, serverUser.solvedSlugs)
        }
      } else {
        // Server xác nhận chưa đăng nhập -> xóa trạng thái người dùng
        memoryAuthUser = null
        safeRemove(AUTH_SCOPE_KEY)
      }
      window.dispatchEvent(new Event('codecampus:auth'))
      window.dispatchEvent(new Event('codecampus:progress'))
    })
    .catch(() => {
      // Bỏ qua lặng lẽ nếu đang chạy chế độ tĩnh không có backend
    })
    .finally(() => {
      sessionSync = null
    })
  return sessionSync
}

/**
 * Hook quản lý trạng thái tài khoản đăng nhập & quản trị hồ sơ:
 * - Đồng bộ chính xác với phiên backend HttpOnly Cookie (`/api/auth/me`)
 * - Không lưu PII (email, hồ sơ) vào localStorage; chỉ lưu `auth_scope` không chứa PII
 * - Không bao giờ tự đăng nhập lại thành Demo user sau khi đăng xuất
 */
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() => readActiveUser())

  useEffect(() => {
    const handleAuthChange = () => {
      setUser(readActiveUser())
    }

    window.addEventListener('codecampus:auth', handleAuthChange)
    return () => {
      window.removeEventListener('codecampus:auth', handleAuthChange)
    }
  }, [])

  const persistUser = useCallback((nextUser: AuthUser | null) => {
    memoryAuthUser = nextUser
    // Chủ động xóa bản ghi PII cũ nếu từng tồn tại trong localStorage
    safeRemove(LEGACY_AUTH_STORAGE_KEY)
    if (nextUser) {
      safeSet(AUTH_SCOPE_KEY, String(nextUser.id))
      if (Array.isArray(nextUser.solvedSlugs)) {
        syncSolvedSlugsForUser(nextUser.id, nextUser.solvedSlugs)
      }
    } else {
      safeRemove(AUTH_SCOPE_KEY)
    }
    window.dispatchEvent(new Event('codecampus:auth'))
    window.dispatchEvent(new Event('codecampus:progress'))
    setUser(nextUser)
  }, [])

  // Đồng bộ phiên đăng nhập thật từ backend (cập nhật cả trường hợp đã hết hạn / chưa đăng nhập)
  useEffect(() => {
    void syncSession()
  }, [])

  const login = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ identifier, email: identifier, password }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Tài khoản hoặc mật khẩu không chính xác.' }
        }
        persistUser(data.user)
        return { ok: true, user: data.user }
      } catch {
        // Never pretend the sign-in worked when the server could not be reached
        return { ok: false, error: translateInstant('auth.networkError') }
      }
    },
    [persistUser]
  )

  const register = useCallback(
    async (username: string, email: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username, email, password }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Không thể tạo tài khoản.' }
        }
        persistUser(data.user)
        return { ok: true, user: data.user }
      } catch {
        return { ok: false, error: translateInstant('auth.networkError') }
      }
    },
    [persistUser]
  )

  const updateProfile = useCallback(
    async (displayName: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch('/api/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ displayName }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Không thể cập nhật hồ sơ.' }
        }
        persistUser(data.user)
        return { ok: true, user: data.user }
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' }
      }
    },
    [persistUser]
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ currentPassword, newPassword }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Không thể đổi mật khẩu.' }
        }
        if (data.user) persistUser(data.user)
        return { ok: true, user: data.user }
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' }
      }
    },
    [persistUser]
  )

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    } catch {
      // Bỏ qua nếu đang chạy offline
    }
    persistUser(null)
  }, [persistUser])

  const logoutAll = useCallback(async () => {
    try {
      await fetch('/api/auth/logout-all', { method: 'POST', credentials: 'same-origin' })
    } catch {
      // Bỏ qua nếu đang chạy offline
    }
    persistUser(null)
  }, [persistUser])

  const exportAccountData = useCallback(async (): Promise<{
    ok: boolean
    data?: Record<string, unknown>
    error?: string
  }> => {
    try {
      const res = await fetch('/api/auth/export', { credentials: 'same-origin' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        return { ok: false, error: data?.error || 'Không thể xuất dữ liệu cá nhân.' }
      }
      return { ok: true, data }
    } catch {
      return { ok: false, error: 'Không thể kết nối máy chủ.' }
    }
  }, [])

  const deleteAccount = useCallback(
    async (password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch('/api/auth/account', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ password }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          return { ok: false, error: data?.error || 'Không thể xóa tài khoản.' }
        }
        persistUser(null)
        return { ok: true }
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' }
      }
    },
    [persistUser]
  )

  return {
    user,
    isAuthenticated: Boolean(user),
    isDemo: Boolean(user?.isDemo),
    login,
    register,
    updateProfile,
    changePassword,
    exportAccountData,
    deleteAccount,
    logout,
    logoutAll,
  }
}
