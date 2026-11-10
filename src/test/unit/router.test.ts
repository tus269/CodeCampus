import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  getRouteDisplayName,
  go,
  matchRoute,
  normalizePath,
  parseHash,
  parseQuery,
  setNavigationGuard,
} from '../../utils/router'

describe('Router Unit Tests (CodeCampus Routing System)', () => {
  beforeEach(() => {
    setNavigationGuard(null)
    vi.restoreAllMocks()
    vi.spyOn(window.history, 'pushState').mockImplementation(() => {})
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  describe('1. normalizePath', () => {
    it('chuẩn hóa URL rỗng hoặc root thành /', () => {
      expect(normalizePath('')).toBe('/')
      expect(normalizePath('/')).toBe('/')
      expect(normalizePath('///')).toBe('/')
    })

    it('loại bỏ dấu / ở cuối URL (trailing slash)', () => {
      expect(normalizePath('/problems/')).toBe('/problems')
      expect(normalizePath('/learn/arrays/')).toBe('/learn/arrays')
      expect(normalizePath('/profile/alex/')).toBe('/profile/alex')
    })

    it('tách bỏ query string và hash fragment', () => {
      expect(normalizePath('/problems?difficulty=Easy&page=1')).toBe('/problems')
      expect(normalizePath('/submissions?verdict=Accepted#filter')).toBe('/submissions')
      expect(normalizePath('/problems/two-sum?lang=python#solution')).toBe('/problems/two-sum')
    })

    it('xử lý URL đầy đủ có origin', () => {
      expect(normalizePath('https://codecampus.edu.vn/problems')).toBe('/problems')
      expect(normalizePath('https://codecampus.edu.vn/problems/two-sum?view=table#code')).toBe(
        '/problems/two-sum'
      )
    })
  })

  describe('2. parseQuery & parseHash', () => {
    it('trích xuất đúng các tham số query string', () => {
      const q = parseQuery('/problems?difficulty=Medium&topic=DP&page=2')
      expect(q).toEqual({
        difficulty: 'Medium',
        topic: 'DP',
        page: '2',
      })
    })

    it('giải mã URI encoded ký tự đặc biệt trong query', () => {
      const q = parseQuery('/problems?search=Two%20Sum&tags=Binary%20Search')
      expect(q.search).toBe('Two Sum')
      expect(q.tags).toBe('Binary Search')
    })

    it('trích xuất hash fragment chính xác', () => {
      expect(parseHash('/problems#table-view')).toBe('table-view')
      expect(parseHash('/problems?page=1#results')).toBe('results')
      expect(parseHash('/problems')).toBe('')
    })
  })

  describe('3. Dynamic routes (:slug, :username) & Static routes', () => {
    it('khớp chính xác các route tĩnh', () => {
      expect(matchRoute('/')).toEqual({ name: 'home', path: '/' })
      expect(matchRoute('/problems')).toEqual({ name: 'problems', path: '/problems' })
      expect(matchRoute('/submissions')).toEqual({ name: 'submissions', path: '/submissions' })
      expect(matchRoute('/learn')).toEqual({ name: 'learn', path: '/learn' })
      expect(matchRoute('/contests')).toEqual({ name: 'contests', path: '/contests' })
      expect(matchRoute('/contest')).toEqual({ name: 'contests', path: '/contests' })
      expect(matchRoute('/community')).toEqual({ name: 'community', path: '/community' })
      expect(matchRoute('/daily')).toEqual({ name: 'daily', path: '/daily' })
      expect(matchRoute('/leaderboard')).toEqual({ name: 'leaderboard', path: '/leaderboard' })
      expect(matchRoute('/login')).toEqual({ name: 'login', path: '/login' })
      expect(matchRoute('/register')).toEqual({ name: 'register', path: '/register' })
      expect(matchRoute('/settings')).toEqual({ name: 'settings', path: '/settings' })
    })

    it('khớp route động /problems/:slug', () => {
      const match = matchRoute('/problems/two-sum')
      expect(match.name).toBe('problem-workspace')
      if (match.name === 'problem-workspace') {
        expect(match.params.slug).toBe('two-sum')
      }

      // Có trailing slash
      const matchSlash = matchRoute('/problems/maximum-subarray/')
      expect(matchSlash.name).toBe('problem-workspace')
      if (matchSlash.name === 'problem-workspace') {
        expect(matchSlash.params.slug).toBe('maximum-subarray')
      }
    })

    it('khớp route động /learn/:slug', () => {
      const match = matchRoute('/learn/programming-fundamentals')
      expect(match.name).toBe('learn')
      if (match.name === 'learn') {
        expect(match.params?.slug).toBe('programming-fundamentals')
      }
    })

    it('khớp route động /profile/:username', () => {
      const match = matchRoute('/profile/alex')
      expect(match.name).toBe('profile')
      if (match.name === 'profile') {
        expect(match.params.username).toBe('alex')
      }

      const matchUser = matchRoute('/profile/john_doe_99/')
      expect(matchUser.name).toBe('profile')
      if (matchUser.name === 'profile') {
        expect(matchUser.params.username).toBe('john_doe_99')
      }
    })

    it('nhận diện các route không tồn tại thành 404 not-found', () => {
      expect(matchRoute('/unknown-page').name).toBe('not-found')
      expect(matchRoute('/api/invalid/path').name).toBe('not-found')
      expect(matchRoute('/problems/two-sum/extra/nested').name).toBe('not-found')
    })
  })

  describe('4. getRouteDisplayName & Accessibility Announcer', () => {
    it('trả về tên hiển thị tiếng Việt học thuật chuẩn xác cho từng route', () => {
      expect(getRouteDisplayName(matchRoute('/'))).toBe('Trang chủ')
      expect(getRouteDisplayName(matchRoute('/problems'))).toBe('Danh sách bài tập')
      expect(getRouteDisplayName(matchRoute('/problems/two-sum'))).toContain('two-sum')
      expect(getRouteDisplayName(matchRoute('/leaderboard'))).toBe('Bảng xếp hạng toàn cầu')
      expect(getRouteDisplayName(matchRoute('/404-foo'))).toBe('Trang không tìm thấy (404)')
    })
  })

  describe('5. Navigation Guard & go() flow', () => {
    it('chặn chuyển trang khi NavigationGuard trả về false', () => {
      const pushSpy = vi.spyOn(window.history, 'pushState')
      setNavigationGuard((toPath) => {
        if (toPath === '/secret') return false
        return true
      })

      go('/secret')
      expect(pushSpy).not.toHaveBeenCalled()
    })

    it('cho phép chuyển trang và cập nhật pushState khi NavigationGuard cho phép', () => {
      const pushSpy = vi.spyOn(window.history, 'pushState')
      const scrollSpy = vi.spyOn(window, 'scrollTo')

      setNavigationGuard(() => true)
      go('/problems')

      expect(pushSpy).toHaveBeenCalledWith({ scrollY: 0 }, '', '/problems')
      expect(scrollSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
    })
  })
})
