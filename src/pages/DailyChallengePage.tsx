import { Badge, Button } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { getDailyProblem, problemDetails } from '../data'
import { useNow, usePageMeta } from '../hooks'
import { localize, localizeTopic, useT } from '../i18n'
import { formatDate } from '../utils/format'
import { go } from '../utils/router'

export function DailyChallengePage() {
  const { t, locale, language } = useT()

  usePageMeta({
    title: t('daily.title'),
    description: t('daily.metaDesc'),
  })

  const now = useNow()

  const formattedFullDate = formatDate(now, locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).toUpperCase()

  const formattedMonth = formatDate(now, locale, { month: 'long' }).toUpperCase()
  const formattedWeekday = formatDate(now, locale, { weekday: 'long' })

  const dailyProblem = getDailyProblem(now)
  const summary = problemDetails[dailyProblem.slug]?.summary

  return (
    <>
      <Header />
      <main className="page judge-page daily-page">
        <span className="eyebrow">
          {t('daily.eyebrow', { date: formattedFullDate })}
        </span>
        <h1>{t('daily.heading')}</h1>
        <div className="daily-feature">
          <div className="date-block">
            <span>{formattedMonth}</span>
            <b>{now.getDate()}</b>
            <small>{formattedWeekday}</small>
          </div>
          <div>
            <Badge difficulty={dailyProblem.difficulty} />
            <h2>{localize(dailyProblem.title, language)}</h2>
            {summary && <p>{localize(summary, language)}</p>}
            <div className="tag-row">
              {dailyProblem.tags.map((tag) => (
                <span className="tag" key={tag}>
                  {localizeTopic(tag, language)}
                </span>
              ))}
              <span className="xp">+{dailyProblem.xp} XP</span>
            </div>
            <Button onClick={() => go(`/problems/${dailyProblem.slug}`)}>
              {t('daily.startBtn')}
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
