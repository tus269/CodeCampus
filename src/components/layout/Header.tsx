import { memo, useCallback, useEffect, useState } from 'react'
import { nav } from '../../data'
import { useNow, useProgression, useTheme } from '../../hooks'
import { useT } from '../../i18n'
import { formatDate, formatTime } from '../../utils/format'
import { go } from '../../utils/router'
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

/**
 * 1. LiveClock: Cô lập cập nhật đồng hồ (60s một lần), memoized để không kéo theo re-render của Header.
 */
const LiveClock = memo(function LiveClock() {
  const now = useNow(60000)
  const { locale, t } = useT()
  const formattedTime = formatTime(now, locale)
  const formattedDate = formatDate(now, locale)

  return (
    <div className="live-time-pill" title={t('header.timePill')} aria-hidden="true">
      <span className="time-dot" />
      <b className="live-time">{formattedTime}</b>
      <small className="live-date">{formattedDate}</small>
    </div>
  )
})

/**
 * 2. HeaderNav: Thanh điều hướng memoized, chỉ re-render khi route hoặc trạng thái mở menu mobile đổi.
 */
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
          <button
            type="button"
            key={path}
            onClick={() => onNavigate(path)}
            className={isActive ? 'active' : ''}
          >
            {displayLabel}
          </button>
        )
      })}
    </nav>
  )
})

/**
 * 3. DesktopHud: Hiển thị Level, XP, Streak trên desktop (>=768px).
 * Sử dụng useProgression() - chỉ re-render khi XP/Level/Streak thực sự thay đổi!
 */
const DesktopHud = memo(function DesktopHud() {
  const { level, totalXp, streakDays } = useProgression()
  const { t } = useT()

  return (
    <div className="user-hud desktop-hud" title={t('header.progressionTitle')}>
      <span className="accent-badge">
        <small>{t('header.level')}</small>
        <b>{String(level).padStart(2, '0')}</b>
      </span>
      <span className="accent-badge">
        <small>{t('header.xp')}</small>
        <b>{totalXp.toLocaleString()}</b>
      </span>
      <span className="accent-badge">
        <small>{t('header.streak')}</small>
        <b>🔥 {t('header.streakDaysShort', { days: streakDays })}</b>
      </span>
      <button
        type="button"
        className="hud-avatar"
        onClick={() => go('/profile/alex')}
        aria-label={t('header.profileAria')}
        title={t('header.profileTitle')}
      >
        AC
      </button>
    </div>
  )
})

/**
 * 4. CompactHud: Gom Level/XP/Streak thành 1 pill trên mobile (<768px).
 * Sử dụng useProgression() - chỉ re-render khi tiến trình thay đổi.
 */
const CompactHud = memo(function CompactHud() {
  const { level, totalXp, formattedXp, streakDays } = useProgression()
  const { t } = useT()

  return (
    <div
      className="user-hud compact-hud"
      title={t('header.progressionDetailTitle', {
        level,
        xp: totalXp.toLocaleString(),
        days: streakDays,
      })}
    >
      <span className="accent-badge-compact">
        <b>
          {t('header.level')}.{level}
        </b>{' '}
        · {formattedXp} XP · 🔥{t('header.streakDaysShort', { days: streakDays })}
      </span>
      <button
        type="button"
        className="hud-avatar"
        onClick={() => go('/profile/alex')}
        aria-label={t('header.profileAria')}
        title={t('header.profileTitle')}
      >
        AC
      </button>
    </div>
  )
})

/**
 * 5. ThemeToggleGroup: Nút bật/tắt Light/Dark mode memoized.
 * Chỉ re-render khi resolvedTheme thay đổi.
 */
const ThemeToggleGroup = memo(function ThemeToggleGroup() {
  const { resolvedTheme, setTheme } = useTheme()
  const { t } = useT()

  return (
    <div className="theme-toggle-group" role="group" aria-label={t('header.themeToggleAria')}>
      <button
        type="button"
        className={`theme-opt ${resolvedTheme === 'light' ? 'active' : ''}`}
        onClick={() => setTheme('light')}
        aria-pressed={resolvedTheme === 'light'}
        aria-label={t('header.themeLight')}
        title={t('header.themeLightTitle')}
      >
        <Icon name="sun" />
        <span>{t('header.themeLight')}</span>
      </button>
      <button
        type="button"
        className={`theme-opt ${resolvedTheme === 'dark' ? 'active' : ''}`}
        onClick={() => setTheme('dark')}
        aria-pressed={resolvedTheme === 'dark'}
        aria-label={t('header.themeDark')}
        title={t('header.themeDarkTitle')}
      >
        <Icon name="moon" />
        <span>{t('header.themeDark')}</span>
      </button>
    </div>
  )
})

/**
 * 6. HeaderCta: Nút CTA Start Coding memoized.
 */
const HeaderCta = memo(function HeaderCta() {
  const { t } = useT()
  return (
    <Button variant="primary" className="header-cta-btn" onClick={() => go('/learn')}>
      {t('header.startCoding')}
    </Button>
  )
})

/**
 * 7. HeaderSettingsBtn: Nút icon cài đặt (răng cưa) cạnh nút Start Coding memoized.
 */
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

/**
 * Header chính: Kết hợp các subcomponents đã memoize.
 */
export function Header() {
  const [open, setOpen] = useState(false)
  const [currentPath, setCurrentPath] = useState(() => location.pathname)
  const { t } = useT()

  useEffect(() => {
    const syncNav = () => setCurrentPath(location.pathname)
    addEventListener('popstate', syncNav)
    return () => removeEventListener('popstate', syncNav)
  }, [])

  const handleNavigate = useCallback((path: string) => {
    go(path)
    setOpen(false)
  }, [])

  return (
    <header className="header">
      <Logo />
      <HeaderNav currentPath={currentPath} open={open} onNavigate={handleNavigate} />
      <div className="head-actions">
        {/* Live Clock: tự cập nhật độc lập mỗi phút, aria-hidden */}
        <LiveClock />

        {/* Desktop User HUD: Level/XP/Streak tách biệt, render từ ProgressionContext */}
        <DesktopHud />

        {/* Compact User HUD cho mobile */}
        <CompactHud />

        {/* Theme Toggle Group */}
        <ThemeToggleGroup />

        {/* Call to action */}
        <HeaderCta />

        {/* Nút icon cài đặt răng cưa */}
        <HeaderSettingsBtn
          active={currentPath === '/settings'}
          onNavigate={handleNavigate}
        />

        {/* Menu Toggle cho mobile */}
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
