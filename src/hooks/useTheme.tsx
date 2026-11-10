import React, { createContext, useContext, useEffect, useState } from 'react'
import { safeGet, safeSet } from '../utils/storage'

export type ThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export interface ThemeContextValue {
  theme: ThemeMode
  resolvedTheme: ResolvedTheme
  setTheme: (mode: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/**
 * Lấy theme hệ thống qua matchMedia prefers-color-scheme
 */
function getSystemTheme(): ResolvedTheme {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

/**
 * Phân giải ThemeMode sang 'light' | 'dark'
 */
function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') {
    return getSystemTheme()
  }
  return mode
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // 1. Đọc lựa chọn đã lưu hoặc mặc định 'system'
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    return safeGet<ThemeMode>('theme', 'system')
  })

  // 2. Xác định theme đã áp dụng (nếu script inline trong index.html đã set, tận dụng ngay)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => {
    if (typeof document !== 'undefined') {
      const current = document.documentElement.getAttribute('data-theme')
      if (current === 'dark' || current === 'light') {
        return current
      }
    }
    const initialMode = safeGet<ThemeMode>('theme', 'system')
    return resolveTheme(initialMode)
  })

  // Hàm chuyển đổi theme duy nhất ghi vào LocalStorage và data-theme
  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode)
    safeSet('theme', mode)
    const nextResolved = resolveTheme(mode)
    setResolvedTheme(nextResolved)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', nextResolved)
    }
  }

  // Tiện ích chuyển đổi nhanh qua lại giữa Sáng và Tối
  const toggleTheme = () => {
    const nextResolved = resolvedTheme === 'dark' ? 'light' : 'dark'
    setTheme(nextResolved)
  }

  // Hiệu ứng lắng nghe thay đổi của hệ điều hành khi mode === 'system'
  useEffect(() => {
    const nextResolved = resolveTheme(theme)
    setResolvedTheme(nextResolved)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', nextResolved)
    }

    if (theme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: dark)')
      const handleMediaChange = (e: MediaQueryListEvent) => {
        const sys = e.matches ? 'dark' : 'light'
        setResolvedTheme(sys)
        document.documentElement.setAttribute('data-theme', sys)
      }

      media.addEventListener('change', handleMediaChange)
      return () => media.removeEventListener('change', handleMediaChange)
    }
  }, [theme])

  // Hiệu ứng đồng bộ giữa các tab trình duyệt qua sự kiện storage
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'codecampus:theme' || e.key === 'theme') {
        const updated = safeGet<ThemeMode>('theme', 'system')
        setThemeState(updated)
        const nextResolved = resolveTheme(updated)
        setResolvedTheme(nextResolved)
        if (typeof document !== 'undefined') {
          document.documentElement.setAttribute('data-theme', nextResolved)
        }
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

/**
 * Hook truy xuất và điều khiển theme trong toàn bộ ứng dụng
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
