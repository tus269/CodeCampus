import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  HighlightedCode,
  Icon,
  Pagination,
  SkeletonTableRow,
  VerdictBadge,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { problems } from '../data'
import { useFetch, usePageMeta } from '../hooks'
import { localize, localizeRelativeTime, useT } from '../i18n'
import { SubmissionEntry, SubmissionVerdict } from '../types'
import { getSubmissions, go } from '../utils/router'

const VERDICT_FILTERS: ('All' | SubmissionVerdict)[] = [
  'All',
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Runtime Error',
  'Compile Error',
  'Pending',
  'Judging',
]

export function SubmissionsPage() {
  const { t, language } = useT()

  usePageMeta({
    title: t('submissions.title'),
    description: t('submissions.metaDesc'),
  })

  const {
    data: fetchedSubmissions,
    loading,
    error,
    retry,
    setData: setSubmissionsData,
  } = useFetch<SubmissionEntry[]>(async () => {
    try {
      const res = await fetch('/api/submissions', { credentials: 'same-origin' })
      if (res.ok) {
        const json = await res.json()
        if (json?.authenticated === true && Array.isArray(json.submissions)) {
          return json.submissions as SubmissionEntry[]
        }
      }
    } catch {
      // Fallback sang bộ nhớ cục bộ nếu offline
    }
    return getSubmissions()
  }, [])

  const submissions = fetchedSubmissions || []
  const [verdictFilter, setVerdictFilter] = useState<'All' | SubmissionVerdict>('All')
  const [langFilter, setLangFilter] = useState<string>('All')
  const [query, setQuery] = useState('')
  const [selectedSub, setSelectedSub] = useState<SubmissionEntry | null>(null)

  const getLocalizedProblemTitle = (sub: SubmissionEntry) => {
    const matched = problems.find((p) => p.slug === sub.problemSlug || p.id === sub.problemId)
    return matched ? localize(matched.title, language) : localize(sub.problemTitle, language)
  }

  useEffect(() => {
    if (!selectedSub && submissions.length > 0) {
      setSelectedSub(submissions[0])
    }
  }, [selectedSub, submissions])

  useEffect(() => {
    const sync = () => {
      const next = getSubmissions()
      setSubmissionsData(next)
      if (!selectedSub && next.length > 0) {
        setSelectedSub(next[0])
      }
    }
    window.addEventListener('codecampus:progress', sync)
    return () => window.removeEventListener('codecampus:progress', sync)
  }, [selectedSub, setSubmissionsData])

  const filtered = submissions.filter((s) => {
    const matchVerdict = verdictFilter === 'All' || s.verdict === verdictFilter
    const matchLang = langFilter === 'All' || s.language === langFilter
    const q = query.toLowerCase().trim()
    const matchedProb = problems.find((p) => p.slug === s.problemSlug || p.id === s.problemId)
    const titleVi = matchedProb
      ? localize(matchedProb.title, 'vi').toLowerCase()
      : localize(s.problemTitle, 'vi').toLowerCase()
    const titleEn = matchedProb
      ? localize(matchedProb.title, 'en').toLowerCase()
      : localize(s.problemTitle, 'en').toLowerCase()
    const matchQuery =
      !q ||
      titleVi.includes(q) ||
      titleEn.includes(q) ||
      s.id.toLowerCase().includes(q)
    return matchVerdict && matchLang && matchQuery
  })

  const resetFilters = () => {
    setVerdictFilter('All')
    setLangFilter('All')
    setQuery('')
  }

  const isFiltered = verdictFilter !== 'All' || langFilter !== 'All' || Boolean(query)
  const acCount = submissions.filter((s) => s.verdict === 'Accepted').length

  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [verdictFilter, langFilter, query])

  const paginatedSubmissions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  return (
    <>
      <Header />
      <main className="page judge-page submissions-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('submissions.eyebrow')}</span>
            <h1 className="academic-heading">{t('submissions.title')}</h1>
            <p>{t('submissions.subtitle')}</p>
          </div>
          <div className="academic-summary-box">
            <div>
              <span>{t('submissions.total')}</span>
              <b>{submissions.length}</b>
            </div>
            <div>
              <span>Accepted</span>
              <b>{acCount}</b>
            </div>
            <div>
              <span>{t('submissions.acceptanceRate')}</span>
              <b>{Math.round((acCount / Math.max(submissions.length, 1)) * 100)}%</b>
            </div>
          </div>
        </div>

        <div className="filters">
          <label className="searchbox">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('submissions.searchPlaceholder')}
            />
          </label>

          <div className="segmented" role="group" aria-label={t('submissions.filterVerdictAria')}>
            {VERDICT_FILTERS.map((v) => (
              <button
                type="button"
                key={v}
                className={verdictFilter === v ? 'active' : ''}
                onClick={() => setVerdictFilter(v)}
              >
                {v === 'All'
                  ? t('submissions.filterAll')
                  : v === 'Time Limit Exceeded'
                    ? 'TLE'
                    : v}
              </button>
            ))}
          </div>

          <div className="segmented" role="group" aria-label={t('submissions.filterLangAria')}>
            {['All', 'Python 3', 'C++17', 'JavaScript'].map((l) => (
              <button
                type="button"
                key={l}
                className={langFilter === l ? 'active' : ''}
                onClick={() => setLangFilter(l)}
              >
                {l === 'All' ? t('submissions.filterAll') : l}
              </button>
            ))}
          </div>

          {isFiltered && (
            <Button variant="ghost" onClick={resetFilters}>
              {t('submissions.clearFilterCount', { count: filtered.length })}
            </Button>
          )}
        </div>

        {error ? (
          <ErrorState
            title={t('submissions.errorTitle')}
            error={error}
            onRetry={retry}
          />
        ) : (
          <div className="submissions-split">
            <div className="table-card">
              {/* Desktop / Tablet Table View (>=640px) */}
              {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- A keyboard focus target is needed to scroll the table. */}
              <div className="table-responsive-wrapper overflow-x-auto hidden sm:block" role="region" aria-label={t('submissions.tableAria')} tabIndex={0}>
                <table
                  className="oj-table"
                  style={{ minWidth: '720px' }}
                  aria-label={t('submissions.tableAria')}
                >
                  <thead>
                    <tr>
                      <th>{t('submissions.colId')}</th>
                      <th>{t('submissions.colProblem')}</th>
                      <th>{t('submissions.colDifficulty')}</th>
                      <th>{t('submissions.colVerdict')}</th>
                      <th>{t('submissions.colLanguage')}</th>
                      <th>{t('submissions.colRuntime')}</th>
                      <th>{t('submissions.colMemory')}</th>
                      <th>{t('submissions.colSubmitted')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <SkeletonTableRow key={i} columns={8} />
                      ))
                    ) : filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ padding: '1rem 0' }}>
                          <EmptyState
                            title={
                              isFiltered
                                ? t('submissions.emptyFilterTitle')
                                : t('submissions.emptyHistoryTitle')
                            }
                            message={
                              isFiltered
                                ? t('submissions.emptyFilterMsg')
                                : t('submissions.emptyHistoryMsg')
                            }
                            actionText={isFiltered ? t('submissions.resetFilter') : undefined}
                            onAction={isFiltered ? resetFilters : undefined}
                          />
                        </td>
                      </tr>
                    ) : (
                      paginatedSubmissions.map((s) => {
                        const isSelected = selectedSub?.id === s.id
                        const localProblemTitle = getLocalizedProblemTitle(s)
                        return (
                          <tr
                            key={s.id}
                            tabIndex={0}
                            role="button"
                            aria-label={t('submissions.viewDetailAria', { id: s.id })}
                            className={isSelected ? 'row-selected' : ''}
                            onClick={() => setSelectedSub(s)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setSelectedSub(s)
                              }
                            }}
                          >
                            <td className="mono-cell">{s.id}</td>
                            <td>
                              <button
                                type="button"
                                className="table-title-link"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  go(`/problems/${s.problemSlug}`)
                                }}
                              >
                                #{String(s.problemId).padStart(2, '0')} · {localProblemTitle}
                              </button>
                            </td>
                            <td>
                              <Badge difficulty={s.difficulty} />
                            </td>
                            <td>
                              <VerdictBadge verdict={s.verdict} />
                            </td>
                            <td className="mono-cell">{s.language}</td>
                            <td className="mono-cell">{s.runtime}</td>
                            <td className="mono-cell">{s.memory}</td>
                            <td className="muted-cell">
                              {localizeRelativeTime(s.submittedAt, language)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (<640px) */}
              <div className="sm:hidden mobile-table-card-list">
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <article key={i} className="mobile-table-card">
                      <div
                        style={{
                          height: '1.2rem',
                          marginBottom: '0.5rem',
                          backgroundColor: 'var(--border)',
                        }}
                      />
                      <div
                        style={{
                          height: '0.9rem',
                          width: '60%',
                          backgroundColor: 'var(--border)',
                        }}
                      />
                    </article>
                  ))
                ) : filtered.length === 0 ? (
                  <EmptyState
                    title={
                      isFiltered
                        ? t('submissions.emptyFilterTitle')
                        : t('submissions.emptyHistoryTitle')
                    }
                    message={
                      isFiltered
                        ? t('submissions.emptyFilterMsg')
                        : t('submissions.emptyHistoryMsg')
                    }
                    actionText={isFiltered ? t('submissions.resetFilter') : undefined}
                    onAction={isFiltered ? resetFilters : undefined}
                  />
                ) : (
                  paginatedSubmissions.map((s) => {
                    const isSelected = selectedSub?.id === s.id
                    const localProblemTitle = getLocalizedProblemTitle(s)
                    return (
                      <div
                        key={s.id}
                        className={`mobile-table-card card-3d-hover ${isSelected ? 'row-selected' : ''}`}
                        tabIndex={0}
                        role="button"
                        aria-label={t('submissions.viewDetailAria', { id: s.id })}
                        onClick={() => setSelectedSub(s)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelectedSub(s)
                          }
                        }}
                      >
                        <div className="mobile-table-card-head">
                          <h3 className="mobile-table-card-title">
                            #{String(s.problemId).padStart(2, '0')} · {localProblemTitle}
                          </h3>
                          <VerdictBadge verdict={s.verdict} />
                        </div>
                        <div className="mobile-table-card-badges">
                          <Badge difficulty={s.difficulty} />
                          <span className="mono-cell text-xs">{s.language}</span>
                          <span className="mono-cell text-xs">{s.runtime}</span>
                          <span className="mono-cell text-xs">{s.memory}</span>
                        </div>
                        <div className="mobile-table-card-foot">
                          <small className="muted-cell">
                            {localizeRelativeTime(s.submittedAt, language)}
                          </small>
                          <span className="mono-cell text-xs">{s.id}</span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <Pagination
                currentPage={page}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel={t('submissions.itemLabel')}
              />
            </div>

            {selectedSub && (
              <aside className="submission-inspector">
                <div className="inspector-head">
                  <div>
                    <span className="eyebrow">
                      {t('submissions.snapshotEyebrow', { id: selectedSub.id })}
                    </span>
                    <h3>{getLocalizedProblemTitle(selectedSub)}</h3>
                  </div>
                  <VerdictBadge verdict={selectedSub.verdict} />
                </div>

                <div className="inspector-metrics">
                  <div>
                    <span>{t('submissions.testCasesPassed')}</span>
                    <b>{selectedSub.passedCases}</b>
                  </div>
                  <div>
                    <span>{t('submissions.colLanguage')}</span>
                    <b>{selectedSub.language}</b>
                  </div>
                  <div>
                    <span>{t('submissions.colRuntime')}</span>
                    <b>{selectedSub.runtime}</b>
                  </div>
                  <div>
                    <span>{t('submissions.colMemory')}</span>
                    <b>{selectedSub.memory}</b>
                  </div>
                </div>

                <div className="inspector-code-box">
                  <div className="inspector-code-bar">
                    <span>{t('submissions.submittedCodeTitle')}</span>
                    <span>{localizeRelativeTime(selectedSub.submittedAt, language)}</span>
                  </div>
                  <pre className="editor-highlight">
                    <HighlightedCode code={selectedSub.code} />
                  </pre>
                </div>

                <div className="inspector-actions">
                  <Button onClick={() => go(`/problems/${selectedSub.problemSlug}`)}>
                    {t('submissions.openInWorkspace')}
                  </Button>
                </div>
              </aside>
            )}
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
