import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Header } from '../../components/layout/Header'
import { ProgressionProvider, ThemeProvider } from '../../hooks'
import { LanguageProvider, localize } from '../../i18n'
import { AuthPage } from '../../pages/AuthPage'
import { ContestsPage } from '../../pages/ContestsPage'
import { HomePage } from '../../pages/HomePage'
import { ProblemsPage } from '../../pages/ProblemsPage'
import { ProfilePage } from '../../pages/ProfilePage'
import { SettingsPage } from '../../pages/SettingsPage'
import { en } from '../../i18n/en'
import { learnTracks } from '../../data/learn'

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ProgressionProvider>{ui}</ProgressionProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}

describe('UI Declutter & Progressive Disclosure (Distill Pass)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ user: null, problems: [], leaderboard: [], posts: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    )
  })

  it('keeps Header clean: removes decorative live clock, redundant CTA, and collapses theme switch into 1 icon button', () => {
    const { container } = render(wrap(<Header />))
    expect(container.querySelector('.live-time-pill')).toBeNull()
    expect(container.querySelector('.header-cta-btn')).toBeNull()
    expect(container.querySelectorAll('.theme-toggle-single').length).toBe(1)
  })

  it('streamlines HomePage: removes overlapping hero HUD bar, redundant 3-pillar cards, and fictional Wall of Love reviews', () => {
    const { container } = render(wrap(<HomePage />))
    expect(container.querySelector('.cdx-hero-hud-bar')).toBeNull()
    expect(container.querySelector('.cdx-pillars-section')).toBeNull()
    expect(container.querySelector('.cdx-reviews-grid')).toBeNull()
    expect(container.querySelector('.cdx-landscape-hero')).not.toBeNull()
    expect(container.querySelector('.cdx-course-grid')).not.toBeNull()
    expect(container.querySelector('.cdx-daily-band')).not.toBeNull()
  })

  it('caps ProblemsPage topic pills to top 8 + All initially and expands cleanly on click', async () => {
    const { container } = render(wrap(<ProblemsPage />))
    const initialPills = container.querySelectorAll('.topic-pill:not(.topic-pill-toggle)')
    expect(initialPills.length).toBeLessThanOrEqual(9)

    const toggleBtn = container.querySelector('.topic-pill-toggle') as HTMLButtonElement | null
    expect(toggleBtn).not.toBeNull()
    fireEvent.click(toggleBtn!)

    const expandedPills = container.querySelectorAll('.topic-pill:not(.topic-pill-toggle)')
    expect(expandedPills.length).toBeGreaterThan(9)
  })

  it('does not duplicate the featured live contest inside the contest list when filter is ALL', async () => {
    const { container } = render(wrap(<ContestsPage />))
    // Wait a tick for useFetch to resolve
    await screen.findByRole('heading', { level: 1 })
    const featuredTitle = container.querySelector('.contest-featured-body h2')?.textContent?.trim()
    const listTitles = Array.from(container.querySelectorAll('.contest-list .contest-card h3')).map(
      (el) => el.textContent?.trim()
    )
    expect(featuredTitle).toBeTruthy()
    expect(listTitles).not.toContain(featuredTitle)
  })

  it('organizes ProfilePage into focused Overview vs Account & Security tabs so settings stay out of the way', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('/api/auth/me')) {
          return new Response(
            JSON.stringify({
              user: {
                id: '7',
                username: 'clean_ui',
                displayName: 'Clean UI',
                email: 'clean@codecampus.edu',
                isDemo: false,
                avatarInitials: 'CU',
                solvedSlugs: ['two-sum'],
                xp: 40,
                level: 1,
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        }
        return new Response(JSON.stringify({}), { status: 200 })
      })
    )

    const { container } = render(wrap(<ProfilePage />))
    const tabs = await screen.findAllByRole('tab')
    expect(tabs.length).toBe(2)

    // Initially on Overview tab: security/password form is NOT cluttering the screen
    expect(container.querySelector('#profile-current-pw')).toBeNull()

    // Switch to Account & Security tab: forms appear cleanly
    fireEvent.click(tabs[1])
    expect(container.querySelector('#profile-current-pw')).not.toBeNull()
  })

  it('renders AuthPage as an expanded single-column card with a back button to the left of Logo', () => {
    const { container } = render(wrap(<AuthPage />))
    expect(container.querySelector('.auth-visual-pane')).toBeNull()
    expect(container.querySelector('.auth-card')).not.toBeNull()
    expect(container.querySelector('#auth-email')).not.toBeNull()
    expect(container.querySelector('#auth-password')).not.toBeNull()

    const authLogo = container.querySelector('.auth-logo')
    const backBtn = authLogo?.querySelector('.header-back-btn')
    const brand = authLogo?.querySelector('.brand')
    expect(backBtn).not.toBeNull()
    expect(brand).not.toBeNull()
    // Back button appears before (to the left of) Logo
    expect(backBtn!.compareDocumentPosition(brand!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows Header back button left of Logo on non-homepage routes only, and hides it on HomePage or when showBack={false}', () => {
    window.history.pushState({}, '', '/')
    const homeRender = render(wrap(<Header />))
    expect(homeRender.container.querySelector('.header-back-btn')).toBeNull()
    homeRender.unmount()

    window.history.pushState({}, '', '/problems')
    const subRender = render(wrap(<Header />))
    const group = subRender.container.querySelector('.header-brand-group')
    const backBtn = group?.querySelector('.header-back-btn')
    const brand = group?.querySelector('.brand')
    expect(backBtn).not.toBeNull()
    expect(brand).not.toBeNull()
    expect(backBtn!.compareDocumentPosition(brand!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    subRender.unmount()

    const optOutRender = render(wrap(<Header showBack={false} />))
    expect(optOutRender.container.querySelector('.header-back-btn')).toBeNull()
    optOutRender.unmount()
    window.history.pushState({}, '', '/')
  })

  it('uses original CodeCampus copy (no third-party Codédex/LeetCode brand mentions) and renders a balanced 2-column SettingsPage with live preview', () => {
    expect(en['learn.eyebrow']).not.toMatch(/cod[eé]dex|leetcode/i)
    for (const track of learnTracks) {
      expect(localize(track.description, 'en')).not.toMatch(/cod[eé]dex|leetcode/i)
      expect(localize(track.description, 'vi')).not.toMatch(/cod[eé]dex|leetcode/i)
    }

    const { container } = render(wrap(<SettingsPage />))
    expect(container.querySelector('.settings-grid')).not.toBeNull()
    expect(container.querySelector('.settings-preview-code')).not.toBeNull()
  })
})
