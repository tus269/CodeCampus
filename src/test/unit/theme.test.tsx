import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider, useTheme } from '../../hooks/useTheme'
import { safeGet } from '../../utils/storage'

function ThemeTestConsumer() {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme()
  return (
    <div>
      <span data-testid="theme-mode">{theme}</span>
      <span data-testid="resolved-theme">{resolvedTheme}</span>
      <button onClick={() => setTheme('light')}>Set Light</button>
      <button onClick={() => setTheme('dark')}>Set Dark</button>
      <button onClick={() => setTheme('system')}>Set System</button>
      <button onClick={toggleTheme}>Toggle Theme</button>
    </div>
  )
}

describe('ThemeProvider & useTheme hook', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  it('khởi tạo với theme mặc định hoặc từ storage', () => {
    render(
      <ThemeProvider>
        <ThemeTestConsumer />
      </ThemeProvider>
    )

    expect(screen.getByTestId('theme-mode').textContent).toBe('system')
    expect(['light', 'dark']).toContain(screen.getByTestId('resolved-theme').textContent)
  })

  it('chuyển sang dark mode, cập nhật data-theme lên <html> và lưu vào storage', () => {
    render(
      <ThemeProvider>
        <ThemeTestConsumer />
      </ThemeProvider>
    )

    act(() => {
      screen.getByText('Set Dark').click()
    })

    expect(screen.getByTestId('theme-mode').textContent).toBe('dark')
    expect(screen.getByTestId('resolved-theme').textContent).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(safeGet('theme', '')).toBe('dark')
  })

  it('chuyển sang light mode, cập nhật data-theme lên <html> và lưu vào storage', () => {
    render(
      <ThemeProvider>
        <ThemeTestConsumer />
      </ThemeProvider>
    )

    act(() => {
      screen.getByText('Set Light').click()
    })

    expect(screen.getByTestId('theme-mode').textContent).toBe('light')
    expect(screen.getByTestId('resolved-theme').textContent).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(safeGet('theme', '')).toBe('light')
  })

  it('toggle qua lại giữa dark và light khi dùng toggleTheme()', () => {
    render(
      <ThemeProvider>
        <ThemeTestConsumer />
      </ThemeProvider>
    )

    act(() => {
      screen.getByText('Set Dark').click()
    })
    expect(screen.getByTestId('resolved-theme').textContent).toBe('dark')

    act(() => {
      screen.getByText('Toggle Theme').click()
    })
    expect(screen.getByTestId('resolved-theme').textContent).toBe('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})
