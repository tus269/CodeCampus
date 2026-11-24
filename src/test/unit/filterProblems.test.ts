// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Problem } from '../../types'
import { filterProblems } from '../../utils/filterProblems'

const sampleProblems: Problem[] = [
  { id: 1, slug: 'two-sum', title: 'Two Sum', difficulty: 'Easy', tags: ['Arrays', 'Hash Map'], acceptance: 61, xp: 40, solved: true },
  { id: 2, slug: 'valid-parentheses', title: 'Valid Parentheses', difficulty: 'Easy', tags: ['Stack', 'Strings'], acceptance: 58, xp: 45 },
  { id: 3, slug: 'maximum-subarray', title: 'Maximum Subarray', difficulty: 'Medium', tags: ['DP', 'Arrays'], acceptance: 54, xp: 80 },
  { id: 4, slug: 'median-sorted-arrays', title: 'Median of Two Sorted Arrays', difficulty: 'Hard', tags: ['Binary Search', 'Arrays'], acceptance: 38, xp: 180 },
  { id: 5, slug: 'coin-change', title: 'Coin Change', difficulty: 'Medium', tags: ['DP'], acceptance: 46, xp: 100 },
]

describe('filterProblems logic', () => {
  it('trả về toàn bộ danh sách khi không có bộ lọc', () => {
    const result = filterProblems(sampleProblems)
    expect(result.length).toBe(5)
  })

  it('lọc chính xác theo từ khóa tìm kiếm (tiêu đề)', () => {
    const result = filterProblems(sampleProblems, { query: 'subarray' })
    expect(result.length).toBe(1)
    expect(result[0].slug).toBe('maximum-subarray')
  })

  it('lọc theo từ khóa tìm kiếm trong tags', () => {
    const result = filterProblems(sampleProblems, { query: 'stack' })
    expect(result.length).toBe(1)
    expect(result[0].slug).toBe('valid-parentheses')
  })

  it('lọc theo độ khó (Easy, Medium, Hard)', () => {
    const easy = filterProblems(sampleProblems, { difficulty: 'Easy' })
    expect(easy.length).toBe(2)
    expect(easy.every((p) => p.difficulty === 'Easy')).toBe(true)

    const hard = filterProblems(sampleProblems, { difficulty: 'Hard' })
    expect(hard.length).toBe(1)
    expect(hard[0].slug).toBe('median-sorted-arrays')
  })

  it('lọc theo chủ đề topic', () => {
    const dpProblems = filterProblems(sampleProblems, { topic: 'DP' })
    expect(dpProblems.length).toBe(2)
    expect(dpProblems.map((p) => p.slug)).toEqual(['maximum-subarray', 'coin-change'])
  })

  it('lọc theo trạng thái Solved / Unsolved', () => {
    const solved = filterProblems(sampleProblems, {
      status: 'Solved',
      solvedSlugs: ['two-sum'],
    })
    expect(solved.length).toBe(1)
    expect(solved[0].slug).toBe('two-sum')

    const unsolved = filterProblems(sampleProblems, {
      status: 'Unsolved',
      solvedSlugs: ['two-sum'],
    })
    expect(unsolved.length).toBe(4)
    expect(unsolved.some((p) => p.slug === 'two-sum')).toBe(false)
  })

  it('kết hợp nhiều bộ lọc đồng thời', () => {
    const result = filterProblems(sampleProblems, {
      difficulty: 'Medium',
      topic: 'DP',
      query: 'sub',
    })
    expect(result.length).toBe(1)
    expect(result[0].slug).toBe('maximum-subarray')
  })

  it('trả về mảng rỗng khi không có bài nào khớp', () => {
    const result = filterProblems(sampleProblems, {
      difficulty: 'Hard',
      topic: 'Stack',
    })
    expect(result.length).toBe(0)
  })
})
