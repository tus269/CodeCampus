import { useMemo, useState } from 'react'
import { EmptyState, ErrorState, Pagination, Skeleton } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { useFetch, usePageMeta } from '../hooks'
import { useT } from '../i18n'
import { go } from '../utils/router'

interface LeaderboardEntry {
  rank: number
  id: string
  username: string
  displayName: string
  avatarInitials: string
  xp: number
  level: number
  solved: number
}

export function LeaderboardPage() {
  const { t } = useT()

  usePageMeta({
    title: t('leaderboard.title'),
    description: t('leaderboard.metaDesc'),
  })

  const {
    data: fetchedPayload,
    loading,
    error,
    retry,
  } = useFetch<{ entries: LeaderboardEntry[]; currentUserRank: number | null }>(async () => {
    // Real standings only: an unreachable server shows the error state, an empty board the empty state
    const res = await fetch('/api/leaderboard', { credentials: 'same-origin' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    return {
      entries: Array.isArray(json?.leaderboard) ? (json.leaderboard as LeaderboardEntry[]) : [],
      currentUserRank: typeof json?.currentUserRank === 'number' ? json.currentUserRank : null,
    }
  }, [])

  const leaderList = fetchedPayload?.entries || []
  const currentUserRank = fetchedPayload?.currentUserRank ?? null
  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)

  const topThree = leaderList.slice(0, 3).map((entry) => ({
    rank: entry.rank,
    name: entry.displayName,
    avatar: entry.avatarInitials,
    xp: `${entry.xp.toLocaleString()} XP`,
    solved: entry.solved,
  }))

  const paginatedLeaders = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return leaderList.slice(start, start + PAGE_SIZE)
  }, [leaderList, page])

  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('leaderboard.eyebrow')}</span>
            <h1>{t('leaderboard.title')}</h1>
            <p>{t('leaderboard.subtitle')}</p>
          </div>
          <div className="level-panel">
            <div>
              <b>
                {currentUserRank
                  ? t('leaderboard.yourRank', { rank: currentUserRank })
                  : t('leaderboard.noRank')}
              </b>
              <span>{t('leaderboard.playerCount', { count: leaderList.length })}</span>
            </div>
          </div>
        </div>

        {error ? (
          <ErrorState
            title={t('leaderboard.errorTitle')}
            error={error}
            onRetry={retry}
          />
        ) : loading ? (
          <div aria-busy="true" aria-label={t('leaderboard.loadingAria')}>
            <div className="podium">
              {[1, 2, 3].map((r) => (
                <div className="pod" key={r} style={{ padding: '1.5rem 1rem' }}>
                  <Skeleton width="4rem" height="0.8rem" style={{ marginBottom: '0.5rem' }} />
                  <Skeleton width="3rem" height="3rem" borderRadius="50%" style={{ marginBottom: '0.5rem' }} />
                  <Skeleton width="7rem" height="1.1rem" style={{ marginBottom: '0.35rem' }} />
                  <Skeleton width="4rem" height="0.8rem" />
                </div>
              ))}
            </div>
            <div className="ranking">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} style={{ padding: '0.85rem 1.25rem' }}>
                  <Skeleton width="2rem" height="1rem" />
                  <Skeleton width="2.25rem" height="2.25rem" borderRadius="var(--radius-sm)" />
                  <Skeleton width="8rem" height="1rem" />
                  <Skeleton width="5rem" height="1rem" />
                  <Skeleton width="4.5rem" height="1rem" />
                  <Skeleton width="6rem" height="1rem" />
                </div>
              ))}
            </div>
          </div>
        ) : leaderList.length === 0 ? (
          <EmptyState
            title={t('leaderboard.emptyTitle')}
            message={t('leaderboard.emptyMsg')}
            actionText={t('leaderboard.emptyAction')}
            onAction={() => go('/problems')}
          />
        ) : (
          <>
            <div className="podium">
              {topThree.map((item) => (
                <div className={`pod p${item.rank}`} key={`${item.rank}-${item.name}`}>
                  <small className="pod-rank">{t('leaderboard.rankBadge', { rank: item.rank })}</small>
                  <span>{item.avatar}</span>
                  <b>{item.name}</b>
                  <small className="xp">{item.xp}</small>
                </div>
              ))}
            </div>

            <div className="ranking-wrapper table-card">
              <div className="ranking" role="table" aria-label={t('leaderboard.tableAria')}>
                {paginatedLeaders.map((entry) => {
                  return (
                    <div
                      key={entry.id}
                      role="row"
                      tabIndex={0}
                      aria-label={t('leaderboard.rowAria', {
                        rank: entry.rank,
                        name: entry.displayName,
                        solved: entry.solved,
                        xp: entry.xp.toLocaleString(),
                      })}
                      className="ranking-row"
                    >
                      <b>#{entry.rank}</b>
                      <span className="avatar">{entry.avatarInitials}</span>
                      <strong>{entry.displayName}</strong>
                      <span>{t('leaderboard.solvedCount', { count: entry.solved })}</span>
                      <span className="xp">{entry.xp.toLocaleString()} XP</span>
                    </div>
                  )
                })}
              </div>

              <Pagination
                currentPage={page}
                totalItems={leaderList.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel={t('leaderboard.itemLabel')}
              />
            </div>
          </>
        )}
      </main>
      <Footer />
    </>
  )
}
