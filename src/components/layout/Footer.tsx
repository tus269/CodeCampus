import { nav } from '../../data'
import { useT } from '../../i18n'
import { go } from '../../utils/router'
import { Logo } from '../common'

const navKeyMap: Record<string, string> = {
  '/': 'nav.home',
  '/learn': 'nav.learn',
  '/problems': 'nav.problems',
  '/submissions': 'nav.submissions',
  '/contests': 'nav.contests',
  '/community': 'nav.community',
  '/leaderboard': 'nav.leaderboard',
  '/daily': 'nav.daily',
  '/settings': 'nav.settings',
}

export function Footer() {
  const { t } = useT()

  return (
    <footer className="pro-footer">
      <div className="pro-footer-inner">
        <div className="pro-footer-brand">
          <Logo />
          <p>{t('footer.tagline')}</p>
          <span className="system-status">{t('footer.status')}</span>
        </div>

        <div className="pro-footer-col">
          <h4>{t('footer.platform')}</h4>
          {nav.map(([label, path]) => {
            const displayLabel = navKeyMap[path] ? t(navKeyMap[path]) : label
            return (
              <button type="button" key={path} onClick={() => go(path)}>
                {displayLabel}
              </button>
            )
          })}
        </div>

        <div className="pro-footer-col">
          <h4>{t('footer.roadmaps')}</h4>
          <button type="button" onClick={() => go('/learn/programming-fundamentals')}>
            {t('footer.roadmapFundamentals')}
          </button>
          <button type="button" onClick={() => go('/learn/arrays-&-strings')}>
            {t('footer.roadmapArrays')}
          </button>
          <button type="button" onClick={() => go('/learn/trees-&-graphs')}>
            {t('footer.roadmapTrees')}
          </button>
          <button type="button" onClick={() => go('/learn/dynamic-programming')}>
            {t('footer.roadmapDp')}
          </button>
        </div>

        <div className="pro-footer-col">
          <h4>{t('footer.account')}</h4>
          <button type="button" onClick={() => go('/daily')}>
            {t('nav.daily')}
          </button>
          <button type="button" onClick={() => go('/profile/alex')}>
            {t('nav.profile')}
          </button>
          <button type="button" onClick={() => go('/settings')}>
            {t('nav.settings')}
          </button>
          <button type="button" onClick={() => go('/login')}>
            {t('auth.loginBtn')}
          </button>
        </div>
      </div>

      <div className="pro-footer-bottom">
        <small>© {new Date().getFullYear()} CodeCampus Online Judge. {t('footer.rights')}</small>
        <small>{t('footer.motto')}</small>
      </div>
    </footer>
  )
}

