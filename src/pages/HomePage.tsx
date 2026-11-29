import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Icon,
  Nibi,
  RegionArt3D,
  RegionArtType,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { getDailyProblem, learnTracks, problems } from '../data'
import { useNow, usePageMeta } from '../hooks'
import { localize, localizeTopic, LocalizedText, useT } from '../i18n'
import { Difficulty } from '../types'
import { formatDate } from '../utils/format'
import { getActiveUserScope } from '../utils/solvedSlugs'
import { getSolvedSlugs, go } from '../utils/router'
import { safeGet } from '../utils/storage'

const adventureRegions: {
  key: RegionArtType
  name: LocalizedText
  category: 'Foundations' | 'Data Structures' | 'Algorithms'
  topic: LocalizedText
  diff: Difficulty
  slug: string
}[] = [
  {
    key: 'valley',
    name: {
      vi: 'Nhập môn Python & Tư duy Nền tảng',
      en: 'The Legend of Python & Foundations',
    },
    category: 'Foundations',
    topic: {
      vi: 'Làm chủ biến, cấu trúc rẽ nhánh, vòng lặp và hàm tại Thung lũng Khởi đầu.',
      en: 'Master variables, control flow, loops, and functions in Beginner Valley.',
    },
    diff: 'Easy',
    slug: 'programming-fundamentals',
  },
  {
    key: 'coast',
    name: {
      vi: 'Mảng, Chuỗi ký tự & Hai con trỏ',
      en: 'Arrays, Strings & Two Pointers',
    },
    category: 'Data Structures',
    topic: {
      vi: 'Chinh phục vùng nhớ liên tiếp, kỹ thuật cửa sổ trượt và bảng băm O(1).',
      en: 'Conquer contiguous memory blocks, sliding windows, and hash maps.',
    },
    diff: 'Easy',
    slug: 'arrays-&-strings',
  },
  {
    key: 'stacks',
    name: {
      vi: 'Ngăn xếp, Hàng đợi & Cổng đơn điệu',
      en: 'Stacks, Queues & Monotonic Gates',
    },
    category: 'Data Structures',
    topic: {
      vi: 'Điều khiển cấu trúc LIFO, bộ phân tích dấu ngoặc và hàng đợi ưu tiên.',
      en: 'Command LIFO towers, bracket parsers, and priority battle queues.',
    },
    diff: 'Medium',
    slug: 'stacks-&-queues',
  },
  {
    key: 'peaks',
    name: {
      vi: 'Sắp xếp, Tìm kiếm & Chia để trị',
      en: 'Sorting, Searching & Divide',
    },
    category: 'Algorithms',
    topic: {
      vi: 'Thu hẹp nửa không gian tìm kiếm với Binary Search O(log n) và quét khoảng.',
      en: 'Cut search spaces in half with O(log n) binary search and interval sweeps.',
    },
    diff: 'Medium',
    slug: 'sorting-&-searching',
  },
  {
    key: 'grove',
    name: {
      vi: 'Cây nhị phân, Đồ thị & Duyệt BFS/DFS',
      en: 'Trees, Graphs & BFS Expeditions',
    },
    category: 'Data Structures',
    topic: {
      vi: 'Khám phá cây nhị phân, lưới đảo liên thông và mạng lưới đỉnh - cạnh.',
      en: 'Traverse binary trees, island grids, and connected node networks.',
    },
    diff: 'Medium',
    slug: 'trees-&-graphs',
  },
  {
    key: 'ruins',
    name: {
      vi: 'Quy hoạch động & Ghi nhớ trạng thái',
      en: 'Dynamic Programming & Memoization',
    },
    category: 'Algorithms',
    topic: {
      vi: 'Giải mã công thức chuyển trạng thái, thuật toán Kadane và bảng quy hoạch tối ưu.',
      en: 'Unlock state transitions, Kadane’s momentum, and optimal DP tables.',
    },
    diff: 'Hard',
    slug: 'dynamic-programming',
  },
]

const COURSE_TABS = ['Popular', 'Foundations', 'Data Structures', 'Algorithms'] as const

