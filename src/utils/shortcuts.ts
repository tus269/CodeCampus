/**
 * src/utils/shortcuts.ts
 * Quản lý cấu hình phím tắt toàn hệ thống CodeCampus.
 * Hỗ trợ lưu trữ cấu hình tùy chỉnh, chuẩn hóa phím bấm và kiểm tra trùng lặp.
 */

import { translateInstant } from '../i18n'
import { safeGet, safeSet } from './storage'

export interface AppShortcuts {
  run: string
  submit: string
}

export const DEFAULT_SHORTCUTS: AppShortcuts = {
  run: 'Ctrl+Enter',
  submit: 'Ctrl+Shift+Enter',
}

const SHORTCUTS_STORAGE_KEY = 'shortcuts'

/**
 * Lấy cấu hình phím tắt từ bộ nhớ an toàn
 */
export function getStoredShortcuts(): AppShortcuts {
  const saved = safeGet<AppShortcuts>(SHORTCUTS_STORAGE_KEY, DEFAULT_SHORTCUTS)
  return {
    run: saved?.run || DEFAULT_SHORTCUTS.run,
    submit: saved?.submit || DEFAULT_SHORTCUTS.submit,
  }
}

/**
 * Lưu cấu hình phím tắt
 */
export function saveShortcuts(shortcuts: AppShortcuts): void {
  safeSet(SHORTCUTS_STORAGE_KEY, shortcuts)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('codecampus:shortcuts_changed', { detail: shortcuts }))
  }
}

/**
 * Kiểm tra xem phím có bị trùng lặp hay không
 */
export function validateShortcuts(shortcuts: AppShortcuts): { valid: boolean; error?: string } {
  const runNorm = normalizeKeyCombo(shortcuts.run)
  const submitNorm = normalizeKeyCombo(shortcuts.submit)

  if (!runNorm) {
    return { valid: false, error: translateInstant('errors.shortcutRunEmpty') }
  }
  if (!submitNorm) {
    return { valid: false, error: translateInstant('errors.shortcutSubmitEmpty') }
  }
  if (runNorm === submitNorm) {
    return { valid: false, error: translateInstant('errors.shortcutDuplicate') }
  }

  return { valid: true }
}

/**
 * Chuẩn hóa chuỗi phím tắt thành định dạng so sánh nhất quán
 * Ví dụ: "control + enter" -> "Ctrl+Enter"
 */
export function normalizeKeyCombo(combo: string): string {
  if (!combo) return ''
  const parts = combo.split('+').map((p) => p.trim().toLowerCase())
  const hasCtrl = parts.includes('ctrl') || parts.includes('control')
  const hasCmd = parts.includes('cmd') || parts.includes('meta') || parts.includes('command')
  const hasShift = parts.includes('shift')
  const hasAlt = parts.includes('alt') || parts.includes('option')

  // Tìm phím chính (không phải modifier)
  const mainKey = parts.find(
    (p) => !['ctrl', 'control', 'cmd', 'meta', 'command', 'shift', 'alt', 'option'].includes(p)
  )

  if (!mainKey) return ''

  const result: string[] = []
  if (hasCtrl || hasCmd) result.push('Ctrl')
  if (hasAlt) result.push('Alt')
  if (hasShift) result.push('Shift')

  const capitalizedMainKey =
    mainKey.length === 1 ? mainKey.toUpperCase() : mainKey.charAt(0).toUpperCase() + mainKey.slice(1)
  result.push(capitalizedMainKey)

  return result.join('+')
}

/**
 * Trích xuất tổ hợp phím từ sự kiện KeyboardEvent
 */
export function eventToKeyCombo(e: KeyboardEvent): string {
  const parts: string[] = []
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')

  const key = e.key
  // Bỏ qua nếu người dùng chỉ mới bấm phím bổ trợ
  if (['Control', 'Meta', 'Alt', 'Shift'].includes(key)) {
    return parts.join('+')
  }

  const main = key.length === 1 ? key.toUpperCase() : key
  parts.push(main)
  return parts.join('+')
}

/**
 * Kiểm tra xem sự kiện bàn phím có khớp với tổ hợp phím đã cấu hình không
 */
export function matchesShortcut(e: KeyboardEvent, shortcutCombo: string): boolean {
  const eventCombo = eventToKeyCombo(e)
  return normalizeKeyCombo(eventCombo) === normalizeKeyCombo(shortcutCombo)
}

/**
 * Kiểm tra xem người dùng có đang gõ trong ô nhập liệu thông thường không
 * (Trừ trình soạn thảo mã nguồn code editor có class .editor-textarea)
 */
export function isTypingInNonEditor(e: KeyboardEvent): boolean {
  const target = e.target as HTMLElement | null
  if (!target) return false

  const tagName = target.tagName
  if (tagName === 'INPUT' || tagName === 'SELECT') {
    return true
  }

  if (target.isContentEditable) {
    return true
  }

  if (tagName === 'TEXTAREA') {
    // Nếu là ô textarea của CodeEditor thì KHÔNG tính là non-editor
    if (target.classList.contains('editor-textarea')) {
      return false
    }
    return true
  }

  return false
}
