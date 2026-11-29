// File: server/config/contentIds.js
// Lesson and contest ids that exist in the frontend content (src/data/learn.ts, src/data/community.ts).
// Progress endpoints only accept these, so clients cannot store arbitrary ids without bound.
// src/test/unit/communityIntegrity.test.ts fails if this list drifts from the frontend data.

export const LESSON_IDS = new Set([
  'pf-1', 'pf-2', 'pf-3',
  'as-1', 'as-2', 'as-3',
  'ss-1', 'ss-2', 'ss-3',
  'sq-1', 'sq-2', 'sq-3',
  'tg-1', 'tg-2', 'tg-3',
  'dp-1', 'dp-2',
])

export const CONTEST_IDS = new Set([
  'weekly-arena-48',
  'biweekly-raid-19',
  'rookie-speedrun-12',
  'weekly-arena-47',
])
