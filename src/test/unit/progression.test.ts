// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { problems } from '../../data/problems'
import { XP_PER_LEVEL, calculateProgression } from '../../hooks/useProgression'

const xpOf = (slug: string) => problems.find((p) => p.slug === slug)!.xp

describe('Progression & XP/Level calculation (same rules as the server)', () => {
  it('starts a new player at level 1 with 0 XP', () => {
    const p = calculateProgression([])
    expect(p.totalXp).toBe(0)
    expect(p.level).toBe(1)
    expect(p.solvedCount).toBe(0)
    expect(p.formattedXp).toBe('0')
    expect(p.xpIntoLevel).toBe(0)
    expect(p.xpPerLevel).toBe(XP_PER_LEVEL)
  })

  it('sums each solved problem’s own XP and derives level = 1 + floor(XP / 150)', () => {
    const slugs = ['hello-world', 'two-sum', 'maximum-subarray']
    const expectedXp = slugs.reduce((s, slug) => s + xpOf(slug), 0)
    const p = calculateProgression(slugs)
    expect(p.totalXp).toBe(expectedXp)
    expect(p.level).toBe(1 + Math.floor(expectedXp / 150))
    expect(p.xpIntoLevel).toBe(expectedXp % 150)
  })

  it('counts a problem solved several times only once', () => {
    const once = calculateProgression(['two-sum'])
    const twice = calculateProgression(['two-sum', 'two-sum'])
    expect(twice.totalXp).toBe(once.totalXp)
    expect(twice.solvedCount).toBe(1)
  })

  it('formats large XP compactly', () => {
    const all = calculateProgression(problems.map((p) => p.slug))
    expect(all.totalXp).toBe(problems.reduce((s, p) => s + p.xp, 0))
    expect(all.formattedXp).toMatch(/^\d+\.\dk$/)
  })
})
