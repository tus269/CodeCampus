/**
 * src/hooks/useHotkeys.ts
 * Hook xử lý phím tắt toàn hệ thống:
 * - Mở hộp thoại phím tắt khi nhấn phím '?' (không bắt khi đang gõ trong input/textarea không phải editor).
 * - Bắt phím Run/Submit khi ở trong trang Workspace.
 */

import { useEffect, useState } from 'react'
import {
  getStoredShortcuts,
  isTypingInNonEditor,
  matchesShortcut,
} from '../utils/shortcuts'

export interface HotkeysOptions {
  onRun?: () => void
  onSubmit?: () => void
  disabled?: boolean
}

export function useHotkeys(options: HotkeysOptions = {}) {
  const { onRun, onSubmit, disabled = false } = options
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [shortcuts, setShortcuts] = useState(() => getStoredShortcuts())

  // Cập nhật khi phím tắt thay đổi từ Settings
  useEffect(() => {
    const handleShortcutsChanged = (e: Event) => {
      const customEvent = e as CustomEvent
      if (customEvent.detail) {
        setShortcuts(customEvent.detail)
      } else {
        setShortcuts(getStoredShortcuts())
      }
    }

    window.addEventListener('codecampus:shortcuts_changed', handleShortcutsChanged)
    return () => window.removeEventListener('codecampus:shortcuts_changed', handleShortcutsChanged)
  }, [])

  useEffect(() => {
    if (disabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Phím '?' mở bảng trợ giúp phím tắt (chỉ kích hoạt khi không gõ trong input/select/textarea thông thường)
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!isTypingInNonEditor(e)) {
          // Ngăn ký tự '?' lọt vào ô nếu đang focus ngoài editor
          e.preventDefault()
          setIsHelpOpen((prev) => !prev)
          return
        }
      }

      // 2. Phím Run
      if (onRun && matchesShortcut(e, shortcuts.run)) {
        e.preventDefault()
        onRun()
        return
      }

      // 3. Phím Submit
      if (onSubmit && matchesShortcut(e, shortcuts.submit)) {
        e.preventDefault()
        onSubmit()
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [disabled, onRun, onSubmit, shortcuts])

  return {
    isHelpOpen,
    openHelp: () => setIsHelpOpen(true),
    closeHelp: () => setIsHelpOpen(false),
    shortcuts,
  }
}
