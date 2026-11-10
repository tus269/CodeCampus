import { Difficulty } from '../../types'

export interface DifficultyBadgeProps {
  difficulty: Difficulty
  className?: string
}

export function DifficultyBadge({ difficulty, className = '' }: DifficultyBadgeProps) {
  return (
    <span className={`badge ${difficulty.toLowerCase()} ${className}`.trim()}>
      {difficulty}
    </span>
  )
}
