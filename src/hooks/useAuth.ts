import { useCallback, useEffect, useState } from 'react'
import { safeGet, safeRemove, safeSet } from '../utils/storage'

export interface AuthUser {
  id: string
  username: string
  displayName: string
  email: string
  isDemo: boolean
  avatarInitials: string
}

export const DEFAULT_DEMO_USER: AuthUser = {
  id: 'demo_user_alex',
  username: 'alex',
  displayName: 'Alex Chen',
  email: 'alex@codecampus.edu',
  isDemo: true,
  avatarInitials: 'AC',
}

const AUTH_STORAGE_KEY = 'auth_user'

/**
 * Hook quản lý trạng thái tài khoản đăng nhập và chế độ Demo
 */
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() =>
    safeGet<AuthUser | null>(AUTH_STORAGE_KEY, DEFAULT_DEMO_USER)
  )

  useEffect(() => {
    const handleAuthChange = () => {
      setUser(safeGet<AuthUser | null>(AUTH_STORAGE_KEY, DEFAULT_DEMO_USER))
    }

    window.addEventListener('codecampus:auth', handleAuthChange)
    window.addEventListener('storage', handleAuthChange)
    return () => {
      window.removeEventListener('codecampus:auth', handleAuthChange)
      window.removeEventListener('storage', handleAuthChange)
    }
  }, [])

  const loginAsDemo = useCallback((email?: string, username?: string) => {
    const demoUser: AuthUser = {
      id: `demo_${Date.now()}`,
      username: username || 'alex',
      displayName: username ? username.toUpperCase() : 'Alex Chen',
      email: email || 'alex@codecampus.edu',
      isDemo: true,
      avatarInitials: username ? username.slice(0, 2).toUpperCase() : 'AC',
    }
    safeSet(AUTH_STORAGE_KEY, demoUser)
    window.dispatchEvent(new Event('codecampus:auth'))
    setUser(demoUser)
    return demoUser
  }, [])

  const logout = useCallback(() => {
    safeRemove(AUTH_STORAGE_KEY)
    window.dispatchEvent(new Event('codecampus:auth'))
    setUser(null)
  }, [])

  return {
    user,
    isDemo: Boolean(user?.isDemo),
    loginAsDemo,
    logout,
  }
}
