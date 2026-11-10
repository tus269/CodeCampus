import { describe, expect, it } from 'vitest'
import {
  isTypingInNonEditor,
  matchesShortcut,
  normalizeKeyCombo,
  validateShortcuts,
} from '../../utils/shortcuts'

describe('shortcuts utils', () => {
  describe('normalizeKeyCombo', () => {
    it('normalizes case and separates modifiers with +', () => {
      expect(normalizeKeyCombo('ctrl + enter')).toBe('Ctrl+Enter')
      expect(normalizeKeyCombo('control+shift+enter')).toBe('Ctrl+Shift+Enter')
      expect(normalizeKeyCombo('meta+k')).toBe('Ctrl+K')
      expect(normalizeKeyCombo('cmd + alt + s')).toBe('Ctrl+Alt+S')
    })
  })

  describe('validateShortcuts', () => {
    it('validates identical combos and detects collision', () => {
      const res = validateShortcuts({ run: 'Ctrl+Enter', submit: 'Ctrl+Enter' })
      expect(res.valid).toBe(false)
      expect(res.error).toContain('trùng nhau')
    })

    it('accepts distinct valid shortcuts', () => {
      const res = validateShortcuts({ run: 'Ctrl+Enter', submit: 'Ctrl+Shift+Enter' })
      expect(res.valid).toBe(true)
      expect(res.error).toBeUndefined()
    })

    it('rejects empty shortcut strings', () => {
      const res = validateShortcuts({ run: '', submit: 'Ctrl+Shift+Enter' })
      expect(res.valid).toBe(false)
      expect(res.error).toContain('không được để trống')
    })
  })

  describe('matchesShortcut', () => {
    it('matches Ctrl+Enter correctly on Windows/Linux', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
      })
      expect(matchesShortcut(event, 'Ctrl+Enter')).toBe(true)
      expect(matchesShortcut(event, 'Ctrl+Shift+Enter')).toBe(false)
    })

    it('matches Ctrl+Shift+Enter', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        shiftKey: true,
      })
      expect(matchesShortcut(event, 'Ctrl+Shift+Enter')).toBe(true)
      expect(matchesShortcut(event, 'Ctrl+Enter')).toBe(false)
    })

    it('matches Cmd+Enter on macOS (metaKey)', () => {
      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        metaKey: true,
      })
      expect(matchesShortcut(event, 'Cmd+Enter')).toBe(true)
    })
  })

  describe('isTypingInNonEditor', () => {
    it('returns true when event target is an ordinary input or textarea', () => {
      const input = document.createElement('input')
      const event = { target: input } as unknown as KeyboardEvent
      expect(isTypingInNonEditor(event)).toBe(true)
    })

    it('returns false when event target is the code editor textarea', () => {
      const textarea = document.createElement('textarea')
      textarea.classList.add('editor-textarea')
      const event = { target: textarea } as unknown as KeyboardEvent
      expect(isTypingInNonEditor(event)).toBe(false)
    })

    it('returns false when event target is a button or body', () => {
      const btn = document.createElement('button')
      const event = { target: btn } as unknown as KeyboardEvent
      expect(isTypingInNonEditor(event)).toBe(false)
    })
  })
})
