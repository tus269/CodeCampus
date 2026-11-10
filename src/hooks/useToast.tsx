/**
 * src/hooks/useToast.tsx
 * Hệ thống Toast Notification đạt chuẩn trợ năng:
 * - Vùng chứa role="status" và aria-live="polite".
 * - Tự đóng sau 4 giây, tự động tạm dừng khi rê chuột (hover).
 * - Giới hạn tối đa 3 toast cùng lúc (FIFO).
 * - Tự động liên kết với sự kiện codecampus:progress (Level up, Streak, XP, lỗi mạng).
 * - Tôn trọng prefers-reduced-motion.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { calculateProgression } from './useProgression'
import { translateInstant } from '../i18n'
import { getSolvedSlugs } from '../utils/router'

export type ToastType = 'success' | 'error' | 'info' | 'xp' | 'level-up' | 'streak'

export interface ToastItem {
  id: string
  title: string
  message?: string
  type: ToastType
  remainingMs: number
}

interface ToastContextValue {
  showToast: (options: { title: string; message?: string; type?: ToastType; duration?: number }) => void
  success: (title: string, message?: string) => void
  error: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
  xp: (amount: number, message?: string) => void
  levelUp: (level: number) => void
  streak: (days: number) => void
  removeToast: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const MAX_TOASTS = 3
const DEFAULT_DURATION_MS = 4000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const isHoveredRef = useRef(false)
  const timersRef = useRef<Map<string, { timeoutId: number; startTime: number; remainingMs: number }>>(
    new Map()
  )

  // Xóa toast theo ID
  const removeToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer.timeoutId)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Thêm toast mới (giới hạn tối đa 3 toast)
  const showToast = useCallback(
    ({
      title,
      message,
      type = 'info',
      duration = DEFAULT_DURATION_MS,
    }: {
      title: string
      message?: string
      type?: ToastType
      duration?: number
    }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const newItem: ToastItem = {
        id,
        title,
        message,
        type,
        remainingMs: duration,
      }

      setToasts((prev) => {
        const next = [...prev, newItem]
        if (next.length > MAX_TOASTS) {
          // Bỏ phần tử cũ nhất nếu vượt quá 3 toast
          const removed = next.shift()
          if (removed) {
            const oldTimer = timersRef.current.get(removed.id)
            if (oldTimer) {
              clearTimeout(oldTimer.timeoutId)
              timersRef.current.delete(removed.id)
            }
          }
        }
        return next
      })

      // Đặt timer tự đóng nếu chuột không đang hover
      if (!isHoveredRef.current) {
        const timeoutId = window.setTimeout(() => {
          removeToast(id)
        }, duration)

        timersRef.current.set(id, {
          timeoutId,
          startTime: Date.now(),
          remainingMs: duration,
        })
      } else {
        timersRef.current.set(id, {
          timeoutId: 0,
          startTime: Date.now(),
          remainingMs: duration,
        })
      }
    },
    [removeToast]
  )

  // Tạm dừng timer khi rê chuột vào container
  const handleMouseEnter = useCallback(() => {
    isHoveredRef.current = true
    const now = Date.now()

    timersRef.current.forEach((val, id) => {
      clearTimeout(val.timeoutId)
      const elapsed = now - val.startTime
      const remaining = Math.max(val.remainingMs - elapsed, 1000)
      timersRef.current.set(id, {
        timeoutId: 0,
        startTime: now,
        remainingMs: remaining,
      })
    })
  }, [])

  // Tiếp tục đếm ngược khi rời chuột ra ngoài
  const handleMouseLeave = useCallback(() => {
    isHoveredRef.current = false
    const now = Date.now()

    timersRef.current.forEach((val, id) => {
      const timeoutId = window.setTimeout(() => {
        removeToast(id)
      }, val.remainingMs)

      timersRef.current.set(id, {
        timeoutId,
        startTime: now,
        remainingMs: val.remainingMs,
      })
    })
  }, [removeToast])

  // Tiện ích kích hoạt nhanh theo loại toast
  const success = useCallback(
    (title: string, message?: string) => showToast({ title, message, type: 'success' }),
    [showToast]
  )

  const error = useCallback(
    (title: string, message?: string) => showToast({ title, message, type: 'error' }),
    [showToast]
  )

  const info = useCallback(
    (title: string, message?: string) => showToast({ title, message, type: 'info' }),
    [showToast]
  )

  const xp = useCallback(
    (amount: number, message?: string) =>
      showToast({
        title: translateInstant('toast.xpTitle', { amount }),
        message: message || translateInstant('toast.xpDefaultReason'),
        type: 'xp',
      }),
    [showToast]
  )

  const levelUp = useCallback(
    (level: number) =>
      showToast({
        title: translateInstant('toast.levelUpTitle', { level }),
        message: translateInstant('toast.levelUpMsg', { level }),
        type: 'level-up',
        duration: 5000,
      }),
    [showToast]
  )

  const streak = useCallback(
    (days: number) =>
      showToast({
        title: translateInstant('toast.streakTitle', { days }),
        message: translateInstant('toast.streakMsg'),
        type: 'streak',
      }),
    [showToast]
  )

  // Nối với sự kiện codecampus:progress để tự động phát hiện Lên cấp / Tăng streak
  const previousStateRef = useRef(() => calculateProgression(getSolvedSlugs()))
  useEffect(() => {
    const handleProgressEvent = () => {
      const currentSlugs = getSolvedSlugs()
      const currentProgression = calculateProgression(currentSlugs)
      const prev = previousStateRef.current()

      if (currentProgression.level > prev.level) {
        levelUp(currentProgression.level)
      }
      if (currentProgression.streakDays > prev.streakDays) {
        streak(currentProgression.streakDays)
      }

      previousStateRef.current = () => currentProgression
    }

    window.addEventListener('codecampus:progress', handleProgressEvent)
    return () => window.removeEventListener('codecampus:progress', handleProgressEvent)
  }, [levelUp, streak])

  const contextValue = {
    showToast,
    success,
    error,
    info,
    xp,
    levelUp,
    streak,
    removeToast,
  }

  const getIconForType = (type: ToastType) => {
    switch (type) {
      case 'success':
        return '✓'
      case 'error':
        return '⚠'
      case 'xp':
        return '✨'
      case 'level-up':
        return '🏆'
      case 'streak':
        return '🔥'
      default:
        return 'ℹ'
    }
  }

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Vùng hiển thị Toast đạt chuẩn WAI-ARIA (role="status", aria-live="polite") */}
      <div
        className="toast-container"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div role="status" aria-live="polite" className="toast-live-region">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item toast-${t.type}`} role="alert">
              <span className="toast-icon" aria-hidden="true">
                {getIconForType(t.type)}
              </span>
              <div className="toast-content">
                <strong className="toast-title">{t.title}</strong>
                {t.message && <p className="toast-message">{t.message}</p>}
              </div>
              <button
                type="button"
                className="toast-close-btn"
                onClick={() => removeToast(t.id)}
                aria-label={translateInstant('toast.closeAria')}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return {
      showToast: () => {},
      success: () => {},
      error: () => {},
      info: () => {},
      xp: () => {},
      levelUp: () => {},
      streak: () => {},
      removeToast: () => {},
    }
  }
  return ctx
}
