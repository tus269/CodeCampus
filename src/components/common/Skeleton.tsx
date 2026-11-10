import { CSSProperties } from 'react'
import { useT } from '../../i18n'

export interface SkeletonProps {
  width?: string | number
  height?: string | number
  borderRadius?: string | number
  className?: string
  style?: CSSProperties
}

export function Skeleton({
  width = '100%',
  height = '1rem',
  borderRadius = 'var(--radius-sm)',
  className = '',
  style,
}: SkeletonProps) {
  return (
    <div
      className={`skeleton-box ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
      aria-hidden="true"
    />
  )
}

export function SkeletonText({
  lines = 3,
  className = '',
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={`skeleton-text-group ${className}`.trim()} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height="0.85rem"
          width={i === lines - 1 ? '65%' : '100%'}
          style={{ marginBottom: '0.45rem' }}
        />
      ))}
    </div>
  )
}

export function SkeletonCard({ className = '', lines = 2 }: { className?: string; lines?: number }) {
  return (
    <div className={`skeleton-card ${className}`.trim()} aria-hidden="true">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <Skeleton width="4.5rem" height="1.25rem" />
        <Skeleton width="3rem" height="1rem" />
      </div>
      <Skeleton width="70%" height="1.4rem" style={{ marginBottom: '0.65rem' }} />
      <SkeletonText lines={lines} />
      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '1rem' }}>
        <Skeleton width="3.5rem" height="1.3rem" />
        <Skeleton width="4rem" height="1.3rem" />
      </div>
      <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'space-between' }}>
        <Skeleton width="5rem" height="1rem" />
        <Skeleton width="5.5rem" height="1.8rem" />
      </div>
    </div>
  )
}

export function SkeletonTableRow({ columns = 6 }: { columns?: number }) {
  return (
    <tr className="skeleton-row" aria-hidden="true">
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} style={{ padding: '1rem' }}>
          <Skeleton
            width={i === 0 ? '5rem' : i === 1 ? '2.5rem' : i === 2 ? '80%' : '4rem'}
            height="1rem"
          />
        </td>
      ))}
    </tr>
  )
}

export function PageSkeleton() {
  const { t } = useT()
  return (
    <div className="page judge-page" aria-busy="true" aria-label={t('common.loadingAria')}>
      <div className="page-title" style={{ marginBottom: '1.75rem' }}>
        <div>
          <Skeleton width="12rem" height="0.85rem" style={{ marginBottom: '0.65rem' }} />
          <Skeleton width="22rem" height="2rem" style={{ marginBottom: '0.75rem' }} />
          <Skeleton width="34rem" height="1rem" />
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '1rem',
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  )
}
