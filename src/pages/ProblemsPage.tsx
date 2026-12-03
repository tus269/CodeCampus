import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Pagination,
  SkeletonCard,
  SkeletonTableRow,
  VerdictBadge,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { problems } from '../data'
import { useFetch, usePageMeta } from '../hooks'
import { calculateProgression } from '../hooks/useProgression'
import { localize, localizeTopic, useT } from '../i18n'
import { Problem } from '../types'
import { filterProblems } from '../utils/filterProblems'
import { formatAcceptance } from '../utils/format'
import { getSolvedSlugs, getSubmissions, go } from '../utils/router'

function parseUrlFilters() {
  if (typeof window === 'undefined') {
    return {
      query: '',
      difficulty: 'All',
      topic: 'All Topics',
      status: 'All' as 'All' | 'Solved' | 'Unsolved',
      viewMode: 'cards' as 'cards' | 'table',
    }
  }

  const params = new URLSearchParams(window.location.search)
  const q = params.get('q') || ''

  const rawDiff = params.get('difficulty') || 'All'
  const validDiffs = ['Easy', 'Medium', 'Hard']
  const diff = validDiffs.includes(rawDiff) ? rawDiff : 'All'

  const rawStatus = params.get('status') || 'All'
  const validStatuses = ['Solved', 'Unsolved']
  const stat = (validStatuses.includes(rawStatus) ? rawStatus : 'All') as 'All' | 'Solved' | 'Unsolved'

  const rawTopic = params.get('tag') || params.get('topic') || 'All Topics'
  const allAvailableTags = new Set(problems.flatMap((p) => p.tags))
  const top = allAvailableTags.has(rawTopic) ? rawTopic : 'All Topics'

  const rawView = params.get('view') || 'cards'
  const view: 'cards' | 'table' = rawView === 'table' ? 'table' : 'cards'

  return { query: q, difficulty: diff, topic: top, status: stat, viewMode: view }
}

