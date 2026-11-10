import { Difficulty } from '../../types'
import { DifficultyBadge } from './DifficultyBadge'

export interface BadgeProps {
  difficulty: Difficulty
  className?: string
}

export function Badge({ difficulty, className = '' }: BadgeProps) {
  return <DifficultyBadge difficulty={difficulty} className={className} />
}

export { DifficultyBadge }
