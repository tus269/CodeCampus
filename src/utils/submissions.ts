import { INITIAL_SUBMISSIONS } from '../data/initialSubmissions'
import { SubmissionEntry } from '../types'
import { getActiveUserScope, getSolvedSlugs, markProblemSolved } from './solvedSlugs'
import { safeGet, safeSet } from './storage'

export { INITIAL_SUBMISSIONS, getSolvedSlugs, markProblemSolved }

export function getSubmissions(): SubmissionEntry[] {
  const scope = getActiveUserScope()
  const key = `submissions_v2:${scope}`
  const fallback = scope === 'guest' ? INITIAL_SUBMISSIONS : []
  const result = safeGet<SubmissionEntry[]>(key, fallback)
  return Array.isArray(result) ? result : fallback
}

export function addSubmission(entry: SubmissionEntry): SubmissionEntry[] {
  const scope = getActiveUserScope()
  const key = `submissions_v2:${scope}`
  const current = getSubmissions()
  const next = [entry, ...current]
  safeSet(key, next)
  window.dispatchEvent(new Event('codecampus:progress'))
  return next
}
