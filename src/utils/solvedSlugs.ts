import { safeGet, safeSet } from './storage'

const GUEST_DEFAULT_SOLVED = ['hello-world', 'two-sum']

export function getActiveUserScope(): string {
  const scope = safeGet<string | null>('auth_scope', null)
  if (scope && typeof scope === 'string') return scope
  const legacyUser = safeGet<{ id?: string } | null>('auth_user', null)
  return legacyUser?.id ? String(legacyUser.id) : 'guest'
}

export function getSolvedSlugs(): string[] {
  const scope = getActiveUserScope()
  const key = `solved_slugs:${scope}`
  const fallback = scope === 'guest' ? GUEST_DEFAULT_SOLVED : []
  const result = safeGet<string[]>(key, fallback)
  return Array.isArray(result) ? result : fallback
}

export function syncSolvedSlugsForUser(userId: string, serverSlugs: string[]): string[] {
  const key = `solved_slugs:${userId}`
  const current = safeGet<string[]>(key, [])
  const merged = Array.from(new Set([...(Array.isArray(current) ? current : []), ...serverSlugs]))
  safeSet(key, merged)
  window.dispatchEvent(new Event('codecampus:progress'))
  return merged
}

export function markProblemSolved(slug: string): string[] {
  const scope = getActiveUserScope()
  const key = `solved_slugs:${scope}`
  const current = getSolvedSlugs()
  const next = current.includes(slug) ? current : [...current, slug]
  safeSet(key, next)
  window.dispatchEvent(new Event('codecampus:progress'))
  return next
}
