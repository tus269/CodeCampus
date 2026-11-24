import { useEffect, useState } from 'react'
import { Badge, Button, Icon, RegionArt3D } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { learnTracks } from '../data'
import { usePageMeta } from '../hooks'
import { localize, useT } from '../i18n'
import { go } from '../utils/router'
import { getActiveUserScope } from '../utils/solvedSlugs'
import { safeGet, safeSet } from '../utils/storage'

export function LearnPage({ slug }: { slug?: string }) {
  const { t, language } = useT()
  const decodedSlug = slug ? decodeURIComponent(slug) : ''
  const activeTrack = learnTracks.find((tr) => tr.slug === decodedSlug)

  usePageMeta({
    title: activeTrack ? localize(activeTrack.title, language) : t('learn.title'),
    description: activeTrack
      ? localize(activeTrack.description, language)
      : t('learn.metaDesc'),
  })

  const [userScope, setUserScope] = useState(() => getActiveUserScope())
  const learnStorageKey = `learn_completed:${userScope}`
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    return safeGet<string[]>(
      learnStorageKey,
      userScope === 'guest' ? ['pf-1', 'pf-2', 'as-1', 'ss-1'] : []
    )
  })

  useEffect(() => {
    let active = true
    const syncLessons = () => {
      const scope = getActiveUserScope()
      setUserScope(scope)
      fetch('/api/progress', { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active) return
          if (json?.authenticated === true && Array.isArray(json.completedLessons)) {
            setCompletedIds(json.completedLessons)
            safeSet(`learn_completed:${scope}`, json.completedLessons)
          } else {
            setCompletedIds(
              safeGet<string[]>(
                `learn_completed:${scope}`,
                scope === 'guest' ? ['pf-1', 'pf-2', 'as-1', 'ss-1'] : []
              )
            )
          }
        })
        .catch(() => {
          // Offline fallback
        })
    }
    syncLessons()
    window.addEventListener('codecampus:auth', syncLessons)
    return () => {
      active = false
      window.removeEventListener('codecampus:auth', syncLessons)
    }
  }, [])

  useEffect(() => {
    safeSet(learnStorageKey, completedIds)
  }, [learnStorageKey, completedIds])

  const allLessons = activeTrack
    ? activeTrack.chapters.flatMap((ch) => ch.lessons)
    : []

  const [selectedLessonId, setSelectedLessonId] = useState<string>('')

  useEffect(() => {
    if (activeTrack && allLessons.length > 0) {
      const firstIncomplete = allLessons.find((l) => !completedIds.includes(l.id))
      setSelectedLessonId((firstIncomplete || allLessons[0]).id)
    }
  }, [decodedSlug])

  const toggleComplete = async (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
    try {
      const res = await fetch('/api/progress/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ lessonId: id }),
      })
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.completedLessons)) {
          setCompletedIds(json.completedLessons)
        }
      }
    } catch {
      // Offline fallback
    }
  }

  const getLessonTypeLabel = (type: 'Lesson' | 'Practice' | 'Boss') => {
    if (type === 'Lesson') return t('learn.typeLesson')
    if (type === 'Practice') return t('learn.typePractice')
    return t('learn.typeBoss')
  }

  // DETAIL VIEW: /learn/:slug
  if (activeTrack) {
    const activeLesson =
      allLessons.find((l) => l.id === selectedLessonId) || allLessons[0]
    const doneCount = allLessons.filter((l) => completedIds.includes(l.id)).length
    const pct = Math.round((doneCount / Math.max(allLessons.length, 1)) * 100)
    const trackIndex = learnTracks.findIndex((tr) => tr.slug === activeTrack.slug)

    return (
      <>
        <Header showBack={false} />
        <main className="page judge-page learn-detail-page">
          <div className="learn-back-row">
            <button type="button" className="back-pill" onClick={() => go('/learn')}>
              {t('learn.backToMap')}
            </button>
            <span className="eyebrow">
              {localize(activeTrack.regionName, language).toUpperCase()}
            </span>
          </div>

          <section className="learn-hero-banner">
            <div className="learn-hero-art">
              <RegionArt3D
                type={activeTrack.artType}
                index={trackIndex >= 0 ? trackIndex : 0}
              />
            </div>
            <div className="learn-hero-info">
              <div className="learn-hero-badges">
                <Badge difficulty={activeTrack.difficulty} />
                <span className="xp">
                  {t('learn.totalXpBadge', { xp: activeTrack.totalXp })}
                </span>
                <span className="meta-pill">
                  {t('learn.questsCompleted', {
                    done: doneCount,
                    total: allLessons.length,
                    pct,
                  })}
                </span>
              </div>
              <h1>{localize(activeTrack.title, language)}</h1>
              <p>{localize(activeTrack.description, language)}</p>
              <div className="learn-progress-bar">
                <i style={{ width: `${pct}%` }} />
              </div>
              <div className="learn-hero-actions">
                <Button onClick={() => go(`/problems/${activeLesson.problemSlug}`)}>
                  <Icon name="play" /> {t('learn.practiceInIde')}
                </Button>
                <Button variant="secondary" onClick={() => go('/problems')}>
                  {t('learn.browseAllProblems')}
                </Button>
              </div>
            </div>
          </section>

          <div className="learn-workspace-grid">
            {/* Left Column: Interactive Chapter Map */}
            <aside className="learn-map-sidebar">
              <h3>{t('learn.interactiveMapTitle')}</h3>
              {activeTrack.chapters.map((ch) => (
                <div className="learn-chapter-box" key={ch.id}>
                  <div className="learn-chapter-head">
                    <b>{localize(ch.title, language)}</b>
                    <small>{localize(ch.subtitle, language)}</small>
                  </div>
                  <div className="learn-node-list">
                    {ch.lessons.map((lesson) => {
                      const isDone = completedIds.includes(lesson.id)
                      const isCurrent = activeLesson.id === lesson.id
                      return (
                        <button
                          type="button"
                          key={lesson.id}
                          className={`learn-node-item ${isCurrent ? 'active' : ''} ${
                            isDone ? 'done' : ''
                          }`}
                          onClick={() => setSelectedLessonId(lesson.id)}
                        >
                          <span className={`node-icon type-${lesson.type.toLowerCase()}`}>
                            {isDone ? '✓' : lesson.type === 'Boss' ? '⚔' : '▶'}
                          </span>
                          <div className="node-copy">
                            <b>{localize(lesson.title, language)}</b>
                            <small>
                              {getLessonTypeLabel(lesson.type)} ·{' '}
                              {localize(lesson.duration, language)} · +{lesson.xp} XP
                            </small>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </aside>

            {/* Right Column: Interactive Lesson & Code Sandbox */}
            <section className="learn-lesson-viewer">
              <div className="lesson-viewer-head">
                <div>
                  <span className="eyebrow">
                    {t('learn.stageMeta', {
                      type: getLessonTypeLabel(activeLesson.type),
                      duration: localize(activeLesson.duration, language),
                    })}
                  </span>
                  <h2>{localize(activeLesson.title, language)}</h2>
                </div>
                <span className="xp">+{activeLesson.xp} XP</span>
              </div>

              <div className="lesson-theory-card">
                <h4>{t('learn.conceptHeading')}</h4>
                <p>{localize(activeLesson.concept, language)}</p>
              </div>

              <div className="lesson-code-card">
                <div className="lesson-code-top">
                  <span>{t('learn.referenceCodeHeader')}</span>
                  <small>{t('learn.optimalPatternBadge')}</small>
                </div>
                <pre>{activeLesson.codeSample}</pre>
              </div>

              <div className="lesson-quest-box">
                <h4>{t('learn.objectiveHeading')}</h4>
                <p>{localize(activeLesson.challengePrompt, language)}</p>
                <div className="lesson-action-bar">
                  <Button onClick={() => go(`/problems/${activeLesson.problemSlug}`)}>
                    <Icon name="code" /> {t('learn.solveInEditor')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => toggleComplete(activeLesson.id)}
                  >
                    {completedIds.includes(activeLesson.id)
                      ? t('learn.completedUndoBtn')
                      : t('learn.markCompleteBtn')}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        </main>
        <Footer />
      </>
    )
  }

  // OVERVIEW VIEW: /learn
  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('learn.eyebrow')}</span>
            <h1>{t('learn.heading')}</h1>
            <p>{t('learn.subtitle')}</p>
          </div>
          <div className="level-panel">
            <div>
              <b>{t('learn.stagesCleared', { count: completedIds.length })}</b>
              <span>{t('learn.studyXp', { xp: completedIds.length * 55 })}</span>
            </div>
            <i>
              <b style={{ width: `${Math.min(100, completedIds.length * 10)}%` }} />
            </i>
          </div>
        </div>

        <div className="track-grid learn-3d-grid">
          {learnTracks.map((tr, i) => {
            const trackLessons = tr.chapters.flatMap((c) => c.lessons)
            const done = trackLessons.filter((l) => completedIds.includes(l.id)).length
            const pct = Math.round((done / Math.max(trackLessons.length, 1)) * 100)

            return (
              <article
                className="track-card learn-3d-card card-3d-hover"
                key={tr.slug}
              >
                <RegionArt3D type={tr.artType} index={i} />
                <div className="learn-card-body">
                  <div className="learn-card-meta">
                    <Badge difficulty={tr.difficulty} />
                    <span className="xp">+{tr.totalXp} XP</span>
                  </div>
                  <span className="pixel-label">{localize(tr.regionName, language)}</span>
                  <h2>
                    <button
                      type="button"
                      className="table-title-link"
                      onClick={() => go(`/learn/${tr.slug}`)}
                    >
                      {localize(tr.title, language)}
                    </button>
                  </h2>
                  <p>{localize(tr.description, language)}</p>
                  <div className="meter">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                  <div className="learn-card-foot">
                    <small>
                      {t('learn.trackProgress', {
                        done,
                        total: trackLessons.length,
                        pct,
                      })}
                    </small>
                    <Button
                      variant="primary"
                      onClick={() => go(`/learn/${tr.slug}`)}
                    >
                      {pct > 0 ? t('learn.continueQuest') : t('learn.enterRealm')}
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </main>
      <Footer />
    </>
  )
}
