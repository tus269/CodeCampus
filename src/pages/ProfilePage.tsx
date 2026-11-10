import { useEffect, useState } from 'react'
import { Badge, Button } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { problems } from '../data'
import { usePageMeta } from '../hooks'
import { localize, useT } from '../i18n'
import { getSolvedSlugs, go } from '../utils/router'

export function ProfilePage() {
  const { t, language } = useT()
  usePageMeta({
    title: t('profile.title', { name: 'Alex Chen' }),
    description: t('profile.metaDesc'),
  })

  const [solvedSlugs, setSolvedSlugs] = useState<string[]>(() => getSolvedSlugs())

  useEffect(() => {
    const onProgress = () => setSolvedSlugs(getSolvedSlugs())
    window.addEventListener('codecampus:progress', onProgress)
    return () => window.removeEventListener('codecampus:progress', onProgress)
  }, [])

  const totalXp = 1200 + solvedSlugs.length * 40
  const level = Math.min(99, 7 + Math.floor(totalXp / 250))

  const easyTotal = problems.filter((p) => p.difficulty === 'Easy').length
  const medTotal = problems.filter((p) => p.difficulty === 'Medium').length
  const hardTotal = problems.filter((p) => p.difficulty === 'Hard').length

  const easySolved = problems.filter(
    (p) => p.difficulty === 'Easy' && (solvedSlugs.includes(p.slug) || p.solved)
  ).length
  const medSolved = problems.filter(
    (p) => p.difficulty === 'Medium' && (solvedSlugs.includes(p.slug) || p.solved)
  ).length
  const hardSolved = problems.filter(
    (p) => p.difficulty === 'Hard' && (solvedSlugs.includes(p.slug) || p.solved)
  ).length

  const recentProblems = [
    ...problems.filter((p) => solvedSlugs.includes(p.slug)),
    ...problems.filter((p) => !solvedSlugs.includes(p.slug)),
  ].slice(0, 5)

  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="profile-head">
          <span className="big-avatar">AC</span>
          <div>
            <span className="eyebrow">
              {t('profile.eyebrow', { rank: Math.max(1, 14 - solvedSlugs.length) })}
            </span>
            <h1>Alex Chen</h1>
            <p>{t('profile.bio')}</p>
          </div>
          <Button variant="secondary" onClick={() => go('/settings')}>
            {t('profile.editSettings')}
          </Button>
        </div>

        <div className="stats">
          {[
            [String(22 + solvedSlugs.length), t('profile.statSolved')],
            [totalXp.toLocaleString(), t('profile.statTotalXp')],
            [t('profile.statStreakValue'), t('profile.statStreakLabel')],
            [t('profile.statLevelValue', { level }), t('profile.statLevelLabel')],
          ].map((x) => (
            <div key={x[1]}>
              <b>{x[0]}</b>
              <span>{x[1]}</span>
            </div>
          ))}
        </div>

        <section className="profile-grid">
          <div className="surface">
            <h2>{t('profile.masteryTitle')}</h2>
            <div className="difficulty-bars">
              <p>
                <span>{t('oj.easy')}</span>
                <i>
                  <b style={{ width: `${Math.round((easySolved / Math.max(easyTotal, 1)) * 100)}%` }} />
                </i>
                <strong>
                  {easySolved}/{easyTotal}
                </strong>
              </p>
              <p>
                <span>{t('oj.medium')}</span>
                <i>
                  <b style={{ width: `${Math.round((medSolved / Math.max(medTotal, 1)) * 100)}%` }} />
                </i>
                <strong>
                  {medSolved}/{medTotal}
                </strong>
              </p>
              <p>
                <span>{t('oj.hard')}</span>
                <i>
                  <b style={{ width: `${Math.round((hardSolved / Math.max(hardTotal, 1)) * 100)}%` }} />
                </i>
                <strong>
                  {hardSolved}/{hardTotal}
                </strong>
              </p>
            </div>
          </div>

          <div className="surface">
            <h2>{t('profile.recentActivityTitle')}</h2>
            {recentProblems.map((p) => {
              const isSolved = solvedSlugs.includes(p.slug) || Boolean(p.solved)
              return (
                <button key={p.id} onClick={() => go(`/problems/${p.slug}`)}>
                  <span className={isSolved ? 'status solved' : 'status'}>
                    {isSolved ? '✓' : '▶'}
                  </span>
                  <b>{localize(p.title, language)}</b>
                  <Badge difficulty={p.difficulty} />
                </button>
              )
            })}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
