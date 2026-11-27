import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { problems } from '../data/problems'
import { getSolvedSlugs } from '../utils/solvedSlugs'

export interface ProgressionState {
  solvedSlugs: string[]
  solvedCount: number
  totalXp: number
  level: number
  /** XP earned inside the current level and the XP span of one level (for progress bars) */
  xpIntoLevel: number
  xpPerLevel: number
  formattedXp: string
}

/** Must match the server (server/routes/auth.routes.js formatPublicUser). */
export const XP_PER_LEVEL = 150
const DEFAULT_PROBLEM_XP = 40
const PROBLEM_XP = new Map(problems.map((p) => [p.slug, p.xp]))

/**
 * Progression derived from the set of solved problems, using the same rules as the server:
 * XP = sum of each distinct solved problem's XP, level = 1 + floor(XP / 150).
 */
export function calculateProgression(slugs: string[]): ProgressionState {
  const unique = Array.from(new Set(slugs))
  const totalXp = unique.reduce((sum, slug) => sum + (PROBLEM_XP.get(slug) || DEFAULT_PROBLEM_XP), 0)
  const level = 1 + Math.floor(totalXp / XP_PER_LEVEL)
  const formattedXp = totalXp >= 1000 ? `${(totalXp / 1000).toFixed(1)}k` : String(totalXp)

  return {
    solvedSlugs: unique,
    solvedCount: unique.length,
    totalXp,
    level,
    xpIntoLevel: totalXp % XP_PER_LEVEL,
    xpPerLevel: XP_PER_LEVEL,
    formattedXp,
  }
}

const ProgressionContext = createContext<ProgressionState | null>(null)

export function ProgressionProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>(() => getSolvedSlugs())

  useEffect(() => {
    const handleProgress = () => {
      const nextSlugs = getSolvedSlugs()
      setSlugs((prev) => {
        if (
          prev.length === nextSlugs.length &&
          prev.every((slug, i) => slug === nextSlugs[i])
        ) {
          return prev
        }
        return nextSlugs
      })
    }

    window.addEventListener('codecampus:progress', handleProgress)
    window.addEventListener('storage', handleProgress)
    return () => {
      window.removeEventListener('codecampus:progress', handleProgress)
      window.removeEventListener('storage', handleProgress)
    }
  }, [])

  const value = useMemo(() => calculateProgression(slugs), [slugs])

  return (
    <ProgressionContext.Provider value={value}>
      {children}
    </ProgressionContext.Provider>
  )
}

/**
 * Hook truy xuất toàn bộ trạng thái tiến trình người chơi (XP, Level, Solved Count).
 * Chỉ render lại khi các giá trị tiến trình này thực sự thay đổi.
 */
export function useProgression(): ProgressionState {
  const ctx = useContext(ProgressionContext)
  if (!ctx) {
    // Fallback an toàn nếu component nằm ngoài Provider
    const fallbackSlugs = getSolvedSlugs()
    return calculateProgression(fallbackSlugs)
  }
  return ctx
}

/**
 * Selector hook cho phép component chỉ re-render khi giá trị chọn lọc thay đổi.
 */
export function useProgressionSelector<T>(
  selector: (state: ProgressionState) => T,
  isEqual: (a: T, b: T) => boolean = (a, b) => a === b
): T {
  const fullState = useProgression()
  const selected = selector(fullState)
  const prevRef = useRef<T>(selected)

  const value = useMemo(() => {
    if (isEqual(prevRef.current, selected)) {
      return prevRef.current
    }
    prevRef.current = selected
    return selected
  }, [selected, isEqual])

  return value
}
