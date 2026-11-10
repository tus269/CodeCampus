import { ReactNode } from 'react'
import { useT } from '../../i18n'
import { Button } from './Button'

export interface EmptyStateProps {
  title?: string
  message?: string
  icon?: ReactNode
  actionText?: string
  onAction?: () => void
  className?: string
  children?: ReactNode
}

export function EmptyState({
  title,
  message,
  icon,
  actionText,
  onAction,
  className = '',
  children,
}: EmptyStateProps) {
  const { t } = useT()
  const resolvedTitle = title ?? t('common.emptyTitle')
  const resolvedMessage = message ?? t('common.emptyMessage')

  return (
    <div className={`empty-state-card ${className}`.trim()} role="status" aria-live="polite">
      <div className="empty-state-icon" aria-hidden="true">
        {icon || (
          <svg viewBox="0 0 48 48" className="empty-state-svg">
            <rect
              x="6"
              y="10"
              width="36"
              height="28"
              rx="4"
              fill="var(--bg)"
              stroke="var(--border)"
              strokeWidth="2"
            />
            <path
              d="M14 20h20M14 26h12"
              stroke="var(--text-muted)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="34" cy="32" r="7" fill="var(--panel)" stroke="var(--accent)" strokeWidth="2" />
            <path d="M39 37l4 4" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
      </div>

      <h3 className="empty-state-title">{resolvedTitle}</h3>
      <p className="empty-state-message">{resolvedMessage}</p>

      {actionText && onAction && (
        <div className="empty-state-actions">
          <Button variant="primary" onClick={onAction}>
            {actionText}
          </Button>
        </div>
      )}

      {children}
    </div>
  )
}