export function ProblemsPage() {
  const { t, language } = useT()

  usePageMeta({
    title: t('problems.title'),
    description: t('problems.metaDesc'),
  })

  const initialFilters = useMemo(() => parseUrlFilters(), [])
  const [query, setQuery] = useState(initialFilters.query)
  const [difficulty, setDifficulty] = useState(initialFilters.difficulty)
  const [topic, setTopic] = useState(initialFilters.topic)
  const [status, setStatus] = useState<'All' | 'Solved' | 'Unsolved'>(initialFilters.status)
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(initialFilters.viewMode)
  const [showAllTopics, setShowAllTopics] = useState(false)
  const [solvedSlugs, setSolvedSlugs] = useState<string[]>(() => getSolvedSlugs())
  const [submissions, setSubmissions] = useState(() => getSubmissions())

  // Đồng bộ bộ lọc lên URL query string bằng replaceState (debounce 300ms cho query)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typeof window === 'undefined') return

      const params = new URLSearchParams()
      if (difficulty !== 'All') params.set('difficulty', difficulty)
      if (status !== 'All') params.set('status', status)
      if (topic !== 'All Topics') params.set('tag', topic)
      if (query.trim()) params.set('q', query.trim())
      if (viewMode !== 'cards') params.set('view', viewMode)

      const qs = params.toString()
      const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      const currentFull = window.location.pathname + window.location.search

      if (currentFull !== newUrl) {
        window.history.replaceState(window.history.state, '', newUrl)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query, difficulty, topic, status, viewMode])

  // Lắng nghe popstate (Back/Forward) để cập nhật lại filter nếu URL thay đổi
  useEffect(() => {
    const onPop = () => {
      const f = parseUrlFilters()
      setQuery(f.query)
      setDifficulty(f.difficulty)
      setTopic(f.topic)
      setStatus(f.status)
      setViewMode(f.viewMode)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Tích hợp useFetch trả về { data, loading, error, retry }
  const {
    data: fetchedProblems,
    loading,
    error,
    retry,
  } = useFetch<Problem[]>(async () => {
    try {
      const res = await fetch('/api/problems', { credentials: 'same-origin' })
      if (res.ok) {
        const json = await res.json()
        const serverRows = Array.isArray(json?.problems)
          ? json.problems
          : Array.isArray(json?.data)
            ? json.data
            : []
        if (serverRows.length > 0) {
          const byId = new Map<number, Record<string, unknown>>(
            serverRows.map((row: Record<string, unknown>) => [Number(row.id), row])
          )
          // Giữ bản dịch song ngữ { vi, en } từ catalog và đồng bộ metadata (acceptance, xp) từ SQLite
          return problems.map((p) => {
            const dbRow = byId.get(p.id)
            if (!dbRow) return p
            return {
              ...p,
              acceptance: typeof dbRow.acceptance === 'number' ? dbRow.acceptance : null,
              xp: Number(dbRow.xp) || p.xp,
            }
          })
        }
      }
    } catch {
      // Tiếp tục dùng catalog cục bộ nếu offline
    }
    return problems
  }, [])

  const problemList = fetchedProblems || problems

  useEffect(() => {
    const onProgress = () => {
      setSolvedSlugs(getSolvedSlugs())
      setSubmissions(getSubmissions())
    }
    window.addEventListener('codecampus:progress', onProgress)
    return () => window.removeEventListener('codecampus:progress', onProgress)
  }, [])

  const topicsWithCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const p of problemList) {
      for (const tag of p.tags) {
        counts[tag] = (counts[tag] || 0) + 1
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [problemList])

  const filtered = useMemo(() => {
    return filterProblems(problemList, {
      query,
      difficulty,
      topic,
      status,
      solvedSlugs,
    })
  }, [problemList, query, difficulty, topic, status, solvedSlugs])

  const resetFilters = () => {
    setTopic('All Topics')
    setDifficulty('All')
    setStatus('All')
    setQuery('')
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams()
      if (viewMode !== 'cards') params.set('view', viewMode)
      const qs = params.toString()
      const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      window.history.replaceState(window.history.state, '', newUrl)
    }
  }

  const isFiltered = topic !== 'All Topics' || difficulty !== 'All' || status !== 'All' || Boolean(query)

  const TOP_TOPIC_LIMIT = 8
  const visibleTopics = useMemo(() => {
    if (showAllTopics || topicsWithCounts.length <= TOP_TOPIC_LIMIT) return topicsWithCounts
    const top = topicsWithCounts.slice(0, TOP_TOPIC_LIMIT)
    if (topic !== 'All Topics' && !top.some(([tag]) => tag === topic)) {
      const selected = topicsWithCounts.find(([tag]) => tag === topic)
      if (selected) return [...top.slice(0, TOP_TOPIC_LIMIT - 1), selected]
    }
    return top
  }, [topicsWithCounts, showAllTopics, topic])
  const hiddenTopicsCount = Math.max(0, topicsWithCounts.length - visibleTopics.length)

  const PAGE_SIZE = viewMode === 'cards' ? 18 : 25
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [query, difficulty, topic, status, viewMode])

  const paginatedProblems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])

  const { totalXp, level, xpIntoLevel, xpPerLevel } = calculateProgression(solvedSlugs)
  const pctInLevel = Math.min(100, Math.round((xpIntoLevel / xpPerLevel) * 100))

  const getStatusLabel = (s: 'All' | 'Solved' | 'Unsolved') => {
    if (s === 'All') return t('problems.statusAll')
    if (s === 'Solved') return t('problems.statusSolved')
    return t('problems.statusUnsolved')
  }

  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('problems.eyebrow')}</span>
            <h1>{t('problems.heading')}</h1>
            <p>{t('problems.subtitle')}</p>
          </div>
          <div className="level-panel">
            <div>
              <b>{t('problems.explorerLevel', { level })}</b>
              <span>
                {t('problems.explorerStats', {
                  xp: totalXp.toLocaleString(),
                  solved: solvedSlugs.length,
                  total: problems.length,
                })}
              </span>
            </div>
            <i>
              <b style={{ width: `${pctInLevel}%` }} />
            </i>
          </div>
        </div>

        {/* Topic Filter Pills Bar (Progressive disclosure: top 8 + expand toggle) */}
        <div className="topic-filter-bar" role="region" aria-label={t('problems.filterTopicAria')}>
          <button
            type="button"
            className={`topic-pill ${topic === 'All Topics' ? 'active' : ''}`}
            onClick={() => setTopic('All Topics')}
          >
            {t('problems.allTopics')} <span>{problems.length}</span>
          </button>
          {visibleTopics.map(([tagName, count]) => (
            <button
              type="button"
              key={tagName}
              className={`topic-pill ${topic === tagName ? 'active' : ''}`}
              onClick={() => setTopic(topic === tagName ? 'All Topics' : tagName)}
            >
              {localizeTopic(tagName, language)} <span>{count}</span>
            </button>
          ))}
          {topicsWithCounts.length > TOP_TOPIC_LIMIT && (
            <button
              type="button"
              className="topic-pill topic-pill-toggle"
              aria-expanded={showAllTopics}
              onClick={() => setShowAllTopics((prev) => !prev)}
            >
              {showAllTopics
                ? language === 'vi'
                  ? 'Thu gọn'
                  : 'Show less'
                : language === 'vi'
                  ? `+${hiddenTopicsCount} chủ đề`
                  : `+${hiddenTopicsCount} more`}
            </button>
          )}
        </div>

        <div className="filters">
          <label className="searchbox">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('problems.searchPlaceholder')}
            />
          </label>
          <div className="segmented">
            {['All', 'Easy', 'Medium', 'Hard'].map((x) => (
              <button
                type="button"
                className={difficulty === x ? 'active' : ''}
                onClick={() => setDifficulty(x)}
                key={x}
              >
                {x === 'All' ? t('problems.filterAll') : x}
              </button>
            ))}
          </div>
          <div className="segmented">
            {(['All', 'Solved', 'Unsolved'] as const).map((s) => (
              <button
                type="button"
                className={status === s ? 'active' : ''}
                onClick={() => setStatus(s)}
                key={s}
              >
                {getStatusLabel(s)}
              </button>
            ))}
          </div>
          <div className="segmented" aria-label={t('problems.viewLayoutAria')}>
            <button
              type="button"
              className={viewMode === 'cards' ? 'active' : ''}
              onClick={() => setViewMode('cards')}
            >
              {t('problems.viewCards')}
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => setViewMode('table')}
            >
              {t('problems.viewTable')}
            </button>
          </div>
          {isFiltered && (
            <Button variant="ghost" onClick={resetFilters}>
              {t('problems.resetFilter')} ({filtered.length})
            </Button>
          )}
        </div>

        {error ? (
          <ErrorState
            title={t('problems.errorTitle')}
            error={error}
            onRetry={retry}
          />
        ) : loading ? (
          viewMode === 'cards' ? (
            <div className="judge-problems" role="status" aria-busy="true" aria-label={t('problems.loadingAria')}>
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (
            <div className="table-card" aria-busy="true">
              <table className="oj-table" aria-label={t('problems.loadingAria')}>
                <thead>
                  <tr>
                    <th style={{ width: '9rem' }}>{t('problems.colStatus')}</th>
                    <th style={{ width: '4.5rem' }}>{t('problems.colId')}</th>
                    <th>{t('problems.colTitle')}</th>
                    <th>{t('problems.colTopics')}</th>
                    <th style={{ width: '7.5rem' }}>{t('problems.colDifficulty')}</th>
                    <th style={{ width: '6.5rem' }}>{t('problems.colAcceptance')}</th>
                    <th style={{ width: '6.5rem', textAlign: 'right' }}>{t('problems.colAction')}</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 6 }).map((_, i) => (
                    <SkeletonTableRow key={i} columns={7} />
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t('problems.emptyTitle')}
            message={isFiltered ? t('problems.emptyFilterMsg') : t('problems.emptyDbMsg')}
            actionText={isFiltered ? t('problems.resetFilter') : undefined}
            onAction={isFiltered ? resetFilters : undefined}
          />
        ) : viewMode === 'cards' ? (
          <>
            <div className="judge-problems">
              {paginatedProblems.map((p) => {
                const isSolved = solvedSlugs.includes(p.slug)
                const localTitle = localize(p.title, language)
                return (
                  <article className="judge-card card-3d-hover" key={p.id}>
                    <div className="judge-card-top">
                      <Badge difficulty={p.difficulty} />
                      <span className="xp">+{p.xp} XP</span>
                    </div>
                    <span className={isSolved ? 'quest-status solved' : 'quest-status'}>
                      {isSolved
                        ? '✓ Accepted'
                        : t('problems.questBadge', { id: String(p.id).padStart(2, '0') })}
                    </span>
                    <h2>
                      <button
                        type="button"
                        className="table-title-link"
                        onClick={() => go(`/problems/${p.slug}`)}
                      >
                        {localTitle}
                      </button>
                    </h2>
                    <div className="judge-tags">
                      {p.tags.slice(0, 2).map((tag) => {
                        const localTag = localizeTopic(tag, language)
                        return (
                          <button
                            type="button"
                            className={`tag tag-clickable ${topic === tag ? 'tag-selected' : ''}`}
                            key={tag}
                            onClick={(e) => {
                              e.stopPropagation()
                              setTopic(topic === tag ? 'All Topics' : tag)
                            }}
                            title={t('problems.filterByTopicTitle', { topic: localTag })}
                          >
                            {localTag}
                          </button>
                        )
                      })}
                    </div>
                    <div className="judge-card-foot">
                      <small>{t('problems.acceptanceRate', { rate: formatAcceptance(p.acceptance) })}</small>
                      <Button
                        variant={isSolved ? 'secondary' : 'primary'}
                        onClick={() => go(`/problems/${p.slug}`)}
                      >
                        {isSolved ? t('problems.actionPracticeAgain') : t('problems.actionSolve')}
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel={t('problems.itemLabel')}
              className="mt-6"
            />
          </>
        ) : (
          <div className="table-card">
            {/* Desktop / Tablet Table View (>=640px) */}
            <div className="table-responsive-wrapper overflow-x-auto hidden sm:block">
              <table
                className="oj-table"
                style={{ minWidth: '680px' }}
                aria-label={t('problems.tableAria')}
              >
                <thead>
                  <tr>
                    <th style={{ width: '9rem' }}>{t('problems.colStatus')}</th>
                    <th style={{ width: '4.5rem' }}>{t('problems.colId')}</th>
                    <th>{t('problems.colTitle')}</th>
                    <th>{t('problems.colTopics')}</th>
                    <th style={{ width: '7.5rem' }}>{t('problems.colDifficulty')}</th>
                    <th style={{ width: '6.5rem' }}>{t('problems.colAcceptance')}</th>
                    <th style={{ width: '6.5rem', textAlign: 'right' }}>{t('problems.colAction')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProblems.map((p) => {
                    const isSolved = solvedSlugs.includes(p.slug)
                    const lastFail = !isSolved
                      ? submissions.find(
                          (s) => s.problemSlug === p.slug && s.verdict !== 'Accepted'
                        )
                      : undefined
                    const localTitle = localize(p.title, language)

                    return (
                      <tr
                        key={p.id}
                        tabIndex={0}
                        role="button"
                        aria-label={t('problems.openProblemAria', {
                          id: String(p.id).padStart(2, '0'),
                          title: localTitle,
                        })}
                        onClick={() => go(`/problems/${p.slug}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            go(`/problems/${p.slug}`)
                          }
                        }}
                        className="problem-table-row"
                      >
                        <td>
                          {isSolved ? (
                            <VerdictBadge verdict="Accepted" />
                          ) : lastFail ? (
                            <VerdictBadge verdict={lastFail.verdict} />
                          ) : (
                            <span className="status-unsolved">{t('problems.unsolvedLabel')}</span>
                          )}
                        </td>
                        <td className="mono-cell">{String(p.id).padStart(2, '0')}</td>
                        <td>
                          <button
                            type="button"
                            className="table-title-link"
                            onClick={() => go(`/problems/${p.slug}`)}
                          >
                            {localTitle}
                          </button>
                        </td>
                        <td>
                          <div className="table-tags">
                            {p.tags.map((tag) => (
                              <button
                                type="button"
                                key={tag}
                                className={`tag ${topic === tag ? 'tag-selected' : ''}`}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setTopic(topic === tag ? 'All Topics' : tag)
                                }}
                              >
                                {localizeTopic(tag, language)}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td>
                          <Badge difficulty={p.difficulty} />
                        </td>
                        <td className="mono-cell">{formatAcceptance(p.acceptance)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <Button
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              go(`/problems/${p.slug}`)
                            }}
                          >
                            {isSolved ? t('problems.actionReview') : t('problems.actionSolve')}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (<640px): Cột quan trọng nhất đặt đầu (Tiêu đề, Độ khó, Trạng thái) */}
            <div className="sm:hidden mobile-table-card-list">
              {paginatedProblems.map((p) => {
                const isSolved = solvedSlugs.includes(p.slug)
                const lastFail = !isSolved
                  ? submissions.find(
                      (s) => s.problemSlug === p.slug && s.verdict !== 'Accepted'
                    )
                  : undefined
                const localTitle = localize(p.title, language)

                return (
                  <div
                    key={p.id}
                    className="mobile-table-card card-3d-hover"
                    tabIndex={0}
                    role="button"
                    aria-label={t('problems.openProblemAria', {
                      id: String(p.id).padStart(2, '0'),
                      title: localTitle,
                    })}
                    onClick={() => go(`/problems/${p.slug}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        go(`/problems/${p.slug}`)
                      }
                    }}
                  >
                    <div className="mobile-table-card-head">
                      <span className="mono-id">#{String(p.id).padStart(2, '0')}</span>
                      <h3 className="mobile-table-card-title">{localTitle}</h3>
                    </div>
                    <div className="mobile-table-card-badges">
                      <Badge difficulty={p.difficulty} />
                      {isSolved ? (
                        <VerdictBadge verdict="Accepted" />
                      ) : lastFail ? (
                        <VerdictBadge verdict={lastFail.verdict} />
                      ) : (
                        <span className="status-unsolved">{t('problems.unsolvedLabel')}</span>
                      )}
                      <span className="mono-cell text-xs">{formatAcceptance(p.acceptance)}</span>
                    </div>
                    <div className="mobile-table-card-tags">
                      {p.tags.map((tag) => (
                        <span key={tag} className="tag tag-sm">
                          #{localizeTopic(tag, language)}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel={t('problems.itemLabel')}
            />
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
