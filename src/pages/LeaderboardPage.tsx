import { useMemo, useState } from 'react'
import { EmptyState, ErrorState, Pagination, Skeleton } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { IS_DEMO } from '../data/config'
import { leaders } from '../data'
import { useFetch, usePageMeta } from '../hooks'
import { useT } from '../i18n'

export function LeaderboardPage() {
  const { t } = useT()

  usePageMeta({
    title: t('leaderboard.title'),
    description: t('leaderboard.metaDesc'),
  })

  const {
    data: fetchedLeaders,
    loading,
    error,
    retry,
  } = useFetch<string[]>(async () => {
    await new Promise((r) => setTimeout(r, 140))
    return leaders
  }, [])

  const leaderList = fetchedLeaders || leaders
  const PAGE_SIZE = 50
  const [page, setPage] = useState(1)

  const topThree = leaderList.length >= 3
    ? [
        { rank: 1, name: leaderList[0], xp: '5,120 XP', solved: 132, streak: '18d' },
        { rank: 2, name: leaderList[1], xp: '4,845 XP', solved: 124, streak: '16d' },
        { rank: 3, name: leaderList[2], xp: '4,570 XP', solved: 116, streak: '15d' },
      ]
    : []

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
                {t('leaderboard.yourRank')}{' '}
                {IS_DEMO && (
                  <small
                    className="mock-pill"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 'normal',
                      opacity: 0.85,
                      marginLeft: '0.25rem',
                    }}
                  >
                    ({t('leaderboard.mockTag')})
                  </small>
                )}
              </b>
              <span>{t('leaderboard.topPercent')}</span>
            </div>
            <i>
              <b style={{ width: '82%' }} />
            </i>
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
          />
        ) : (
          <>
            <div className="podium">
              {topThree.map((item) => (
                <div className={`pod p${item.rank}`} key={item.name}>
                  <small className="pod-rank">{t('leaderboard.rankBadge', { rank: item.rank })}</small>
                  <span>
                    {item.name
                      .split(' ')
                      .map((x) => x[0])
                      .join('')}
                  </span>
                  <b>{item.name}</b>
                  <small className="xp">{item.xp}</small>
                </div>
              ))}
            </div>

            <div className="ranking-wrapper table-card">
              <div className="ranking" role="table" aria-label={t('leaderboard.tableAria')}>
                {paginatedLeaders.map((n, i) => {
                  const globalRank = (page - 1) * PAGE_SIZE + i + 1
                  const solved = Math.max(12, 132 - (globalRank - 1) * 2)
                  const xp = Math.max(800, 5120 - (globalRank - 1) * 65)
                  const streak = Math.max(1, 18 - Math.floor((globalRank - 1) / 3))

                  return (
                    <div
                      key={n}
                      role="row"
                      tabIndex={0}
                      aria-label={t('leaderboard.rowAria', {
                        rank: globalRank,
                        name: n,
                        solved,
                        xp: xp.toLocaleString(),
                        streak,
                      })}
                      className="ranking-row"
                    >
                      <b>#{globalRank}</b>
                      <span className="avatar">
                        {n
                          .split(' ')
                          .map((x) => x[0])
                          .join('')}
                      </span>
                      <strong>{n}</strong>
                      <span>{t('leaderboard.solvedCount', { count: solved })}</span>
                      <span className="xp">{xp.toLocaleString()} XP</span>
                      <span>{t('leaderboard.streakCount', { days: streak })}</span>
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
