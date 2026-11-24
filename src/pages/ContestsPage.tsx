import { memo, useEffect, useState } from 'react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Icon,
  SkeletonCard,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { contests, leaders } from '../data'
import { useFetch, useNow, usePageMeta } from '../hooks'
import { localize, useT } from '../i18n'
import { formatContestTime } from '../utils/format'
import { go } from '../utils/router'
import { getActiveUserScope } from '../utils/solvedSlugs'
import { safeGet, safeSet } from '../utils/storage'

const ContestHeroCountdown = memo(function ContestHeroCountdown() {
  const { t } = useT()
  const now = useNow(1000)
  const sec = 59 - now.getSeconds()
  const min = 59 - now.getMinutes()
  const liveCountdown = `01h ${String(min).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`
  return (
    <span className="contest-timer">
      {t('contests.liveRemaining', { time: liveCountdown })}
    </span>
  )
})

const ContestItemLiveBadge = memo(function ContestItemLiveBadge() {
  const { t } = useT()
  const now = useNow(1000)
  const sec = 59 - now.getSeconds()
  const min = 59 - now.getMinutes()
  const liveCountdown = `01h ${String(min).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`
  return <>{t('contests.livePill', { time: liveCountdown })}</>
})

export function ContestsPage() {
  const { t, locale, language } = useT()

  usePageMeta({
    title: t('contests.title'),
    description: t('contests.metaDesc'),
  })

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'PAST'>('ALL')
  const [userScope, setUserScope] = useState(() => getActiveUserScope())
  const contestStorageKey = `contest_regs:${userScope}`
  const [registeredIds, setRegisteredIds] = useState<string[]>(() => {
    return safeGet<string[]>(contestStorageKey, userScope === 'guest' ? ['weekly-arena-48'] : [])
  })

  // Đồng bộ đăng ký kỳ thi từ SQLite khi đã đăng nhập
  useEffect(() => {
    let active = true
    const syncProgress = () => {
      const scope = getActiveUserScope()
      setUserScope(scope)
      fetch('/api/progress', { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active) return
          if (json?.authenticated === true && Array.isArray(json.contestRegistrations)) {
            setRegisteredIds(json.contestRegistrations)
            safeSet(`contest_regs:${scope}`, json.contestRegistrations)
          } else {
            setRegisteredIds(
              safeGet<string[]>(`contest_regs:${scope}`, scope === 'guest' ? ['weekly-arena-48'] : [])
            )
          }
        })
        .catch(() => {
          // Offline fallback
        })
    }
    syncProgress()
    window.addEventListener('codecampus:auth', syncProgress)
    return () => {
      active = false
      window.removeEventListener('codecampus:auth', syncProgress)
    }
  }, [])

  // useFetch tích hợp tải bất đồng bộ có loading, error và retry
  const {
    data: fetchedContests,
    loading,
    error,
    retry,
  } = useFetch<typeof contests>(async () => {
    return contests
  }, [])

  const contestList = fetchedContests || contests

  useEffect(() => {
    safeSet(contestStorageKey, registeredIds)
  }, [contestStorageKey, registeredIds])

  const toggleRegister = async (id: string) => {
    setRegisteredIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
    try {
      const res = await fetch('/api/progress/contests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ contestId: id }),
      })
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.contestRegistrations)) {
          setRegisteredIds(json.contestRegistrations)
        }
      }
    } catch {
      // Giữ đồng bộ cục bộ nếu offline
    }
  }

  const liveContest = contestList[0] || contests[0]
  // Tránh lặp lại kỳ thi đang diễn ra đã hiển thị ở Hero Featured khi bộ lọc là ALL
  const visibleContests = contestList.filter(
    (c) =>
      (filterStatus === 'ALL' && c.id !== liveContest?.id) ||
      (filterStatus !== 'ALL' && c.status === filterStatus)
  )

  const isFiltered = filterStatus !== 'ALL'
  const resetFilters = () => setFilterStatus('ALL')

  const getStatusFilterLabel = (st: 'ALL' | 'LIVE' | 'UPCOMING' | 'PAST') => {
    switch (st) {
      case 'ALL':
        return t('contests.filterAll')
      case 'LIVE':
        return t('contests.filterLive')
      case 'UPCOMING':
        return t('contests.filterUpcoming')
      case 'PAST':
        return t('contests.filterPast')
    }
  }

  return (
    <>
      <Header />
      <main className="page judge-page contests-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('contests.eyebrow')}</span>
            <h1>{t('contests.heading')}</h1>
            <p>{t('contests.subtitle')}</p>
          </div>
          <div className="level-panel">
            <div>
              <b>{t('contests.arenaRating')}</b>
              <span>{t('contests.divisionBadge')}</span>
            </div>
            <i>
              <b style={{ width: '74%' }} />
            </i>
          </div>
        </div>

        {/* Featured 3D Live Tournament Hero Card */}
        <section className="contest-featured-3d">
          <div className="contest-trophy-3d" aria-hidden="true">
            <svg viewBox="0 0 220 200" className="trophy-svg">
              <polygon
                points="110,145 180,165 110,185 40,165"
                fill="var(--accent-soft)"
                stroke="var(--border)"
                strokeWidth="1"
              />
              <polygon
                points="40,165 110,185 110,198 40,178"
                fill="var(--panel)"
                stroke="var(--border)"
                strokeWidth="1"
              />
              <polygon
                points="180,165 110,185 110,198 180,178"
                fill="var(--bg)"
                stroke="var(--border)"
                strokeWidth="1"
              />
              <g className="float-3d">
                <polygon
                  points="110,22 166,48 152,118 110,148 68,118 54,48"
                  fill="var(--panel)"
                  stroke="var(--accent)"
                  strokeWidth="1.5"
                />
                <polygon
                  points="110,40 146,58 136,108 110,128 84,108 74,58"
                  fill="var(--accent-soft)"
                  stroke="var(--accent)"
                  strokeWidth="1"
                />
                <text
                  x="110"
                  y="92"
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="20"
                  fontWeight="700"
                  fontFamily="var(--font-serif)"
                >
                  #48
                </text>
              </g>
            </svg>
          </div>

          <div className="contest-featured-body">
            <div className="contest-status-row">
              <span className="live-pulse-badge">{t('contests.liveBannerBadge')}</span>
              <ContestHeroCountdown />
              <span className="xp">
                {t('contests.xpPrizePool', { xp: liveContest.xpReward })}
              </span>
            </div>
            <h2>{localize(liveContest.title, language)}</h2>
            <p>{localize(liveContest.subtitle, language)}</p>

            <div className="contest-problem-deck">
              {liveContest.problems.map((prob) => (
                <button
                  type="button"
                  key={prob.slug}
                  className="contest-prob-chip"
                  onClick={() => go(`/problems/${prob.slug}`)}
                >
                  <Badge difficulty={prob.difficulty} />
                  <b>{localize(prob.title, language)}</b>
                  <small>+{prob.xp} XP →</small>
                </button>
              ))}
            </div>

            <div className="contest-featured-actions">
              <Button onClick={() => go(`/problems/${liveContest.problems[0].slug}`)}>
                <Icon name="play" /> {t('contests.enterLiveArena')}
              </Button>
              <Button variant="secondary" onClick={() => toggleRegister(liveContest.id)}>
                {registeredIds.includes(liveContest.id)
                  ? t('contests.registeredWithCount')
                  : t('contests.registerForContest')}
              </Button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <div className="filters">
          <div className="segmented">
            {(['ALL', 'LIVE', 'UPCOMING', 'PAST'] as const).map((st) => (
              <button
                type="button"
                key={st}
                className={filterStatus === st ? 'active' : ''}
                onClick={() => setFilterStatus(st)}
              >
                {getStatusFilterLabel(st)}
              </button>
            ))}
          </div>
          {isFiltered && (
            <button
              type="button"
              className="tag tag-clickable"
              onClick={resetFilters}
              title={t('contests.clearFilterTitle')}
            >
              {t('contests.clearFilterBtn')}
            </button>
          )}
        </div>

        <div className="contest-layout-grid">
          {/* Contest Cards List */}
          <div className="contest-list">
            {error ? (
              <ErrorState
                title={t('contests.errorTitle')}
                error={error}
                onRetry={retry}
              />
            ) : loading ? (
              <div
                aria-busy="true"
                aria-label={t('contests.loadingAria')}
                style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
              >
                {Array.from({ length: 3 }).map((_, i) => (
                  <SkeletonCard key={i} lines={3} />
                ))}
              </div>
            ) : visibleContests.length === 0 ? (
              <EmptyState
                title={t('contests.emptyTitle')}
                message={t('contests.emptyMsg')}
                actionText={isFiltered ? t('problems.resetFilter') : undefined}
                onAction={isFiltered ? resetFilters : undefined}
              />
            ) : (
              visibleContests.map((c) => {
                const isReg = registeredIds.includes(c.id)
                return (
                  <article className="contest-card card-3d-hover" key={c.id}>
                    <div className="contest-card-top">
                      <span className={`contest-state state-${c.status.toLowerCase()}`}>
                        {c.status === 'LIVE' ? (
                          <ContestItemLiveBadge />
                        ) : c.startTime ? (
                          formatContestTime(c.startTime, locale)
                        ) : (
                          localize(c.startTimeText, language)
                        )}
                      </span>
                      <Badge difficulty={c.difficulty} />
                    </div>
                    <h3>{localize(c.title, language)}</h3>
                    <p>{localize(c.subtitle, language)}</p>
                    <div className="contest-meta-strip">
                      <span>⏱ {localize(c.duration, language)}</span>
                      <span>
                        {t('contests.warriorsCount', {
                          count: c.participants + (isReg ? 1 : 0),
                        })}
                      </span>
                      <span className="xp">+{c.xpReward} XP</span>
                    </div>
                    <div className="contest-card-foot">
                      {c.status !== 'PAST' ? (
                        <>
                          <Button
                            variant={isReg ? 'secondary' : 'primary'}
                            onClick={() => toggleRegister(c.id)}
                          >
                            {isReg ? t('contests.registeredCancel') : t('contests.register')}
                          </Button>
                          <Button
                            variant="primary"
                            onClick={() => go(`/problems/${c.problems[0].slug}`)}
                          >
                            {t('contests.startProblem1')}
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="secondary"
                          onClick={() => go(`/problems/${c.problems[0].slug}`)}
                        >
                          {t('contests.launchVirtual')}
                        </Button>
                      )}
                    </div>
                  </article>
                )
              })
            )}
          </div>

          {/* Live Arena Standings Sidebar */}
          <aside className="contest-sidebar">
            <div className="contest-standings-card">
              <div className="standings-head">
                <span className="eyebrow">{t('contests.standingsEyebrow')}</span>
                <h3>{t('contests.standingsTitle')}</h3>
              </div>
              <div className="standings-rows">
                {leaders.slice(0, 5).map((name, idx) => (
                  <div className="standing-row" key={name}>
                    <span className={`rank-medal r-${idx + 1}`}>#{idx + 1}</span>
                    <div className="standing-user">
                      <b>{name}</b>
                      <small>
                        {t('contests.standingsCleared', {
                          time: `00:${34 + idx * 7}:12`,
                        })}
                      </small>
                    </div>
                    <span className="xp">+{1500 - idx * 150} XP</span>
                  </div>
                ))}
              </div>
              <Button variant="secondary" onClick={() => go('/leaderboard')}>
                {t('contests.viewFullLeaderboard')}
              </Button>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  )
}
