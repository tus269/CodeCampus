import { useEffect } from 'react'
import { translateInstant } from '../i18n'
import { setNavigationGuard } from '../utils/router'

/**
 * Hook cảnh báo rời trang khi có thay đổi chưa nộp (dirty = true).
 * - Gắn sự kiện `beforeunload` của trình duyệt khi reload hoặc đóng tab.
 * - Chặn điều hướng nội bộ trong router.ts qua `go(...)` và hiển thị hộp thoại xác nhận.
 * - Không cảnh báo nếu chưa sửa hoặc đã nộp (dirty = false).
 */
export function useUnsavedChanges(
  dirty: boolean,
  message?: string
) {
  useEffect(() => {
    if (!dirty) {
      setNavigationGuard(null)
      return
    }

    const resolvedMessage = message || translateInstant('errors.unsavedDefault')

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = resolvedMessage
      return resolvedMessage
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    setNavigationGuard((_toPath: string) => {
      const confirmed = window.confirm(resolvedMessage)
      return confirmed
    })

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      setNavigationGuard(null)
    }
  }, [dirty, message])
}
