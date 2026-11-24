import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { getSolvedSlugs } from '../utils/solvedSlugs'

export interface ProgressionState {
  solvedSlugs: string[]
  solvedCount: number
  totalXp: number
  level: number
  streakDays: number
  formattedXp: string
}

export function calculateProgression(slugs: string[]): ProgressionState {
  const solvedCount = slugs.length
  const totalXp = 1200 + solvedCount * 40
  const level = Math.max(8, Math.floor(totalXp / 150))
  const formattedXp = totalXp >= 1000 ? `${(totalXp / 1000).toFixed(1)}k` : String(totalXp)

  return {
    solvedSlugs: slugs,
    solvedCount,
    totalXp,
    level,
    streakDays: 7,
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
 * Hook truy xuất toàn bộ trạng thái tiến trình người chơi (XP, Level, Streak, Solved Count).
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
