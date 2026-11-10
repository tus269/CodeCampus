/**
 * src/components/common/ShortcutsModal.tsx
 * Hộp thoại bảng tra cứu phím tắt đạt chuẩn WAI-ARIA (role="dialog", aria-modal="true", Esc để đóng, focus trap).
 */

import { useEffect, useRef } from 'react'
import { useT } from '../../i18n'
import { getStoredShortcuts } from '../../utils/shortcuts'
import { go } from '../../utils/router'
import { Button } from './Button'

export interface ShortcutsModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const { t } = useT()
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const shortcuts = getStoredShortcuts()

  // Lưu lại focus ban đầu trước khi mở modal và khôi phục khi đóng
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null
      // Focus vào nút đóng hoặc phần tử đầu tiên
      const timer = setTimeout(() => {
        const closeBtn = modalRef.current?.querySelector<HTMLElement>('.modal-close-btn')
        closeBtn?.focus()
      }, 50)
      return () => clearTimeout(timer)
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus()
      previousFocusRef.current = null
    }
  }, [isOpen])

  // Lắng nghe phím Esc và giữ focus trap trong modal
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
        if (focusableElements.length === 0) return

        const firstElement = focusableElements[0]
        const lastElement = focusableElements[focusableElements.length - 1]

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault()
            lastElement.focus()
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault()
            firstElement.focus()
          }
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="shortcuts-modal-backdrop">
      <button
        type="button"
        className="shortcuts-modal-backdrop-btn"
        onClick={onClose}
        aria-label={t('common.shortcutsCloseAria')}
        tabIndex={-1}
      />
      <div
        className="shortcuts-modal-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        ref={modalRef}
      >
        <div className="shortcuts-modal-header">
          <div className="shortcuts-modal-title-wrap">
            <span className="eyebrow">{t('common.shortcutsEyebrow')}</span>
            <h2 id="shortcuts-modal-title">{t('common.shortcutsTitle')}</h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label={t('common.shortcutsCloseAria')}
            title={t('common.shortcutsCloseAria')}
          >
            ✕
          </button>
        </div>

        <div className="shortcuts-modal-body">
          <p className="shortcuts-description">
            {t('common.shortcutsDesc')}
          </p>

          <div className="shortcuts-grid">
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsRunLabel')}</span>
              <kbd className="shortcut-kbd">{shortcuts.run}</kbd>
            </div>
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsSubmitLabel')}</span>
              <kbd className="shortcut-kbd">{shortcuts.submit}</kbd>
            </div>
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsHelpLabel')}</span>
              <kbd className="shortcut-kbd">?</kbd>
            </div>
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsEscLabel')}</span>
              <kbd className="shortcut-kbd">Esc</kbd>
            </div>
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsTabSwitchLabel')}</span>
              <kbd className="shortcut-kbd">← / →</kbd>
            </div>
            <div className="shortcut-card">
              <span className="shortcut-label">{t('common.shortcutsSplitPaneLabel')}</span>
              <kbd className="shortcut-kbd">← / →</kbd>
            </div>
          </div>
        </div>

        <div className="shortcuts-modal-footer">
          <Button
            variant="secondary"
            onClick={() => {
              onClose()
              go('/settings')
            }}
          >
            {t('common.shortcutsEditSettings')}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {t('common.shortcutsGotIt')}
          </Button>
        </div>
      </div>
    </div>
  )
}
