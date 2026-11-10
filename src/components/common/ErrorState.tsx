import { ReactNode } from 'react'
import { useT } from '../../i18n'
import { Button } from './Button'

export interface ErrorStateProps {
  title?: string
  message?: string
  error?: Error | string | null
  onRetry?: () => void
  actionText?: string
  className?: string
  children?: ReactNode
}

export function ErrorState({
  title,
  message,
  error,
  onRetry,
  actionText,
  className = '',
  children,
}: ErrorStateProps) {
  const { t } = useT()
  const resolvedTitle = title ?? t('common.errorTitle')
  const resolvedMessage = message ?? t('common.errorMessage')
  const resolvedActionText = actionText ?? t('common.retry')
  const errorDetails = error ? (error instanceof Error ? error.message : String(error)) : null

  return (
    <div className={`error-state-card ${className}`.trim()} role="alert">
      <div className="error-state-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48" className="error-state-svg">
          <circle cx="24" cy="24" r="20" fill="var(--bg)" stroke="var(--status-wa)" strokeWidth="2" />
          <path
            d="M24 14v12"
            stroke="var(--status-wa)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="24" cy="33" r="2" fill="var(--status-wa)" />
        </svg>
      </div>

      <h3 className="error-state-title">{resolvedTitle}</h3>
      <p className="error-state-message">{resolvedMessage}</p>

      {errorDetails && (
        <pre className="error-state-detail">
          <code>{errorDetails}</code>
        </pre>
      )}

      {onRetry && (
        <div className="error-state-actions">
          <Button variant="primary" onClick={onRetry}>
            <span aria-hidden="true">↻</span> {resolvedActionText}
          </Button>
        </div>
      )}

      {children}
    </div>
  )
}
