import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Icon,
  Nibi,
  RegionArt3D,
  RegionArtType,
  VerdictBadge,
} from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { problems } from '../data'
import { useNow, usePageMeta } from '../hooks'
import { localize, localizeTopic, LocalizedText, useT } from '../i18n'
import { Difficulty } from '../types'
import { formatDate } from '../utils/format'
import { getSolvedSlugs, go } from '../utils/router'

const adventureRegions: {
  key: RegionArtType
  name: LocalizedText
  category: 'Foundations' | 'Data Structures' | 'Algorithms'
  categoryLabel: LocalizedText
  topic: LocalizedText
  diff: Difficulty
  slug: string
  chapters: LocalizedText
  progress: number
}[] = [
  {
    key: 'valley',
    name: {
      vi: 'Nhập môn Python & Tư duy Nền tảng',
      en: 'The Legend of Python & Foundations',
    },
    category: 'Foundations',
    categoryLabel: { vi: 'Nền tảng', en: 'Foundations' },
    topic: {
      vi: 'Làm chủ biến, cấu trúc rẽ nhánh, vòng lặp và hàm tại Thung lũng Khởi đầu.',
      en: 'Master variables, control flow, loops, and functions in Beginner Valley.',
    },
    diff: 'Easy',
    slug: 'programming-fundamentals',
    chapters: { vi: '8 Bài học · Cơ bản', en: '8 Quests · Beginner' },
    progress: 75,
  },
  {
    key: 'coast',
    name: {
      vi: 'Mảng, Chuỗi ký tự & Hai con trỏ',
      en: 'Arrays, Strings & Two Pointers',
    },
    category: 'Data Structures',
    categoryLabel: { vi: 'Cấu trúc dữ liệu', en: 'Data Structures' },
    topic: {
      vi: 'Chinh phục vùng nhớ liên tiếp, kỹ thuật cửa sổ trượt và bảng băm O(1).',
      en: 'Conquer contiguous memory blocks, sliding windows, and hash maps.',
    },
    diff: 'Easy',
    slug: 'arrays-&-strings',
    chapters: { vi: '12 Bài học · Cơ bản', en: '12 Quests · Beginner' },
    progress: 45,
  },
  {
    key: 'stacks',
    name: {
      vi: 'Ngăn xếp, Hàng đợi & Cổng đơn điệu',
      en: 'Stacks, Queues & Monotonic Gates',
    },
    category: 'Data Structures',
    categoryLabel: { vi: 'Cấu trúc dữ liệu', en: 'Data Structures' },
    topic: {
      vi: 'Điều khiển cấu trúc LIFO, bộ phân tích dấu ngoặc và hàng đợi ưu tiên.',
      en: 'Command LIFO towers, bracket parsers, and priority battle queues.',
    },
    diff: 'Medium',
    slug: 'stacks-&-queues',
    chapters: { vi: '9 Bài học · Trung cấp', en: '9 Quests · Intermediate' },
    progress: 60,
  },
  {
    key: 'peaks',
    name: {
      vi: 'Sắp xếp, Tìm kiếm & Chia để trị',
      en: 'Sorting, Searching & Divide',
    },
    category: 'Algorithms',
    categoryLabel: { vi: 'Giải thuật', en: 'Algorithms' },
    topic: {
      vi: 'Thu hẹp nửa không gian tìm kiếm với Binary Search O(log n) và quét khoảng.',
      en: 'Cut search spaces in half with O(log n) binary search and interval sweeps.',
    },
    diff: 'Medium',
    slug: 'sorting-&-searching',
    chapters: { vi: '10 Bài học · Trung cấp', en: '10 Quests · Intermediate' },
    progress: 30,
  },
  {
    key: 'grove',
    name: {
      vi: 'Cây nhị phân, Đồ thị & Duyệt BFS/DFS',
      en: 'Trees, Graphs & BFS Expeditions',
    },
    category: 'Data Structures',
    categoryLabel: { vi: 'Cấu trúc dữ liệu', en: 'Data Structures' },
    topic: {
      vi: 'Khám phá cây nhị phân, lưới đảo liên thông và mạng lưới đỉnh - cạnh.',
      en: 'Traverse binary trees, island grids, and connected node networks.',
    },
    diff: 'Medium',
    slug: 'trees-&-graphs',
    chapters: { vi: '15 Bài học · Trung cấp', en: '15 Quests · Intermediate' },
    progress: 20,
  },
  {
    key: 'ruins',
    name: {
      vi: 'Quy hoạch động & Ghi nhớ trạng thái',
      en: 'Dynamic Programming & Memoization',
    },
    category: 'Algorithms',
    categoryLabel: { vi: 'Giải thuật', en: 'Algorithms' },
    topic: {
      vi: 'Giải mã công thức chuyển trạng thái, thuật toán Kadane và bảng quy hoạch tối ưu.',
      en: 'Unlock state transitions, Kadane’s momentum, and optimal DP tables.',
    },
    diff: 'Hard',
    slug: 'dynamic-programming',
    chapters: { vi: '12 Bài học · Nâng cao', en: '12 Quests · Advanced' },
    progress: 10,
  },
]

