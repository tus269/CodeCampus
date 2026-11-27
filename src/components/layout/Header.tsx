import { memo, useCallback, useEffect, useState } from 'react'
import { nav } from '../../data'
import { useAuth, useProgression, useTheme } from '../../hooks'
import { useT } from '../../i18n'
import { focusMainOrHeading, go } from '../../utils/router'
import { Button, Icon, Logo } from '../common'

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

interface HeaderNavProps {
  currentPath: string
  open: boolean
  onNavigate: (path: string) => void
}

const HeaderNav = memo(function HeaderNav({ currentPath, open, onNavigate }: HeaderNavProps) {
  const { t } = useT()

  return (
    <nav className={open ? 'nav open' : 'nav'} aria-label={t('nav.mainAria')}>
      {nav.map(([label, path]) => {
        const isActive =
          currentPath === path || (path !== '/' && currentPath.startsWith(path))
        const displayLabel = navKeyMap[path] ? t(navKeyMap[path]) : label
        return (
          <a
            href={path}
            key={path}
            aria-current={isActive ? 'page' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
              e.preventDefault()
              onNavigate(path)
            }}
            className={isActive ? 'active' : ''}
          >
            {displayLabel}
          </a>
        )
      })}
    </nav>
  )
})

/**
 * Hiển thị gọn 1 pill tiến trình + avatar khi đã đăng nhập; khi là khách chỉ hiện nút Đăng nhập.
 */
const UserHud = memo(function UserHud() {
  const { level, totalXp } = useProgression()
  const { user } = useAuth()
  const { t } = useT()

  if (!user) {
    return (
      <Button variant="primary" onClick={() => go('/login')}>
        {t('header.signIn')}
      </Button>
    )
  }

  // Solved problems are synced from the server on sign-in and updated live after each Accepted,
  // so this stays equal to the server's XP/level without waiting for a reload.
  const displayLevel = level
  const displayXp = totalXp
  const compactXp =
    displayXp >= 1000 ? `${(displayXp / 1000).toFixed(1)}k` : displayXp.toLocaleString()

  return (
    <div
      className="user-hud"
      title={t('header.progressionDetailTitle', {
        level: displayLevel,
        xp: displayXp.toLocaleString(),
      })}
    >
      <span className="accent-badge-compact">
        <b>Lv.{String(displayLevel).padStart(2, '0')}</b> · {compactXp} XP
      </span>
      <button
        type="button"
        className="hud-avatar"
        onClick={() => go(`/profile/${user.username}`)}
        aria-label={`${t('header.profileAria')}: ${user.displayName}`}
        title={`${user.displayName} (@${user.username})`}
      >
        {user.avatarInitials}
      </button>
    </div>
  )
})

/**
 * Một nút icon duy nhất chuyển nhanh Sáng / Tối, giảm nhiễu thị giác trên thanh Header.
 */
const ThemeToggleBtn = memo(function ThemeToggleBtn() {
  const { resolvedTheme, toggleTheme } = useTheme()
  const { t } = useT()
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      className="header-settings-btn theme-toggle-single"
      onClick={toggleTheme}
      aria-label={isDark ? t('header.themeLight') : t('header.themeDark')}
      title={isDark ? t('header.themeLightTitle') : t('header.themeDarkTitle')}
    >
      <Icon name={isDark ? 'sun' : 'moon'} />
    </button>
  )
})

interface HeaderSettingsBtnProps {
  active: boolean
  onNavigate: (path: string) => void
}

const HeaderSettingsBtn = memo(function HeaderSettingsBtn({
  active,
  onNavigate,
}: HeaderSettingsBtnProps) {
  const { t } = useT()
  return (
    <button
      type="button"
      className={`header-settings-btn ${active ? 'active' : ''}`}
      onClick={() => onNavigate('/settings')}
      aria-label={t('nav.settings')}
      title={t('settings.title')}
    >
      <Icon name="settings" />
    </button>
  )
})

export interface HeaderProps {
  showBack?: boolean
  backFallback?: string
}

export function Header({ showBack = true, backFallback = '/' }: HeaderProps = {}) {
  const [open, setOpen] = useState(false)
  const [currentPath, setCurrentPath] = useState(() => location.pathname)
  const { t, language } = useT()

  useEffect(() => {
    const syncNav = () => setCurrentPath(location.pathname)
    addEventListener('popstate', syncNav)
    return () => removeEventListener('popstate', syncNav)
  }, [])

  const handleNavigate = useCallback((path: string) => {
    go(path)
    setOpen(false)
  }, [])

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      go(backFallback)
    }
  }, [backFallback])

  const shouldShowBack = showBack && currentPath !== '/' && currentPath !== ''
  const backLabel = language === 'vi' ? 'Quay lại' : 'Go back'

  return (
    <header className="header">
      <a
        href="#main-content"
        className="skip-link visually-hidden"
        onClick={(e) => {
          e.preventDefault()
          focusMainOrHeading()
        }}
      >
        {t('common.skipToContent')}
      </a>
      <div className="header-brand-group">
        {shouldShowBack && (
          <button
            type="button"
            className="header-settings-btn header-back-btn"
            onClick={handleBack}
            aria-label={backLabel}
            title={backLabel}
          >
            <Icon name="arrow-left" />
          </button>
        )}
        <Logo />
      </div>
      <HeaderNav currentPath={currentPath} open={open} onNavigate={handleNavigate} />
      <div className="head-actions">
        <ThemeToggleBtn />
        <HeaderSettingsBtn
          active={currentPath === '/settings'}
          onNavigate={handleNavigate}
        />
        <UserHud />
        <button
          type="button"
          className="menu"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? t('header.close') : t('header.menu')}
        >
          {open ? t('header.close') : t('header.menu')}
        </button>
      </div>
    </header>
  )
}
