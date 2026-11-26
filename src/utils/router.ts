import { translateInstant } from '../i18n'

export type NavigationGuard = (toPath: string) => boolean

let activeNavigationGuard: NavigationGuard | null = null

/**
 * Đăng ký hoặc hủy đăng ký bộ chặn điều hướng nội bộ (Navigation Guard).
 * Trả về true nếu cho phép chuyển trang, false nếu người dùng hủy.
 */
export function setNavigationGuard(guard: NavigationGuard | null) {
  activeNavigationGuard = guard
}

export type RouteMatch =
  | { name: 'home'; path: '/' }
  | { name: 'problems'; path: '/problems' }
  | { name: 'problem-workspace'; path: string; params: { slug: string } }
  | { name: 'submissions'; path: '/submissions' }
  | { name: 'learn'; path: string; params?: { slug?: string } }
  | { name: 'contests'; path: '/contests' }
  | { name: 'community'; path: '/community' }
  | { name: 'daily'; path: '/daily' }
  | { name: 'leaderboard'; path: '/leaderboard' }
  | { name: 'login'; path: '/login' }
  | { name: 'register'; path: '/register' }
  | { name: 'profile'; path: string; params: { username: string } }
  | { name: 'settings'; path: '/settings' }
  | { name: 'not-found'; path: string }

/**
 * Chuẩn hóa đường dẫn: loại bỏ origin, query params, hash và dấu gạch chéo cuối (/problems/ -> /problems)
 */
export function normalizePath(urlOrPath: string): string {
  if (!urlOrPath) return '/'

  let pathname = urlOrPath
  // Bỏ origin nếu là URL đầy đủ (https://example.com/problems)
  if (pathname.includes('://')) {
    try {
      const parsed = new URL(pathname)
      pathname = parsed.pathname
    } catch {
      // Fallback nếu chuỗi không parse được URL đầy đủ
      const slashIndex = pathname.indexOf('/', pathname.indexOf('://') + 3)
      pathname = slashIndex !== -1 ? pathname.slice(slashIndex) : '/'
    }
  }

  // Tách query string (?) và hash (#)
  const clean = pathname.split('?')[0].split('#')[0]

  // Loại bỏ các dấu / thừa ở cuối, trừ trường hợp chỉ có duy nhất '/'
  const trimmed = clean.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

/**
 * Phân tích tham số query string từ URL (?difficulty=Easy&q=sum)
 */
export function parseQuery(urlOrPath: string): Record<string, string> {
  const queryIndex = urlOrPath.indexOf('?')
  if (queryIndex === -1) return {}

  const hashIndex = urlOrPath.indexOf('#')
  const queryString =
    hashIndex === -1
      ? urlOrPath.slice(queryIndex + 1)
      : urlOrPath.slice(queryIndex + 1, hashIndex)

  const params: Record<string, string> = {}
  for (const part of queryString.split('&')) {
    if (!part) continue
    const [rawKey, rawVal] = part.split('=')
    if (rawKey) {
      try {
        params[decodeURIComponent(rawKey)] = decodeURIComponent(rawVal || '')
      } catch {
        params[rawKey] = rawVal || ''
      }
    }
  }
  return params
}

/**
 * Trích xuất hash (#fragment) từ URL
 */
export function parseHash(urlOrPath: string): string {
  const hashIndex = urlOrPath.indexOf('#')
  return hashIndex === -1 ? '' : urlOrPath.slice(hashIndex + 1)
}

/**
 * Khớp đường dẫn với các route hệ thống (bao gồm route động :slug, :username và 404)
 */
export function matchRoute(urlOrPath: string): RouteMatch {
  const path = normalizePath(urlOrPath)

  if (path === '/') return { name: 'home', path: '/' }
  if (path === '/problems') return { name: 'problems', path: '/problems' }

  if (path.startsWith('/problems/')) {
    const rest = path.slice('/problems/'.length)
    const segments = rest.split('/').filter(Boolean)
    if (segments.length === 1) {
      return { name: 'problem-workspace', path, params: { slug: segments[0] } }
    }
    return { name: 'not-found', path }
  }

  if (path === '/submissions') return { name: 'submissions', path: '/submissions' }
  if (path === '/learn') return { name: 'learn', path: '/learn' }

  if (path.startsWith('/learn/')) {
    const rest = path.slice('/learn/'.length)
    const segments = rest.split('/').filter(Boolean)
    if (segments.length === 1) {
      return { name: 'learn', path, params: { slug: segments[0] } }
    }
    return { name: 'not-found', path }
  }

  if (path === '/contests' || path === '/contest') return { name: 'contests', path: '/contests' }
  if (path === '/community') return { name: 'community', path: '/community' }
  if (path === '/daily') return { name: 'daily', path: '/daily' }
  if (path === '/leaderboard') return { name: 'leaderboard', path: '/leaderboard' }
  if (path === '/login') return { name: 'login', path: '/login' }
  if (path === '/register') return { name: 'register', path: '/register' }

  if (path.startsWith('/profile/')) {
    const rest = path.slice('/profile/'.length)
    const segments = rest.split('/').filter(Boolean)
    if (segments.length === 1) {
      return { name: 'profile', path, params: { username: segments[0] } }
    }
    return { name: 'not-found', path }
  }

  if (path === '/settings') return { name: 'settings', path: '/settings' }

  return { name: 'not-found', path }
}

/**
 * Tên hiển thị thân thiện của route cho thông báo trợ năng screen-reader
 */
export function getRouteDisplayName(route: RouteMatch): string {
  switch (route.name) {
    case 'home':
      return translateInstant('router.route.home')
    case 'problems':
      return translateInstant('router.route.problems')
    case 'problem-workspace':
      return translateInstant('router.route.workspace', { slug: route.params.slug })
    case 'submissions':
      return translateInstant('router.route.submissions')
    case 'learn':
      return route.params?.slug
        ? translateInstant('router.route.learnSlug', { slug: route.params.slug })
        : translateInstant('router.route.learn')
    case 'contests':
      return translateInstant('router.route.contests')
    case 'community':
      return translateInstant('router.route.community')
    case 'daily':
      return translateInstant('router.route.daily')
    case 'leaderboard':
      return translateInstant('router.route.leaderboard')
    case 'login':
      return translateInstant('router.route.login')
    case 'register':
      return translateInstant('router.route.register')
    case 'profile':
      return translateInstant('router.route.profile', { username: route.params.username })
    case 'settings':
      return translateInstant('router.route.settings')
    default:
      return translateInstant('router.route.notfound')
  }
}

/**
 * Thông báo thay đổi trang tới screen reader qua vùng aria-live="polite"
 */
export function announceRoute(message: string) {
  if (typeof document === 'undefined') return
  let announcer = document.getElementById('codecampus-route-announcer')
  if (!announcer) {
    announcer = document.createElement('div')
    announcer.id = 'codecampus-route-announcer'
    announcer.setAttribute('role', 'status')
    announcer.setAttribute('aria-live', 'polite')
    announcer.setAttribute('aria-atomic', 'true')
    announcer.style.cssText =
      'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;'
    document.body.appendChild(announcer)
  }
  announcer.textContent = message
}

/**
 * Đặt focus vào <h1> hoặc <main> (với tabIndex={-1}) khi chuyển trang
 */
export function focusMainOrHeading() {
  if (typeof document === 'undefined') return
  setTimeout(() => {
    // The environment can be gone by the time the timer fires (e.g. a torn-down test DOM)
    if (typeof document === 'undefined') return
    const target =
      document.querySelector<HTMLElement>('main h1') ||
      document.querySelector<HTMLElement>('h1') ||
      document.querySelector<HTMLElement>('main')
    if (target) {
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1')
      }
      target.focus({ preventScroll: true })
    }
  }, 40)
}

