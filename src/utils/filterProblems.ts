import { localize, localizeTopic, Problem } from '../types'

export interface ProblemFilterCriteria {
  query?: string
  difficulty?: string
  topic?: string
  status?: 'All' | 'Solved' | 'Unsolved'
  solvedSlugs?: string[]
}

export function filterProblems(problems: Problem[], criteria: ProblemFilterCriteria = {}): Problem[] {
  const {
    query = '',
    difficulty = 'All',
    topic = 'All Topics',
    status = 'All',
    solvedSlugs = [],
  } = criteria
  const q = query.toLowerCase().trim()

  return problems.filter((p) => {
    const isSolved = solvedSlugs.includes(p.slug) || Boolean(p.solved)
    const titleVi = localize(p.title, 'vi').toLowerCase()
    const titleEn = localize(p.title, 'en').toLowerCase()
    const matchesQuery =
      !q ||
      titleVi.includes(q) ||
      titleEn.includes(q) ||
      p.tags.some(
        (t) =>
          t.toLowerCase().includes(q) ||
          localizeTopic(t, 'vi').toLowerCase().includes(q)
      )
    const matchesDiff = difficulty === 'All' || p.difficulty === difficulty
    const matchesTopic = topic === 'All Topics' || p.tags.includes(topic)
    const matchesStatus =
      status === 'All' || (status === 'Solved' ? isSolved : !isSolved)
    return matchesQuery && matchesDiff && matchesTopic && matchesStatus
  })
}
