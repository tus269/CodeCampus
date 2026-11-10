import { Button } from '../components/common'
import { Header } from '../components/layout/Header'
import { usePageMeta } from '../hooks'
import { useT } from '../i18n'
import { go } from '../utils/router'

export function NotFoundPage() {
  const { t } = useT()

  usePageMeta({
    title: t('notfound.metaTitle'),
    description: t('notfound.metaDesc'),
  })

  return (
    <>
      <Header />
      <main className="not-found">
        <span>404</span>
        <h1>{t('notfound.heading')}</h1>
        <p>{t('notfound.desc')}</p>
        <Button onClick={() => go('/')}>{t('notfound.backHome')}</Button>
      </main>
    </>
  )
}
