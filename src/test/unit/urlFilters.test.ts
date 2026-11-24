// @vitest-environment node
import { describe, expect, it } from 'vitest'

describe('URL Filter synchronization logic', () => {
  it('parses valid and invalid query string parameters correctly', () => {
    const parseTestParams = (search: string) => {
      const params = new URLSearchParams(search)
      const q = params.get('q') || ''

      const rawDiff = params.get('difficulty') || 'All'
      const validDiffs = ['Easy', 'Medium', 'Hard']
      const diff = validDiffs.includes(rawDiff) ? rawDiff : 'All'

      const rawStatus = params.get('status') || 'All'
      const validStatuses = ['Solved', 'Unsolved']
      const status = validStatuses.includes(rawStatus) ? rawStatus : 'All'

      const rawView = params.get('view') || 'cards'
      const view = rawView === 'table' ? 'table' : 'cards'

      return { q, diff, status, view }
    }

    // Valid parameters
    const valid = parseTestParams('?q=two+sum&difficulty=Easy&status=Solved&view=table')
    expect(valid.q).toBe('two sum')
    expect(valid.diff).toBe('Easy')
    expect(valid.status).toBe('Solved')
    expect(valid.view).toBe('table')

    // Invalid parameters fall back safely
    const invalid = parseTestParams('?difficulty=SuperHard&status=Random&view=grid3d')
    expect(invalid.diff).toBe('All')
    expect(invalid.status).toBe('All')
    expect(invalid.view).toBe('cards')
  })

  it('builds canonical search query strings', () => {
    const buildQueryString = (filters: {
      difficulty: string
      status: string
      tag: string
      q: string
      view: string
    }) => {
      const params = new URLSearchParams()
      if (filters.difficulty !== 'All') params.set('difficulty', filters.difficulty)
      if (filters.status !== 'All') params.set('status', filters.status)
      if (filters.tag !== 'All Topics') params.set('tag', filters.tag)
      if (filters.q.trim()) params.set('q', filters.q.trim())
      if (filters.view !== 'cards') params.set('view', filters.view)
      return params.toString()
    }

    const emptyQs = buildQueryString({
      difficulty: 'All',
      status: 'All',
      tag: 'All Topics',
      q: '',
      view: 'cards',
    })
    expect(emptyQs).toBe('')

    const filteredQs = buildQueryString({
      difficulty: 'Medium',
      status: 'Unsolved',
      tag: 'Dynamic Programming',
      q: 'knapsack',
      view: 'table',
    })
    expect(filteredQs).toContain('difficulty=Medium')
    expect(filteredQs).toContain('status=Unsolved')
    expect(filteredQs).toContain('tag=Dynamic+Programming')
    expect(filteredQs).toContain('q=knapsack')
    expect(filteredQs).toContain('view=table')
  })
})
