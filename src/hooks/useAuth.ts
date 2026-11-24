import { useCallback, useEffect, useState } from 'react'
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

export const DEFAULT_DEMO_USER: AuthUser = {
  id: 'demo_user_alex',
  username: 'alex',
  displayName: 'Alex Chen',
  email: 'alex@codecampus.edu',
  isDemo: true,
  avatarInitials: 'AC',
}

const LEGACY_AUTH_STORAGE_KEY = 'auth_user'
const AUTH_SCOPE_KEY = 'auth_scope'

// In-memory store for authenticated user profile (PII like email is NEVER persisted to localStorage)
let memoryAuthUser: AuthUser | null = null

export interface AuthActionResult {
  ok: boolean
  user?: AuthUser
  error?: string
  fallbackDemo?: boolean
}

function readActiveUser(): AuthUser | null {
  return memoryAuthUser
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
    // Dọn khóa PII cũ ngay khi khởi động
    safeRemove(LEGACY_AUTH_STORAGE_KEY)
    if (typeof fetch !== 'function') return
    let active = true
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !('user' in data)) return
        const serverUser: AuthUser | null = data.user ?? null
        if (serverUser) {
          memoryAuthUser = serverUser
          safeSet(AUTH_SCOPE_KEY, String(serverUser.id))
          if (Array.isArray(serverUser.solvedSlugs)) {
            syncSolvedSlugsForUser(serverUser.id, serverUser.solvedSlugs)
          }
          window.dispatchEvent(new Event('codecampus:auth'))
          setUser(serverUser)
        } else {
          // Server xác nhận chưa đăng nhập -> xóa trạng thái user thật (giữ nguyên nếu đang dùng chế độ demo offline)
          const current = readActiveUser()
          if (!current || !current.isDemo) {
            memoryAuthUser = null
            safeRemove(AUTH_SCOPE_KEY)
            window.dispatchEvent(new Event('codecampus:progress'))
            setUser(null)
          }
        }
      })
      .catch(() => {
        // Bỏ qua lặng lẽ nếu đang chạy chế độ tĩnh không có backend
      })
    return () => {
      active = false
    }
  }, [])

  const loginAsDemo = useCallback(
    (email?: string, username?: string) => {
      const demoUser: AuthUser = {
        id: `demo_${Date.now()}`,
        username: username || 'alex',
        displayName: username ? username.toUpperCase() : 'Alex Chen',
        email: email || 'alex@codecampus.edu',
        isDemo: true,
        avatarInitials: username ? username.slice(0, 2).toUpperCase() : 'AC',
      }
      persistUser(demoUser)
      return demoUser
    },
    [persistUser]
  )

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
        const demo = loginAsDemo(identifier)
        return { ok: true, user: demo, fallbackDemo: true }
      }
    },
    [loginAsDemo, persistUser]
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
        const demo = loginAsDemo(email, username)
        return { ok: true, user: demo, fallbackDemo: true }
      }
    },
    [loginAsDemo, persistUser]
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
    loginAsDemo,
    logout,
    logoutAll,
  }
}