const COURSE_TABS = ['Popular', 'Foundations', 'Data Structures', 'Algorithms'] as const

const ADVENTURER_REVIEWS: {
  handle: string
  role: LocalizedText
  avatar: string
  quest: LocalizedText
  quote: LocalizedText
}[] = [
  {
    handle: '@adventurer_alpha',
    role: {
      vi: 'Sinh viên CNTT năm 2 · Cấp 14 (Nhân vật minh họa)',
      en: 'CS Sophomore · Lv.14 Knight (Fictional Persona)',
    },
    avatar: 'AA',
    quest: {
      vi: 'Đã hoàn thành Thành cổ Quy hoạch động',
      en: 'Cleared Dynamic Programming Citadel',
    },
    quote: {
      vi: 'Việc kết hợp các bài tập chuẩn mực với lộ trình trực quan và gợi ý từng bước từ trợ lý AI đã thay đổi hoàn toàn cách mình ôn luyện thuật toán.',
      en: 'Turning dry LeetCode-style problems into RPG realms with NIBI AI hints completely changed how I study for technical interviews.',
    },
  },
  {
    handle: '@pixel_ranger',
    role: {
      vi: 'Lập trình viên Frontend · Cấp 11 (Nhân vật minh họa)',
      en: 'Frontend Dev · Lv.11 Ranger (Fictional Persona)',
    },
    avatar: 'PR',
    quest: {
      vi: 'Chuỗi 7 ngày giải Thử thách hàng ngày',
      en: '7-Day Daily Bounty Streak',
    },
    quote: {
      vi: 'Trước đây mình thường bỏ cuộc sau vài ngày tự học cấu trúc dữ liệu. Nhờ các bài học chia nhỏ vừa sức và máy chấm phản hồi tức thì, mình giữ được thói quen code mỗi tối.',
      en: 'I used to quit algorithm courses after two days. The bite-sized chapter maps and instant visual judge feedback keep me coming back every night.',
    },
  },
  {
    handle: '@code_paladin',
    role: {
      vi: 'Thí sinh Lập trình Thi đấu · Cấp 16 (Nhân vật minh họa)',
      en: 'Competitive Coder · Lv.16 Paladin (Fictional Persona)',
    },
    avatar: 'CP',
    quest: {
      vi: 'Top 10 Đấu trường Tuần #47',
      en: 'Top 10 Weekly Arena #47',
    },
    quote: {
      vi: 'Các kỳ thi hàng tuần và khu vực thảo luận lời giải mang lại cảm giác gắn kết như một câu lạc bộ học thuật thực thụ.',
      en: 'The Weekly Boss Raids and Community Solution Tavern feel like a cozy retro guild hall. Best compact coding arena on the web.',
    },
  },
]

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

  const visibleRegions =
    courseTab === 'Popular'
      ? adventureRegions
      : adventureRegions.filter((r) => r.category === courseTab)

  const dailyProblem = problems.find((p) => p.slug === 'maximum-subarray') || problems[6]

  return (
    <>
      <Header />
      <main className="codedex-home">
        {/* 1. Codédex-Inspired Full-Bleed Landscape Hero */}
        <section className="cdx-landscape-hero">
          <picture className="cdx-hero-bg-picture">
            <img
              src="/homepage_navy_ivory_animated.gif"
              alt={t('home.heroAlt')}
              fetchPriority="high"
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
              <b>{t('home.heroTaglineHighlight')}</b>. ⋆˙⟡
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

          {/* Bottom Floating HUD Strip */}
          <div className="cdx-hero-hud-bar">
            <button
              type="button"
              className="cdx-hud-item"
              onClick={() => go('/learn')}
              aria-label={t('home.hudWorldMapAria')}
            >
              <span className="eyebrow">{t('home.hudWorldMapEyebrow')}</span>
              <b>{t('home.hudWorldMapTitle')}</b>
              <small>{t('home.hudWorldMapSub')}</small>
            </button>
            <button
              type="button"
              className="cdx-hud-item"
              onClick={() => go('/problems')}
              aria-label={t('home.hudBankAria')}
            >
              <span className="eyebrow">{t('home.hudBankEyebrow')}</span>
              <b>{t('home.hudBankTitle')}</b>
              <small>{t('home.hudBankSub')}</small>
            </button>
            <button
              type="button"
              className="cdx-hud-item"
              onClick={() => go('/submissions')}
              aria-label={t('home.hudJudgeAria')}
            >
              <span className="eyebrow">{t('home.hudJudgeEyebrow')}</span>
              <div>
                <VerdictBadge verdict="Accepted" />
              </div>
              <small>{t('home.hudJudgeSub')}</small>
            </button>
            <button
              type="button"
              className="cdx-hud-item"
              onClick={() => go('/leaderboard')}
              aria-label={t('home.hudRankAria')}
            >
              <span className="eyebrow">{t('home.hudRankEyebrow')}</span>
              <b className="accent-text">{t('home.hudRankTitle')}</b>
              <small>{t('home.hudRankSub', { mockTag: t('leaderboard.mockTag') })}</small>
            </button>
          </div>
        </section>

        {/* 2. Course Catalog */}
        <section className="section cdx-dark-section">
          <div className="cdx-section-center">
            <span className="eyebrow">{t('home.realmsEyebrow')}</span>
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
                    <span className="cdx-course-tag">
                      {t('home.courseBadgePrefix', {
                        category: localize(r.categoryLabel, language).toUpperCase(),
                      })}
                    </span>
                    <Badge difficulty={r.diff} />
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
                    <div className="cdx-progress-meta">
                      <span>{localize(r.chapters, language)}</span>
                      <b>{t('home.courseCleared', { progress: r.progress })}</b>
                    </div>
                    <div className="cdx-progress-track">
                      <i style={{ width: `${r.progress}%` }} />
                    </div>
                  </div>
                  <div className="region-foot">
                    <span className="xp">★ +450 XP</span>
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

        {/* 3. 3-Pillar Feature Showcase */}
        <section className="arena-features cdx-pillars-section">
          <div className="cdx-section-center">
            <span className="eyebrow">{t('home.whyEyebrow')}</span>
            <h2>{t('home.whyTitle')}</h2>
            <p>{t('home.whyDesc')}</p>
          </div>
          <div className="cdx-pillars-grid">
            <button
              type="button"
              className="cdx-pillar-card card-3d-hover"
              onClick={() => go('/learn')}
            >
              <div className="pillar-preview-box">
                <span className="cdx-pillar-icon" aria-hidden="true">🗺️</span>
                <div className="pillar-mini-ui">
                  <span>{t('home.whyCard1Pill1')}</span>
                  <b>{t('home.whyCard1Pill2')}</b>
                </div>
              </div>
              <h2>{t('home.whyCard1Title')}</h2>
              <p>{t('home.whyCard1Desc')}</p>
              <span className="cdx-start-link">{t('home.whyCard1Action')}</span>
            </button>

            <button
              type="button"
              className="cdx-pillar-card card-3d-hover"
              onClick={() => go('/problems')}
            >
              <div className="pillar-preview-box">
                <span className="cdx-pillar-icon" aria-hidden="true">⚔️</span>
                <div className="pillar-mini-ui">
                  <VerdictBadge verdict="Accepted" />
                  <b>{t('home.whyCard2Pill')}</b>
                </div>
              </div>
              <h2>{t('home.whyCard2Title')}</h2>
              <p>{t('home.whyCard2Desc')}</p>
              <span className="cdx-start-link">{t('home.whyCard2Action')}</span>
            </button>

            <button
              type="button"
              className="cdx-pillar-card card-3d-hover"
              onClick={() => go('/community')}
            >
              <div className="pillar-preview-box">
                <span className="cdx-pillar-icon" aria-hidden="true">🛡️</span>
                <div className="pillar-mini-ui">
                  <span>{t('home.whyCard3Pill1')}</span>
                  <b>{t('home.whyCard3Pill2')}</b>
                </div>
              </div>
              <h2>{t('home.whyCard3Title')}</h2>
              <p>{t('home.whyCard3Desc')}</p>
              <span className="cdx-start-link">{t('home.whyCard3Action')}</span>
            </button>
          </div>
        </section>

        {/* 4. Featured Quest Challenges & Daily Bounty */}
        <section className="section cdx-dark-section">
          <div className="section-head">
            <div>
              <span className="eyebrow">{t('home.boardEyebrow')}</span>
              <h2>{t('home.boardTitle')}</h2>
              <p>{t('home.boardDesc')}</p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <Button variant="ghost" onClick={() => go('/submissions')}>
                {t('home.submissionHistoryBtn')}
              </Button>
              <Button variant="secondary" onClick={() => go('/problems')}>
                {t('home.viewAllQuests', { count: problems.length })}
              </Button>
            </div>
          </div>
          <div className="problem-cards">
            {problems.slice(1, 5).map((p) => {
              const isSolved = solvedSlugs.includes(p.slug) || Boolean(p.solved)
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
                  <p>{p.tags.map((tag) => localizeTopic(tag, language)).join(' · ')}</p>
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
              <span className="eyebrow">{t('home.dailyEyebrow')}</span>
              <h2>{t('home.dailyTitle')}</h2>
              <p>{t('home.dailyDesc')}</p>
            </div>
            <div className="daily-card">
              <div className="calendar">
                <b>{now.getDate()}</b>
                <span>{formatDate(now, locale, { month: 'short' }).toUpperCase()}</span>
              </div>
              <div>
                <Badge difficulty="Medium" />
                <h3>{localize(dailyProblem.title, language)}</h3>
                <p>{t('home.dailySubMeta')}</p>
              </div>
              <Button onClick={() => go('/problems/maximum-subarray')}>
                {t('home.dailyStartBtn')}
              </Button>
            </div>
          </div>
        </section>

        {/* 5. Adventurer Reviews ("Wall of Love") */}
        <section className="section journey cdx-dark-section">
          <div className="cdx-section-center">
            <span className="eyebrow">{t('home.wallOfLoveEyebrow')}</span>
            <h2>{t('home.wallOfLoveTitle')}</h2>
            <p>{t('home.wallOfLoveDesc')}</p>
          </div>
          <div className="cdx-reviews-grid">
            {ADVENTURER_REVIEWS.map((rev) => (
              <article className="cdx-review-card" key={rev.handle}>
                <div className="rev-head">
                  <span className="comm-avatar">{rev.avatar}</span>
                  <div>
                    <b>{rev.handle}</b>
                    <small>{localize(rev.role, language)}</small>
                  </div>
                  <span className="rev-stars" aria-label={t('home.wallOfLoveStarsAria')}>
                    ★★★★★
                  </span>
                </div>
                <p>“{localize(rev.quote, language)}”</p>
                <div className="rev-foot">
                  <span>🏆 {localize(rev.quest, language)}</span>
                </div>
              </article>
            ))}
          </div>
          <p
            className="demo-disclaimer"
            style={{
              fontSize: '0.8rem',
              opacity: 0.75,
              textAlign: 'center',
              marginTop: '1.5rem',
              fontStyle: 'italic',
            }}
          >
            * {t('home.wallOfLoveDisclaimer')}
          </p>
        </section>

        {/* 6. Bottom Call to Action Banner */}
        <section className="final-quest cdx-final-cta">
          <div>
            <span className="pixel-label">{t('home.ctaEyebrow')}</span>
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
