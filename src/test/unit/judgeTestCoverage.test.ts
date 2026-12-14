// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { closeDatabase, initDatabase } from '../../../server/db/sqlite.js'
// @ts-expect-error - server JS module does not ship .d.ts declarations
import { evaluateSubmission, getProblemTestCases } from '../../../server/judge/evaluator.js'
import { problems as frontendProblems } from '../../data/problems'

describe('Judge fails closed & every problem has test cases', () => {
  let tmpDir: string
  let dbPath: string
  let db: ReturnType<typeof initDatabase>

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codecampus-p0-data-'))
    dbPath = path.join(tmpDir, 'p0.sqlite')
    db = (await initDatabase(dbPath))
  })

  afterAll(async () => {
    await closeDatabase(dbPath)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('fails closed (NEVER Accepted) when JS submission has 0 test cases', async () => {
    const verdict = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve() { return 123; }',
      testCases: [],
      timeLimitMs: 1000,
    })

    expect(verdict.verdict).not.toBe('Accepted')
    expect(verdict.resultCode).not.toBe(0)
    expect(verdict.passedCount).toBe(0)
    expect(verdict.totalCount).toBe(0)
  })

  it('fails closed (NEVER Accepted) when Python 3 submission has 0 test cases', async () => {
    const verdict = await evaluateSubmission({
      language: 'Python 3',
      code: 'def solve():\n    return 123\n',
      testCases: [],
      timeLimitMs: 1000,
    })

    expect(verdict.verdict).not.toBe('Accepted')
    expect(verdict.resultCode).not.toBe(0)
    expect(verdict.passedCount).toBe(0)
    expect(verdict.totalCount).toBe(0)
  })

  it('seeds all 65 frontend problems into SQLite with matching IDs, slugs, and sample+hidden test cases', async () => {
    expect(frontendProblems.length).toBe(65)

    const dbProblems = (await db.all('SELECT id, slug FROM problems ORDER BY id ASC')) as Array<{ id: number; slug: string }>
    const byId = new Map(dbProblems.map((p) => [Number(p.id), p.slug]))

    const missingProblems: string[] = []
    const missingSamples: string[] = []
    const missingHidden: string[] = []

    for (const fe of frontendProblems) {
      if (byId.get(fe.id) !== fe.slug) {
        missingProblems.push(`${fe.id}:${fe.slug}`)
        continue
      }
      const allCases = (await getProblemTestCases(db, fe.id, { sampleOnly: false }))
      const sampleCases = allCases.filter((c: { isSample: boolean }) => c.isSample)
      const hiddenCases = allCases.filter((c: { isSample: boolean }) => !c.isSample)
      if (sampleCases.length === 0) missingSamples.push(`${fe.id}:${fe.slug}`)
      if (hiddenCases.length === 0) missingHidden.push(`${fe.id}:${fe.slug}`)
    }

    expect(missingProblems).toEqual([])
    expect(missingSamples).toEqual([])
    expect(missingHidden).toEqual([])
  })

  it('grades newly seeded problems accurately (accepts correct code, rejects wrong code)', async () => {
    // Problem #5: Reverse Linked List (represented as array of values)
    const revCases = (await getProblemTestCases(db, 5, { sampleOnly: false }))
    const wrongRev = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve(head) { return head; }',
      testCases: revCases,
      timeLimitMs: 1000,
    })
    expect(wrongRev.verdict).toBe('Wrong Answer')

    const rightRev = await evaluateSubmission({
      language: 'JavaScript',
      code: 'function solve(head) { return [...head].reverse(); }',
      testCases: revCases,
      timeLimitMs: 1000,
    })
    expect(rightRev.verdict).toBe('Accepted')

    // Problem #63: Sliding Window Maximum
    const swmCases = (await getProblemTestCases(db, 63, { sampleOnly: false }))
    const rightSwm = await evaluateSubmission({
      language: 'Python 3',
      code: `from collections import deque
def solve(nums, k):
    dq, res = deque(), []
    for i, x in enumerate(nums):
        while dq and dq[0] <= i - k:
            dq.popleft()
        while dq and nums[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            res.append(nums[dq[0]])
    return res
`,
      testCases: swmCases,
      timeLimitMs: 1000,
    })
    expect(rightSwm.verdict).toBe('Accepted')
  })
})