// Cấu hình scrollRestoration thủ công và lắng nghe sự kiện popstate
if (typeof window !== 'undefined') {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual'
  }

  window.addEventListener('popstate', (e) => {
    const savedScrollY =
      e.state && typeof e.state.scrollY === 'number' ? e.state.scrollY : 0
    window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' as ScrollBehavior })
    focusMainOrHeading()
    const route = matchRoute(location.pathname)
    announceRoute(translateInstant('router.announcedPrefix', { name: getRouteDisplayName(route) }))
  })

  window.addEventListener('beforeunload', () => {
    try {
      history.replaceState({ ...history.state, scrollY: window.scrollY }, '')
    } catch {}
  })
}

export function go(path: string) {
  if (typeof window === 'undefined') return

  if (activeNavigationGuard) {
    const allowed = activeNavigationGuard(path)
    if (!allowed) {
      return
    }
  }

  const currentFull = window.location.pathname + window.location.search
  if (currentFull === path) {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
    return
  }

  // 1. Lưu vị trí cuộn của trang hiện tại trước khi chuyển route
  try {
    history.replaceState({ ...history.state, scrollY: window.scrollY }, '')
  } catch {}

  // 2. Push route mới vào history với scrollY = 0
  history.pushState({ scrollY: 0 }, '', path)
  const popEvent =
    typeof PopStateEvent !== 'undefined'
      ? new PopStateEvent('popstate', { state: { scrollY: 0 } })
      : new Event('popstate')
  window.dispatchEvent(popEvent)

  // 3. Cuộn ngay lập tức về đầu trang
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })

  // 4. Focus vào <h1> hoặc main
  focusMainOrHeading()

  // 5. Thông báo qua vùng aria-live
  const route = matchRoute(path)
  announceRoute(translateInstant('router.announcedPrefix', { name: getRouteDisplayName(route) }))
}

// Re-export submission state helpers for backward compatibility
export {
  INITIAL_SUBMISSIONS,
  addSubmission,
  getSolvedSlugs,
  getSubmissions,
  markProblemSolved,
} from './submissions'
