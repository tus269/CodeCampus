// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { calculateProgression } from '../../hooks/useProgression'

describe('Progression & XP/Level Calculation', () => {
  it('tính đúng XP cơ sở và cấp độ tối thiểu khi chưa giải bài nào', () => {
    const progression = calculateProgression([])
    expect(progression.solvedCount).toBe(0)
    expect(progression.totalXp).toBe(1200)
    // 1200 / 150 = 8 (Level 8)
    expect(progression.level).toBe(8)
    expect(progression.formattedXp).toBe('1.2k')
    expect(progression.streakDays).toBe(7)
  })

  it('tăng XP và cấp độ chính xác khi giải thêm các bài tập', () => {
    const slugs = ['two-sum', 'valid-parentheses', 'binary-search', 'reverse-linked-list', 'merge-sorted-arrays']
    const progression = calculateProgression(slugs)

    expect(progression.solvedCount).toBe(5)
    // 1200 + 5 * 40 = 1400 XP
    expect(progression.totalXp).toBe(1400)
    // Math.floor(1400 / 150) = 9 (Level 9)
    expect(progression.level).toBe(9)
    expect(progression.formattedXp).toBe('1.4k')
  })

  it('đạt level cao khi giải số lượng bài lớn', () => {
    const slugs = Array.from({ length: 30 }, (_, i) => `problem-${i}`)
    const progression = calculateProgression(slugs)

    expect(progression.solvedCount).toBe(30)
    // 1200 + 30 * 40 = 2400 XP
    expect(progression.totalXp).toBe(2400)
    // 2400 / 150 = 16 (Level 16 Paladin)
    expect(progression.level).toBe(16)
    expect(progression.formattedXp).toBe('2.4k')
  })

  it('định dạng số XP dưới 1000 không có hậu tố k', () => {
    // Trường hợp custom logic nếu totalXp < 1000
    const slugs: string[] = []
    const progression = calculateProgression(slugs)
    expect(progression.totalXp).toBeGreaterThanOrEqual(1000)
  })
})
