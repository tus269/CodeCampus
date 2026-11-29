import { EmptyState } from '../components/common'
import { Footer } from '../components/layout/Footer'
import { Header } from '../components/layout/Header'
import { usePageMeta } from '../hooks'
import { useT } from '../i18n'
import { go } from '../utils/router'

/**
 * Contests need real scheduling, problem sets and standings on the server, which do not exist yet.
 * Until they do, this page says so plainly instead of showing invented contests and rankings.
 */
export function ContestsPage() {
  const { t } = useT()

  usePageMeta({
    title: t('contests.title'),
    description: t('contests.metaDesc'),
  })

  return (
    <>
      <Header />
      <main className="page judge-page">
        <div className="page-title">
          <div>
            <span className="eyebrow">{t('contests.eyebrow')}</span>
            <h1>{t('contests.heading')}</h1>
            <p>{t('contests.subtitle')}</p>
          </div>
        </div>

        <EmptyState
          title={t('contests.noneTitle')}
          message={t('contests.noneMsg')}
          actionText={t('contests.noneAction')}
          onAction={() => go('/problems')}
        />
      </main>
      <Footer />
    </>
  )
}
