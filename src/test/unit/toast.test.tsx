import { act, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ToastProvider, useToast } from '../../hooks/useToast'

describe('useToast & ToastProvider', () => {
  it('renders children and provides toast methods', () => {
    const { result } = renderHook(() => useToast(), {
      wrapper: ({ children }) => <ToastProvider>{children}</ToastProvider>,
    })

    expect(typeof result.current.showToast).toBe('function')
    expect(typeof result.current.success).toBe('function')
    expect(typeof result.current.error).toBe('function')
    expect(typeof result.current.xp).toBe('function')
  })

  it('displays a toast message and limits to maximum 3 items', () => {
    function TestComponent() {
      const toast = useToast()
      return (
        <div>
          <button type="button" onClick={() => toast.success('Toast 1')}>Add 1</button>
          <button type="button" onClick={() => toast.error('Toast 2')}>Add 2</button>
          <button type="button" onClick={() => toast.info('Toast 3')}>Add 3</button>
          <button type="button" onClick={() => toast.xp(50, 'Toast 4')}>Add 4</button>
        </div>
      )
    }

    render(
      <ToastProvider>
        <TestComponent />
      </ToastProvider>
    )

    const btn1 = screen.getByText('Add 1')
    const btn2 = screen.getByText('Add 2')
    const btn3 = screen.getByText('Add 3')
    const btn4 = screen.getByText('Add 4')

    act(() => {
      btn1.click()
      btn2.click()
      btn3.click()
    })

    expect(screen.getByText('Toast 1')).toBeDefined()
    expect(screen.getByText('Toast 2')).toBeDefined()
    expect(screen.getByText('Toast 3')).toBeDefined()

    // Adding 4th toast drops oldest (Toast 1) to respect max 3 constraint
    act(() => {
      btn4.click()
    })

    expect(screen.queryByText('Toast 1')).toBeNull()
    expect(screen.getByText('Toast 2')).toBeDefined()
    expect(screen.getByText('Toast 3')).toBeDefined()
    expect(screen.getByText('+50 XP Nhận được!')).toBeDefined()
  })

  it('has role="status" and aria-live="polite" on the toast container', () => {
    const { container } = render(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>
    )

    const liveRegion = container.querySelector('[role="status"][aria-live="polite"]')
    expect(liveRegion).not.toBeNull()
  })
})
