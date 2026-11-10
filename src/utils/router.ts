import { translateInstant } from '../i18n'
import { SubmissionEntry } from '../types'
import { safeGet, safeSet } from './storage'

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

export const INITIAL_SUBMISSIONS: SubmissionEntry[] = [
  {
    "id": "SUB-1048",
    "problemId": 2,
    "problemSlug": "two-sum",
    "problemTitle": "Two Sum",
    "difficulty": "Easy",
    "verdict": "Accepted",
    "language": "Python 3",
    "runtime": "28 ms",
    "memory": "14.2 MB",
    "submittedAt": "10 mins ago",
    "passedCases": "18 / 18",
    "code": "class Solution:\n    def solve(self, nums, target=9):\n        seen = {}\n        for i, num in enumerate(nums):\n            need = target - num\n            if need in seen:\n                return [seen[need], i]\n            seen[num] = i\n        return []"
  },
  {
    "id": "SUB-1047",
    "problemId": 7,
    "problemSlug": "maximum-subarray",
    "problemTitle": "Maximum Subarray",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "C++17",
    "runtime": "12 ms",
    "memory": "11.8 MB",
    "submittedAt": "42 mins ago",
    "passedCases": "14 / 22",
    "code": "class Solution {\npublic:\n    int solve(vector<int>& nums) {\n        int best = 0, cur = 0;\n        for (int x : nums) {\n            cur = max(0, cur + x);\n            best = max(best, cur);\n        }\n        return best;\n    }\n};"
  },
  {
    "id": "SUB-1046",
    "problemId": 8,
    "problemSlug": "longest-substring",
    "problemTitle": "Longest Substring Without Repeating Characters",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "Python 3",
    "runtime": "> 1000 ms",
    "memory": "14.5 MB",
    "submittedAt": "2 hours ago",
    "passedCases": "98 / 105",
    "code": "class Solution:\n    def solve(self, s):\n        best = 0\n        for i in range(len(s)):\n            for j in range(i + 1, len(s) + 1):\n                if len(set(s[i:j])) == j - i:\n                    best = max(best, j - i)\n        return best"
  },
  {
    "id": "SUB-1045",
    "problemId": 4,
    "problemSlug": "binary-search",
    "problemTitle": "Binary Search",
    "difficulty": "Easy",
    "verdict": "Runtime Error",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "19.4 MB",
    "submittedAt": "5 hours ago",
    "passedCases": "4 / 16",
    "code": "function solve(nums, target) {\n  function search(lo, hi) {\n    const mid = Math.floor((lo + hi) / 2);\n    if (nums[mid] === target) return mid;\n    return search(lo, mid);\n  }\n  return search(0, nums.length - 1);\n}"
  },
  {
    "id": "SUB-1044",
    "problemId": 14,
    "problemSlug": "median-sorted-arrays",
    "problemTitle": "Median of Two Sorted Arrays",
    "difficulty": "Hard",
    "verdict": "Compile Error",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "Yesterday",
    "passedCases": "0 / 24",
    "code": "class Solution {\npublic:\n    double solve(vector<int>& a, vector<int>& b) {\n        int n = a.size()\n        return partitionX;\n    }\n};"
  },
  {
    "id": "SUB-1043",
    "problemId": 1,
    "problemSlug": "hello-world",
    "problemTitle": "Hello World",
    "difficulty": "Easy",
    "verdict": "Accepted",
    "language": "Python 3",
    "runtime": "18 ms",
    "memory": "13.6 MB",
    "submittedAt": "2 days ago",
    "passedCases": "10 / 10",
    "code": "class Solution:\n    def solve(self):\n        return \"Hello, CodeCampus!\""
  },
  {
    "id": "SUB-1042",
    "problemId": 16,
    "problemSlug": "invert-binary-tree",
    "problemTitle": "Invert Binary Tree",
    "difficulty": "Easy",
    "verdict": "Accepted",
    "language": "Python 3",
    "runtime": "18 ms",
    "memory": "12.4 MB",
    "submittedAt": "2 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Invert Binary Tree in Python 3\n// Submission ID: SUB-1042\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1041",
    "problemId": 17,
    "problemSlug": "best-time-to-buy-and-sell-stock",
    "problemTitle": "Best Time to Buy and Sell Stock",
    "difficulty": "Easy",
    "verdict": "Wrong Answer",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "12.7 MB",
    "submittedAt": "2 days ago",
    "passedCases": "23 / 25",
    "code": "// Solution for Best Time to Buy and Sell Stock in C++17\n// Submission ID: SUB-1041\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1040",
    "problemId": 18,
    "problemSlug": "climbing-stairs",
    "problemTitle": "Climbing Stairs",
    "difficulty": "Easy",
    "verdict": "Time Limit Exceeded",
    "language": "JavaScript",
    "runtime": "> 1000 ms",
    "memory": "13.0 MB",
    "submittedAt": "2 days ago",
    "passedCases": "22 / 25",
    "code": "// Solution for Climbing Stairs in JavaScript\n// Submission ID: SUB-1040\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1039",
    "problemId": 19,
    "problemSlug": "symmetric-tree",
    "problemTitle": "Symmetric Tree",
    "difficulty": "Easy",
    "verdict": "Runtime Error",
    "language": "Go",
    "runtime": "N/A",
    "memory": "13.3 MB",
    "submittedAt": "3 days ago",
    "passedCases": "21 / 25",
    "code": "// Solution for Symmetric Tree in Go\n// Submission ID: SUB-1039\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1038",
    "problemId": 20,
    "problemSlug": "linked-list-cycle",
    "problemTitle": "Linked List Cycle",
    "difficulty": "Easy",
    "verdict": "Compile Error",
    "language": "Rust",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "3 days ago",
    "passedCases": "20 / 25",
    "code": "// Solution for Linked List Cycle in Rust\n// Submission ID: SUB-1038\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1037",
    "problemId": 21,
    "problemSlug": "maximum-depth-of-binary-tree",
    "problemTitle": "Maximum Depth of Binary Tree",
    "difficulty": "Easy",
    "verdict": "Accepted",
    "language": "Java",
    "runtime": "33 ms",
    "memory": "13.9 MB",
    "submittedAt": "3 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Maximum Depth of Binary Tree in Java\n// Submission ID: SUB-1037\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1036",
    "problemId": 22,
    "problemSlug": "single-number",
    "problemTitle": "Single Number",
    "difficulty": "Easy",
    "verdict": "Wrong Answer",
    "language": "Python 3",
    "runtime": "N/A",
    "memory": "14.2 MB",
    "submittedAt": "4 days ago",
    "passedCases": "18 / 25",
    "code": "// Solution for Single Number in Python 3\n// Submission ID: SUB-1036\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1035",
    "problemId": 23,
    "problemSlug": "majority-element",
    "problemTitle": "Majority Element",
    "difficulty": "Easy",
    "verdict": "Time Limit Exceeded",
    "language": "C++17",
    "runtime": "> 1000 ms",
    "memory": "14.5 MB",
    "submittedAt": "4 days ago",
    "passedCases": "17 / 25",
    "code": "// Solution for Majority Element in C++17\n// Submission ID: SUB-1035\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1034",
    "problemId": 24,
    "problemSlug": "reverse-string",
    "problemTitle": "Reverse String",
    "difficulty": "Easy",
    "verdict": "Runtime Error",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "14.8 MB",
    "submittedAt": "4 days ago",
    "passedCases": "16 / 25",
    "code": "// Solution for Reverse String in JavaScript\n// Submission ID: SUB-1034\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1033",
    "problemId": 25,
    "problemSlug": "contains-duplicate",
    "problemTitle": "Contains Duplicate",
    "difficulty": "Easy",
    "verdict": "Compile Error",
    "language": "Go",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "5 days ago",
    "passedCases": "15 / 25",
    "code": "// Solution for Contains Duplicate in Go\n// Submission ID: SUB-1033\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1032",
    "problemId": 26,
    "problemSlug": "move-zeroes",
    "problemTitle": "Move Zeroes",
    "difficulty": "Easy",
    "verdict": "Accepted",
    "language": "Rust",
    "runtime": "48 ms",
    "memory": "15.4 MB",
    "submittedAt": "5 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Move Zeroes in Rust\n// Submission ID: SUB-1032\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1031",
    "problemId": 27,
    "problemSlug": "diameter-of-binary-tree",
    "problemTitle": "Diameter of Binary Tree",
    "difficulty": "Easy",
    "verdict": "Wrong Answer",
    "language": "Java",
    "runtime": "N/A",
    "memory": "15.7 MB",
    "submittedAt": "5 days ago",
    "passedCases": "13 / 25",
    "code": "// Solution for Diameter of Binary Tree in Java\n// Submission ID: SUB-1031\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1030",
    "problemId": 28,
    "problemSlug": "palindrome-number",
    "problemTitle": "Palindrome Number",
    "difficulty": "Easy",
    "verdict": "Time Limit Exceeded",
    "language": "Python 3",
    "runtime": "> 1000 ms",
    "memory": "16.0 MB",
    "submittedAt": "6 days ago",
    "passedCases": "24 / 25",
    "code": "// Solution for Palindrome Number in Python 3\n// Submission ID: SUB-1030\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1029",
    "problemId": 29,
    "problemSlug": "roman-to-integer",
    "problemTitle": "Roman to Integer",
    "difficulty": "Easy",
    "verdict": "Runtime Error",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "16.3 MB",
    "submittedAt": "6 days ago",
    "passedCases": "23 / 25",
    "code": "// Solution for Roman to Integer in C++17\n// Submission ID: SUB-1029\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1028",
    "problemId": 30,
    "problemSlug": "longest-common-prefix",
    "problemTitle": "Longest Common Prefix",
    "difficulty": "Easy",
    "verdict": "Compile Error",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "6 days ago",
    "passedCases": "22 / 25",
    "code": "// Solution for Longest Common Prefix in JavaScript\n// Submission ID: SUB-1028\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1027",
    "problemId": 31,
    "problemSlug": "add-two-numbers",
    "problemTitle": "Add Two Numbers",
    "difficulty": "Medium",
    "verdict": "Accepted",
    "language": "Go",
    "runtime": "23 ms",
    "memory": "16.9 MB",
    "submittedAt": "7 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Add Two Numbers in Go\n// Submission ID: SUB-1027\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1026",
    "problemId": 32,
    "problemSlug": "longest-palindromic-substring",
    "problemTitle": "Longest Palindromic Substring",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "Rust",
    "runtime": "N/A",
    "memory": "17.2 MB",
    "submittedAt": "7 days ago",
    "passedCases": "20 / 25",
    "code": "// Solution for Longest Palindromic Substring in Rust\n// Submission ID: SUB-1026\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1025",
    "problemId": 33,
    "problemSlug": "container-with-most-water",
    "problemTitle": "Container With Most Water",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "Java",
    "runtime": "> 1000 ms",
    "memory": "17.5 MB",
    "submittedAt": "7 days ago",
    "passedCases": "19 / 25",
    "code": "// Solution for Container With Most Water in Java\n// Submission ID: SUB-1025\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1024",
    "problemId": 34,
    "problemSlug": "three-sum",
    "problemTitle": "3Sum",
    "difficulty": "Medium",
    "verdict": "Runtime Error",
    "language": "Python 3",
    "runtime": "N/A",
    "memory": "17.8 MB",
    "submittedAt": "8 days ago",
    "passedCases": "18 / 25",
    "code": "// Solution for 3Sum in Python 3\n// Submission ID: SUB-1024\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1023",
    "problemId": 35,
    "problemSlug": "letter-combinations",
    "problemTitle": "Letter Combinations of a Phone Number",
    "difficulty": "Medium",
    "verdict": "Compile Error",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "8 days ago",
    "passedCases": "17 / 25",
    "code": "// Solution for Letter Combinations of a Phone Number in C++17\n// Submission ID: SUB-1023\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1022",
    "problemId": 36,
    "problemSlug": "remove-nth-node",
    "problemTitle": "Remove Nth Node From End of List",
    "difficulty": "Medium",
    "verdict": "Accepted",
    "language": "JavaScript",
    "runtime": "38 ms",
    "memory": "18.4 MB",
    "submittedAt": "8 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Remove Nth Node From End of List in JavaScript\n// Submission ID: SUB-1022\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1021",
    "problemId": 37,
    "problemSlug": "generate-parentheses",
    "problemTitle": "Generate Parentheses",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "Go",
    "runtime": "N/A",
    "memory": "18.7 MB",
    "submittedAt": "9 days ago",
    "passedCases": "15 / 25",
    "code": "// Solution for Generate Parentheses in Go\n// Submission ID: SUB-1021\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1020",
    "problemId": 38,
    "problemSlug": "next-permutation",
    "problemTitle": "Next Permutation",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "Rust",
    "runtime": "> 1000 ms",
    "memory": "19.0 MB",
    "submittedAt": "9 days ago",
    "passedCases": "14 / 25",
    "code": "// Solution for Next Permutation in Rust\n// Submission ID: SUB-1020\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1019",
    "problemId": 39,
    "problemSlug": "search-rotated-sorted-array",
    "problemTitle": "Search in Rotated Sorted Array",
    "difficulty": "Medium",
    "verdict": "Runtime Error",
    "language": "Java",
    "runtime": "N/A",
    "memory": "19.3 MB",
    "submittedAt": "9 days ago",
    "passedCases": "13 / 25",
    "code": "// Solution for Search in Rotated Sorted Array in Java\n// Submission ID: SUB-1019\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1018",
    "problemId": 40,
    "problemSlug": "combination-sum",
    "problemTitle": "Combination Sum",
    "difficulty": "Medium",
    "verdict": "Compile Error",
    "language": "Python 3",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "10 days ago",
    "passedCases": "24 / 25",
    "code": "// Solution for Combination Sum in Python 3\n// Submission ID: SUB-1018\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1017",
    "problemId": 41,
    "problemSlug": "permutations",
    "problemTitle": "Permutations",
    "difficulty": "Medium",
    "verdict": "Accepted",
    "language": "C++17",
    "runtime": "53 ms",
    "memory": "19.9 MB",
    "submittedAt": "10 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Permutations in C++17\n// Submission ID: SUB-1017\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1016",
    "problemId": 42,
    "problemSlug": "rotate-image",
    "problemTitle": "Rotate Image",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "20.2 MB",
    "submittedAt": "10 days ago",
    "passedCases": "22 / 25",
    "code": "// Solution for Rotate Image in JavaScript\n// Submission ID: SUB-1016\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1015",
    "problemId": 43,
    "problemSlug": "group-anagrams",
    "problemTitle": "Group Anagrams",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "Go",
    "runtime": "> 1000 ms",
    "memory": "20.5 MB",
    "submittedAt": "11 days ago",
    "passedCases": "21 / 25",
    "code": "// Solution for Group Anagrams in Go\n// Submission ID: SUB-1015\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1014",
    "problemId": 44,
    "problemSlug": "jump-game",
    "problemTitle": "Jump Game",
    "difficulty": "Medium",
    "verdict": "Runtime Error",
    "language": "Rust",
    "runtime": "N/A",
    "memory": "20.8 MB",
    "submittedAt": "11 days ago",
    "passedCases": "20 / 25",
    "code": "// Solution for Jump Game in Rust\n// Submission ID: SUB-1014\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1013",
    "problemId": 45,
    "problemSlug": "unique-paths",
    "problemTitle": "Unique Paths",
    "difficulty": "Medium",
    "verdict": "Compile Error",
    "language": "Java",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "11 days ago",
    "passedCases": "19 / 25",
    "code": "// Solution for Unique Paths in Java\n// Submission ID: SUB-1013\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1012",
    "problemId": 46,
    "problemSlug": "minimum-path-sum",
    "problemTitle": "Minimum Path Sum",
    "difficulty": "Medium",
    "verdict": "Accepted",
    "language": "Python 3",
    "runtime": "28 ms",
    "memory": "21.4 MB",
    "submittedAt": "12 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Minimum Path Sum in Python 3\n// Submission ID: SUB-1012\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1011",
    "problemId": 47,
    "problemSlug": "word-search",
    "problemTitle": "Word Search",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "21.7 MB",
    "submittedAt": "12 days ago",
    "passedCases": "17 / 25",
    "code": "// Solution for Word Search in C++17\n// Submission ID: SUB-1011\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1010",
    "problemId": 48,
    "problemSlug": "validate-bst",
    "problemTitle": "Validate Binary Search Tree",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "JavaScript",
    "runtime": "> 1000 ms",
    "memory": "22.0 MB",
    "submittedAt": "12 days ago",
    "passedCases": "16 / 25",
    "code": "// Solution for Validate Binary Search Tree in JavaScript\n// Submission ID: SUB-1010\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1009",
    "problemId": 49,
    "problemSlug": "kth-largest-element",
    "problemTitle": "Kth Largest Element in an Array",
    "difficulty": "Medium",
    "verdict": "Runtime Error",
    "language": "Go",
    "runtime": "N/A",
    "memory": "22.3 MB",
    "submittedAt": "13 days ago",
    "passedCases": "15 / 25",
    "code": "// Solution for Kth Largest Element in an Array in Go\n// Submission ID: SUB-1009\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1008",
    "problemId": 50,
    "problemSlug": "top-k-frequent-elements",
    "problemTitle": "Top K Frequent Elements",
    "difficulty": "Medium",
    "verdict": "Compile Error",
    "language": "Rust",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "13 days ago",
    "passedCases": "14 / 25",
    "code": "// Solution for Top K Frequent Elements in Rust\n// Submission ID: SUB-1008\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1007",
    "problemId": 51,
    "problemSlug": "course-schedule",
    "problemTitle": "Course Schedule",
    "difficulty": "Medium",
    "verdict": "Accepted",
    "language": "Java",
    "runtime": "43 ms",
    "memory": "22.9 MB",
    "submittedAt": "13 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Course Schedule in Java\n// Submission ID: SUB-1007\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1006",
    "problemId": 52,
    "problemSlug": "product-of-array-except-self",
    "problemTitle": "Product of Array Except Self",
    "difficulty": "Medium",
    "verdict": "Wrong Answer",
    "language": "Python 3",
    "runtime": "N/A",
    "memory": "23.2 MB",
    "submittedAt": "14 days ago",
    "passedCases": "24 / 25",
    "code": "// Solution for Product of Array Except Self in Python 3\n// Submission ID: SUB-1006\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1005",
    "problemId": 53,
    "problemSlug": "house-robber",
    "problemTitle": "House Robber",
    "difficulty": "Medium",
    "verdict": "Time Limit Exceeded",
    "language": "C++17",
    "runtime": "> 1000 ms",
    "memory": "23.5 MB",
    "submittedAt": "14 days ago",
    "passedCases": "23 / 25",
    "code": "// Solution for House Robber in C++17\n// Submission ID: SUB-1005\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1004",
    "problemId": 54,
    "problemSlug": "number-of-provinces",
    "problemTitle": "Number of Provinces",
    "difficulty": "Medium",
    "verdict": "Runtime Error",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "23.8 MB",
    "submittedAt": "14 days ago",
    "passedCases": "22 / 25",
    "code": "// Solution for Number of Provinces in JavaScript\n// Submission ID: SUB-1004\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1003",
    "problemId": 55,
    "problemSlug": "decode-ways",
    "problemTitle": "Decode Ways",
    "difficulty": "Medium",
    "verdict": "Compile Error",
    "language": "Go",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "15 days ago",
    "passedCases": "21 / 25",
    "code": "// Solution for Decode Ways in Go\n// Submission ID: SUB-1003\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1002",
    "problemId": 56,
    "problemSlug": "trapping-rain-water",
    "problemTitle": "Trapping Rain Water",
    "difficulty": "Hard",
    "verdict": "Accepted",
    "language": "Rust",
    "runtime": "18 ms",
    "memory": "24.4 MB",
    "submittedAt": "15 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Trapping Rain Water in Rust\n// Submission ID: SUB-1002\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1001",
    "problemId": 57,
    "problemSlug": "n-queens",
    "problemTitle": "N-Queens",
    "difficulty": "Hard",
    "verdict": "Wrong Answer",
    "language": "Java",
    "runtime": "N/A",
    "memory": "24.7 MB",
    "submittedAt": "15 days ago",
    "passedCases": "19 / 25",
    "code": "// Solution for N-Queens in Java\n// Submission ID: SUB-1001\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-1000",
    "problemId": 58,
    "problemSlug": "merge-k-sorted-lists",
    "problemTitle": "Merge k Sorted Lists",
    "difficulty": "Hard",
    "verdict": "Time Limit Exceeded",
    "language": "Python 3",
    "runtime": "> 1000 ms",
    "memory": "25.0 MB",
    "submittedAt": "16 days ago",
    "passedCases": "18 / 25",
    "code": "// Solution for Merge k Sorted Lists in Python 3\n// Submission ID: SUB-1000\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-999",
    "problemId": 59,
    "problemSlug": "edit-distance",
    "problemTitle": "Edit Distance",
    "difficulty": "Hard",
    "verdict": "Runtime Error",
    "language": "C++17",
    "runtime": "N/A",
    "memory": "25.3 MB",
    "submittedAt": "16 days ago",
    "passedCases": "17 / 25",
    "code": "// Solution for Edit Distance in C++17\n// Submission ID: SUB-999\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-998",
    "problemId": 60,
    "problemSlug": "first-missing-positive",
    "problemTitle": "First Missing Positive",
    "difficulty": "Hard",
    "verdict": "Compile Error",
    "language": "JavaScript",
    "runtime": "N/A",
    "memory": "N/A",
    "submittedAt": "16 days ago",
    "passedCases": "16 / 25",
    "code": "// Solution for First Missing Positive in JavaScript\n// Submission ID: SUB-998\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-997",
    "problemId": 61,
    "problemSlug": "longest-valid-parentheses",
    "problemTitle": "Longest Valid Parentheses",
    "difficulty": "Hard",
    "verdict": "Accepted",
    "language": "Go",
    "runtime": "33 ms",
    "memory": "25.9 MB",
    "submittedAt": "17 days ago",
    "passedCases": "25 / 25",
    "code": "// Solution for Longest Valid Parentheses in Go\n// Submission ID: SUB-997\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-996",
    "problemId": 62,
    "problemSlug": "regular-expression-matching",
    "problemTitle": "Regular Expression Matching",
    "difficulty": "Hard",
    "verdict": "Wrong Answer",
    "language": "Rust",
    "runtime": "N/A",
    "memory": "26.2 MB",
    "submittedAt": "17 days ago",
    "passedCases": "14 / 25",
    "code": "// Solution for Regular Expression Matching in Rust\n// Submission ID: SUB-996\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-995",
    "problemId": 63,
    "problemSlug": "sliding-window-maximum",
    "problemTitle": "Sliding Window Maximum",
    "difficulty": "Hard",
    "verdict": "Time Limit Exceeded",
    "language": "Java",
    "runtime": "> 1000 ms",
    "memory": "26.5 MB",
    "submittedAt": "17 days ago",
    "passedCases": "13 / 25",
    "code": "// Solution for Sliding Window Maximum in Java\n// Submission ID: SUB-995\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  },
  {
    "id": "SUB-994",
    "problemId": 64,
    "problemSlug": "serialize-deserialize-binary-tree",
    "problemTitle": "Serialize and Deserialize Binary Tree",
    "difficulty": "Hard",
    "verdict": "Runtime Error",
    "language": "Python 3",
    "runtime": "N/A",
    "memory": "26.8 MB",
    "submittedAt": "18 days ago",
    "passedCases": "24 / 25",
    "code": "// Solution for Serialize and Deserialize Binary Tree in Python 3\n// Submission ID: SUB-994\nfunction solve() {\n    // Implementation logic\n    return 0;\n}"
  }
]

export function getSolvedSlugs(): string[] {
  const result = safeGet<string[]>('solved_slugs', ['hello-world', 'two-sum'])
  return Array.isArray(result) ? result : ['hello-world', 'two-sum']
}

export function markProblemSolved(slug: string): string[] {
  const current = getSolvedSlugs()
  const next = current.includes(slug) ? current : [...current, slug]
  safeSet('solved_slugs', next)
  window.dispatchEvent(new Event('codecampus:progress'))
  return next
}

export function getSubmissions(): SubmissionEntry[] {
  const result = safeGet<SubmissionEntry[]>('submissions_v2', INITIAL_SUBMISSIONS)
  return Array.isArray(result) && result.length > 0 ? result : INITIAL_SUBMISSIONS
}

export function addSubmission(entry: SubmissionEntry): SubmissionEntry[] {
  const current = getSubmissions()
  const next = [entry, ...current]
  safeSet('submissions_v2', next)
  window.dispatchEvent(new Event('codecampus:progress'))
  return next
}
