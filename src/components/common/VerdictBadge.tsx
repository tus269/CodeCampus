import { SubmissionVerdict } from '../../types'

const VERDICT_META: Record<
  SubmissionVerdict,
  { icon: string; cls: string; label: string; spin?: boolean }
> = {
  Accepted: { icon: '✓', cls: 'status-ac', label: 'Accepted' },
  'Wrong Answer': { icon: '✗', cls: 'status-wa', label: 'Wrong Answer' },
  'Time Limit Exceeded': { icon: '⏱', cls: 'status-tle', label: 'Time Limit Exceeded' },
  'Runtime Error': { icon: '!', cls: 'status-re', label: 'Runtime Error' },
  'Compile Error': { icon: '⚙', cls: 'status-ce', label: 'Compile Error' },
  Pending: { icon: '⏳', cls: 'status-pending', label: 'Pending' },
  Judging: { icon: '⟳', cls: 'status-judging', label: 'Đang chấm…', spin: true },
}

export interface VerdictBadgeProps {
  verdict: SubmissionVerdict
  className?: string
}

export function VerdictBadge({ verdict, className = '' }: VerdictBadgeProps) {
  const meta = VERDICT_META[verdict] || VERDICT_META.Accepted
  return (
    <span className={`verdict-badge ${meta.cls} ${className}`.trim()} role="status">
      <b className={meta.spin ? 'verdict-spin' : ''} aria-hidden="true">
        {meta.icon}
      </b>{' '}
      <span>{meta.label}</span>
    </span>
  )
}