export function HomePage() {
  const { t, locale, language } = useT()

  usePageMeta({
    title: t('home.heroTitle'),
    description: t('home.heroSub'),
  })

  const now = useNow(30000)
  const [courseTab, setCourseTab] = useState<(typeof COURSE_TABS)[number]>('Popular')
  const [solvedSlugs, setSolvedSlugs] = useState<string[]>(() => getSolvedSlugs())

  useEffect(() => {
    const sync = () => setSolvedSlugs(getSolvedSlugs())
    addEventListener('codecampus:progress', sync)
    return () => removeEventListener('codecampus:progress', sync)
  }, [])

  // Lessons this visitor actually completed (server copy for signed-in users, kept in storage by LearnPage)
  const [completedLessons, setCompletedLessons] = useState<string[]>(() =>
    safeGet<string[]>(`learn_completed:${getActiveUserScope()}`, [])
  )
  useEffect(() => {
    let active = true
    const sync = () => {
      const scope = getActiveUserScope()
      setCompletedLessons(safeGet<string[]>(`learn_completed:${scope}`, []))
      if (scope === 'guest') return
      fetch('/api/progress', { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (active && Array.isArray(json?.completedLessons)) setCompletedLessons(json.completedLessons)
        })
        .catch(() => {})
    }
    sync()
    addEventListener('codecampus:auth', sync)
    return () => {
      active = false
      removeEventListener('codecampus:auth', sync)
    }
  }, [])

  /** Real lesson count and completion % for a learning track. */
  const trackStats = (slug: string) => {
    const track = learnTracks.find((tr) => tr.slug === slug)
    const lessonIds = track ? track.chapters.flatMap((ch) => ch.lessons.map((l) => l.id)) : []
    const done = lessonIds.filter((id) => completedLessons.includes(id)).length
    return {
      lessons: lessonIds.length,
      progress: lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0,
    }
  }

  const handleCourseTabKeyDown = (
    e: React.KeyboardEvent,
    currentTab: (typeof COURSE_TABS)[number]
  ) => {
    const idx = COURSE_TABS.indexOf(currentTab)
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = COURSE_TABS[(idx + 1) % COURSE_TABS.length]
      setCourseTab(next)
      document.getElementById(`tab-course-${next.replace(/\s+/g, '-').toLowerCase()}`)?.focus()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const prev = COURSE_TABS[(idx - 1 + COURSE_TABS.length) % COURSE_TABS.length]
      setCourseTab(prev)
      document.getElementById(`tab-course-${prev.replace(/\s+/g, '-').toLowerCase()}`)?.focus()
    }
  }

  const getCourseTabLabel = (tab: (typeof COURSE_TABS)[number]) => {
    switch (tab) {
      case 'Popular':
        return t('home.tabPopular')
      case 'Foundations':
        return t('home.tabFoundations')
      case 'Data Structures':
        return t('home.tabDataStructures')
      case 'Algorithms':
        return t('home.tabAlgorithms')
    }
  }

  // Hiển thị tối đa 3 lộ trình nổi bật ở tab Popular để giữ khoảng thở thị giác
  const visibleRegions =
    courseTab === 'Popular'
      ? adventureRegions.slice(0, 3)
      : adventureRegions.filter((r) => r.category === courseTab)

  const dailyProblem = getDailyProblem(now)

  return (
    <>
      <Header />
      <main id="main-content" className="codedex-home">
        {/* 1. Full-Bleed Landscape Hero */}
        <section className="cdx-landscape-hero">
          <picture className="cdx-hero-bg-picture">
            <source
              media="(prefers-reduced-motion: reduce)"
              srcSet="/landscape_navy_ivory-1600.webp"
              type="image/webp"
            />
            <source srcSet="/homepage_navy_ivory_animated.webp" type="image/webp" />
            <img
              src="/landscape_navy_ivory-1600.webp"
              alt={t('home.heroAlt')}
              fetchPriority="high"
              loading="eager"
              width={448}
              height={256}
              className="cdx-hero-bg-img"
            />
          </picture>
          <div className="cdx-hero-overlay" />
          <div className="cdx-hero-center">
            <span className="cdx-start-your">{t('home.heroEyebrowPill')}</span>
            <h1 className="coding-adventure-title">
              <span className="gold-word">{t('home.heroMainLine1')}</span>
              <span className="gold-word">{t('home.heroMainLine2')}</span>
            </h1>
            <p className="cdx-hero-subtitle">
              {t('home.heroTaglinePrefix')}
              <b>{t('home.heroTaglineHighlight')}</b>.
            </p>
            <div className="cdx-hero-cta-row">
              <Button variant="primary" onClick={() => go('/learn/programming-fundamentals')}>
                <Icon name="play" /> {t('home.heroGetStarted')}
              </Button>
              <Button variant="secondary" onClick={() => go('/problems')}>
                {t('home.heroExploreBank')}
              </Button>
            </div>
          </div>
        </section>

        {/* 2. Course Catalog */}
        <section className="section cdx-dark-section">
          <div className="cdx-section-center">
            <h2>{t('home.realmsTitle')}</h2>
            <p>{t('home.realmsDesc')}</p>
            <div
              className="cdx-course-tabs"
              role="tablist"
              aria-label={t('home.courseTabsAria')}
            >
              {COURSE_TABS.map((tab) => {
                const tabKey = tab.replace(/\s+/g, '-').toLowerCase()
                return (
                  <button
                    type="button"
                    key={tab}
                    role="tab"
                    id={`tab-course-${tabKey}`}
                    aria-selected={courseTab === tab}
                    aria-controls={`panel-course-${tabKey}`}
                    tabIndex={courseTab === tab ? 0 : -1}
                    className={courseTab === tab ? 'active' : ''}
                    onClick={() => setCourseTab(tab)}
                    onKeyDown={(e) => handleCourseTabKeyDown(e, tab)}
                  >
                    {getCourseTabLabel(tab)}
                  </button>
                )
              })}
            </div>
          </div>

          <div
            className="region-grid cdx-course-grid"
            role="tabpanel"
            id={`panel-course-${courseTab.replace(/\s+/g, '-').toLowerCase()}`}
            aria-labelledby={`tab-course-${courseTab.replace(/\s+/g, '-').toLowerCase()}`}
          >
            {visibleRegions.map((r, i) => (
              <article
                className={`region-card cdx-course-card card-3d-hover ${r.key}`}
                key={r.key}
              >
                <RegionArt3D type={r.key} index={i} />
                <div className="cdx-course-body">
                  <div className="cdx-course-meta">
                    <Badge difficulty={r.diff} />
                    <span>{t('home.lessonCount', { count: trackStats(r.slug).lessons })}</span>
                  </div>
                  <h3>
                    <button
                      type="button"
                      className="table-title-link"
                      onClick={() => go(`/learn/${r.slug}`)}
                    >
                      {localize(r.name, language)}
                    </button>
                  </h3>
                  <p>{localize(r.topic, language)}</p>
                  <div className="cdx-course-progress">
                    <div className="cdx-progress-track">
                      <i style={{ width: `${trackStats(r.slug).progress}%` }} />
                    </div>
                  </div>
                  <div className="region-foot">
                    <b>{t('home.courseCleared', { progress: trackStats(r.slug).progress })}</b>
                    <button
                      type="button"
                      className="cdx-start-link"
                      onClick={() => go(`/learn/${r.slug}`)}
                    >
                      {t('home.startCourse')}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="cdx-catalog-foot">
            <Button variant="secondary" onClick={() => go('/learn')}>
              {t('home.exploreAllRoadmaps')}
            </Button>
          </div>
        </section>

        {/* 3. Featured Problems & Daily Challenge */}
        <section className="section cdx-dark-section">
          <div className="section-head">
            <div>
              <h2>{t('home.boardTitle')}</h2>
              <p>{t('home.boardDesc')}</p>
            </div>
            <Button variant="secondary" onClick={() => go('/problems')}>
              {t('home.viewAllQuests', { count: problems.length })}
            </Button>
          </div>
          <div className="problem-cards">
            {problems.slice(1, 5).map((p) => {
              const isSolved = solvedSlugs.includes(p.slug)
              return (
                <article
                  className="problem-card cdx-prob-card card-3d-hover"
                  key={p.id}
                >
                  <div className="prob-card-top">
                    <Badge difficulty={p.difficulty} />
                    <span className="xp">
                      {isSolved ? t('home.solvedBadgePrefix') : ''}+{p.xp} XP
                    </span>
                  </div>
                  <h3>
                    <button
                      type="button"
                      className="table-title-link"
                      onClick={() => go(`/problems/${p.slug}`)}
                    >
                      {localize(p.title, language)}
                    </button>
                  </h3>
                  <p>{p.tags.slice(0, 2).map((tag) => localizeTopic(tag, language)).join(' · ')}</p>
                  <Button
                    variant={isSolved ? 'secondary' : 'primary'}
                    onClick={() => go(`/problems/${p.slug}`)}
                  >
                    {isSolved ? t('home.practiceAgain') : t('home.solveQuest')}
                  </Button>
                </article>
              )
            })}
          </div>

          {/* Daily Challenge Banner */}
          <div className="daily-band cdx-daily-band">
            <div>
              <h2>{t('home.dailyTitle')}</h2>
              <p>{t('home.dailyDesc')}</p>
            </div>
            <div className="daily-card">
              <div className="calendar">
                <b>{now.getDate()}</b>
                <span>{formatDate(now, locale, { month: 'short' }).toUpperCase()}</span>
              </div>
              <div>
                <Badge difficulty={dailyProblem.difficulty} />
                <h3>{localize(dailyProblem.title, language)}</h3>
                <p>
                  {dailyProblem.tags.map((tag) => localizeTopic(tag, language)).join(' · ')} · +
                  {dailyProblem.xp} XP
                </p>
              </div>
              <Button onClick={() => go(`/problems/${dailyProblem.slug}`)}>
                {t('home.dailyStartBtn')}
              </Button>
            </div>
          </div>
        </section>

        {/* 4. Bottom Call to Action Banner */}
        <section className="final-quest cdx-final-cta">
          <div>
            <h2>{t('home.ctaTitle')}</h2>
            <Button onClick={() => go('/learn/programming-fundamentals')}>
              {t('home.ctaBtn')}
            </Button>
          </div>
          <Nibi small />
        </section>
      </main>
      <Footer />
    </>
  )
}
