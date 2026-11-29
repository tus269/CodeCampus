import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { ErrorBoundary, PageSkeleton, ShortcutsModal } from './components/common'
import { ProgressionProvider, ThemeProvider, ToastProvider, useHotkeys } from './hooks'
import { syncSession } from './hooks/useAuth'
import { LanguageProvider, translateInstant } from './i18n'
import { HomePage } from './pages/HomePage'
import { matchRoute } from './utils/router'

function GlobalShortcutsListener() {
  const { isHelpOpen, closeHelp } = useHotkeys()
  return <ShortcutsModal isOpen={isHelpOpen} onClose={closeHelp} />
}

// Code-splitting với React.lazy cho các trang phụ để tối ưu TTI và kích thước gói tải ban đầu
const ProblemsPage = lazy(() =>
  import('./pages/ProblemsPage').then((m) => ({ default: m.ProblemsPage }))
)
const WorkspacePage = lazy(() =>
  import('./pages/WorkspacePage').then((m) => ({ default: m.WorkspacePage }))
)
const SubmissionsPage = lazy(() =>
  import('./pages/SubmissionsPage').then((m) => ({ default: m.SubmissionsPage }))
)
const LearnPage = lazy(() =>
  import('./pages/LearnPage').then((m) => ({ default: m.LearnPage }))
)
const ContestsPage = lazy(() =>
  import('./pages/ContestsPage').then((m) => ({ default: m.ContestsPage }))
)
const CommunityPage = lazy(() =>
  import('./pages/CommunityPage').then((m) => ({ default: m.CommunityPage }))
)
const DailyChallengePage = lazy(() =>
  import('./pages/DailyChallengePage').then((m) => ({ default: m.DailyChallengePage }))
)
const LeaderboardPage = lazy(() =>
  import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage }))
)
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
)
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
)

export default function App() {
  const [path, setPath] = useState(location.pathname)

  useEffect(() => {
    document.title = translateInstant('app.defaultTitle')
    // Every page (including deep links such as /problems/:slug, which has no Header) must know
    // whether the visitor is signed in before reading per-user progress.
    void syncSession()
  }, [])

  useEffect(() => {
    const fn = () => setPath(location.pathname)
    addEventListener('popstate', fn)
    return () => removeEventListener('popstate', fn)
  }, [])

  const currentRoute = useMemo(() => matchRoute(path), [path])

  const page = useMemo(() => {
    switch (currentRoute.name) {
      case 'home':
        return <HomePage />
      case 'problems':
        return <ProblemsPage />
      case 'problem-workspace':
        return <WorkspacePage slug={currentRoute.params.slug} />
      case 'submissions':
        return <SubmissionsPage />
      case 'learn':
        return <LearnPage slug={currentRoute.params?.slug} />
      case 'contests':
        return <ContestsPage />
      case 'community':
        return <CommunityPage />
      case 'daily':
        return <DailyChallengePage />
      case 'leaderboard':
        return <LeaderboardPage />
      case 'login':
        return <AuthPage />
      case 'register':
        return <AuthPage register />
      case 'profile':
        return <ProfilePage />
      case 'settings':
        return <SettingsPage />
      default:
        return <NotFoundPage />
    }
  }, [currentRoute])

  return (
    <LanguageProvider>
      <ThemeProvider>
        <ProgressionProvider>
          <ToastProvider>
            <GlobalShortcutsListener />
            <ErrorBoundary key={path}>
              <Suspense fallback={<PageSkeleton />}>{page}</Suspense>
            </ErrorBoundary>
          </ToastProvider>
        </ProgressionProvider>
      </ThemeProvider>
    </LanguageProvider>
  )
}

