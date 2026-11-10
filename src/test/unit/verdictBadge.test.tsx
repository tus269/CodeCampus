import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VerdictBadge } from '../../components/common/VerdictBadge'
import { SubmissionVerdict } from '../../types'

describe('VerdictBadge Component', () => {
  it('hiển thị đúng biểu tượng, class và nhãn cho trạng thái Accepted', () => {
    const { container } = render(<VerdictBadge verdict="Accepted" />)
    expect(screen.getByText('Accepted')).toBeDefined()
    expect(screen.getByText('✓')).toBeDefined()
    expect(container.querySelector('.status-ac')).toBeDefined()
  })

  it('hiển thị đúng cho trạng thái Wrong Answer', () => {
    const { container } = render(<VerdictBadge verdict="Wrong Answer" />)
    expect(screen.getByText('Wrong Answer')).toBeDefined()
    expect(screen.getByText('✗')).toBeDefined()
    expect(container.querySelector('.status-wa')).toBeDefined()
  })

  it('hiển thị đúng cho trạng thái Time Limit Exceeded', () => {
    const { container } = render(<VerdictBadge verdict="Time Limit Exceeded" />)
    expect(screen.getByText('Time Limit Exceeded')).toBeDefined()
    expect(screen.getByText('⏱')).toBeDefined()
    expect(container.querySelector('.status-tle')).toBeDefined()
  })

  it('hiển thị đúng cho trạng thái Pending', () => {
    const { container } = render(<VerdictBadge verdict="Pending" />)
    expect(screen.getByText('Pending')).toBeDefined()
    expect(screen.getByText('⏳')).toBeDefined()
    expect(container.querySelector('.status-pending')).toBeDefined()
  })

  it('hiển thị đúng icon quay spinner cho trạng thái Judging', () => {
    const { container } = render(<VerdictBadge verdict="Judging" />)
    expect(screen.getByText('Đang chấm…')).toBeDefined()
    expect(screen.getByText('⟳')).toBeDefined()
    expect(container.querySelector('.status-judging')).toBeDefined()
    expect(container.querySelector('.verdict-spin')).toBeDefined()
  })

  it('hỗ trợ đầy đủ tất cả các verdict trong hệ thống OJ', () => {
    const allVerdicts: SubmissionVerdict[] = [
      'Accepted',
      'Wrong Answer',
      'Time Limit Exceeded',
      'Runtime Error',
      'Compile Error',
      'Pending',
      'Judging',
    ]

    allVerdicts.forEach((verdict) => {
      const { container } = render(<VerdictBadge verdict={verdict} />)
      expect(container.querySelector('.verdict-badge')).toBeDefined()
    })
  })
})
