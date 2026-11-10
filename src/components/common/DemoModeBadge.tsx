import { memo, useState } from 'react'
import { useT } from '../../i18n'

export interface DemoModeBadgeProps {
  variant?: 'banner' | 'pill'
  className?: string
}

export const DemoModeBadge = memo(function DemoModeBadge({
  variant = 'pill',
  className = '',
}: DemoModeBadgeProps) {
  const { t } = useT()
  const [showTooltip, setShowTooltip] = useState(false)

  const explanation = t('common.demoTooltipFull')

  if (variant === 'banner') {
    return (
      <div
        className={`demo-mode-banner ${className}`}
        role="region"
        aria-label={t('common.demoBannerAria')}
      >
        <div className="demo-banner-content">
          <span className="demo-banner-icon" aria-hidden="true">
            🧪
          </span>
          <div>
            <strong>{t('common.demoTitle')}</strong>
            <p>{t('common.demoBannerDesc')}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`demo-mode-pill-wrapper ${className}`}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onFocus={() => setShowTooltip(true)}
      onBlur={() => setShowTooltip(false)}
    >
      <button
        type="button"
        className="demo-mode-pill"
        aria-label={`${t('common.demoTitle')}: ${explanation}`}
        aria-expanded={showTooltip}
      >
        <span className="demo-dot" aria-hidden="true" />
        <span className="demo-pill-text">{t('common.demoTitle')}</span>
      </button>

      {showTooltip && (
        <div className="demo-tooltip" role="tooltip">
          <div className="demo-tooltip-title">{t('common.demoPillText')}</div>
          <p className="demo-tooltip-body">{explanation}</p>
        </div>
      )}
    </div>
  )
})
