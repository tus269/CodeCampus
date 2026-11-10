import { memo } from 'react'
import { useT } from '../../i18n'

export interface PaginationProps {
  currentPage: number
  totalItems: number
  pageSize?: number
  onPageChange: (page: number) => void
  itemLabel?: string
  className?: string
}

export const Pagination = memo(function Pagination({
  currentPage,
  totalItems,
  pageSize = 50,
  onPageChange,
  itemLabel,
  className = '',
}: PaginationProps) {
  const { t } = useT()
  const resolvedItemLabel = itemLabel ?? t('common.paginationItemDefault')
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))

  if (totalItems <= 0) {
    return null
  }

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems)

  // Tạo dải số trang hiển thị thông minh
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }

    const pages: (number | string)[] = []
    if (currentPage <= 4) {
      pages.push(1, 2, 3, 4, 5, '...', totalPages)
    } else if (currentPage >= totalPages - 3) {
      pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
    } else {
      pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages)
    }
    return pages
  }

  const pageNumbers = getPageNumbers()

  return (
    <nav
      role="navigation"
      aria-label={t('common.paginationAria')}
      className={`pagination-container ${className}`}
    >
      <div className="pagination-info" aria-live="polite">
        {t('common.paginationShowing', {
          start: `${startItem}`,
          end: `${endItem}`,
          total: `${totalItems}`,
          itemLabel: resolvedItemLabel,
        })}
        {totalPages > 1 && (
          <span className="pagination-subinfo">
            {' '}
            {t('common.paginationPageOf', { current: currentPage, total: totalPages })}
          </span>
        )}
      </div>

      {totalPages > 1 && (
        <div className="pagination-controls">
          <button
            type="button"
            className="pagination-btn pagination-prev"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label={t('common.paginationPrevAria')}
          >
            {t('common.paginationPrev')}
          </button>

          <div className="pagination-pages" role="group" aria-label={t('common.paginationPagesAria')}>
            {pageNumbers.map((p, idx) => {
              if (typeof p === 'string') {
                return (
                  <span key={`ellipsis-${idx}`} className="pagination-ellipsis" aria-hidden="true">
                    …
                  </span>
                )
              }

              const isCurrent = p === currentPage
              return (
                <button
                  type="button"
                  key={p}
                  className={`pagination-num ${isCurrent ? 'active' : ''}`}
                  onClick={() => onPageChange(p)}
                  aria-label={t('common.paginationPageAria', { page: p })}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {p}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="pagination-btn pagination-next"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label={t('common.paginationNextAria')}
          >
            {t('common.paginationNext')}
          </button>
        </div>
      )}
    </nav>
  )
})
