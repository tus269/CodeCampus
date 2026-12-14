import { useEffect, useRef, useState } from 'react'
import {
  Badge,
  Button,
  CodeEditor,
  HighlightedCode,
  Icon,
  Logo,
  Skeleton,
  VerdictBadge,
} from '../components/common'
import { ChatAssistant } from '../components/judge/ChatAssistant'
import { NotFoundPage } from './NotFoundPage'
import {
  type CodeLanguage,
  SUPPORTED_LANGUAGES,
  problemDetails,
  problems,
  starter,
  toSupportedLanguage,
} from '../data'
import {
  useFetch,
  useHotkeys,
  usePageMeta,
  useTheme,
  useToast,
  useUnsavedChanges,
} from '../hooks'
import {
  localize,
  localizeList,
  localizeRelativeTime,
  localizeTopic,
  useT,
} from '../i18n'
import { runInBrowser } from '../lib/browserJudge'
import { Problem, SubmissionVerdict } from '../types'
import {
  addSubmission,
  getSolvedSlugs,
  getSubmissions,
  go,
  markProblemSolved,
} from '../utils/router'
import { formatAcceptance } from '../utils/format'
import { getActiveUserScope } from '../utils/solvedSlugs'
import { safeGet, safeSet } from '../utils/storage'

type ProblemStatement = {
  description: string
  input_description: string
  output_description: string
  constraints_text: string
  time_limit: number
  memory_limit: number
  acceptance: number | null
  samples: { args: unknown[]; expected: unknown }[]
}

type BottomTab = 'case' | 'result' | 'ai'
const CHAT_MIN = 35
const CHAT_MAX = 75
const clampChatRatio = (ratio: number) => Math.min(CHAT_MAX, Math.max(CHAT_MIN, ratio))

export function WorkspacePage({ slug }: { slug: string }) {
  const problem = problems.find((p) => p.slug === slug)
  return problem ? <ProblemWorkspace key={slug} problem={problem} /> : <NotFoundPage />
}

function ProblemWorkspace({ problem }: { problem: Problem }) {
  const { t, language: uiLang } = useT()
  const problemTitle = localize(problem.title, uiLang)

  // Tiêu đề trang Workspace là tên bài tập
  usePageMeta({
    title: problemTitle,
    description: t('workspace.metaDesc', {
      title: problemTitle,
      difficulty: problem.difficulty,
    }),
  })

  const { data: statement, loading: statementLoading, error: statementError, retry: retryStatement } =
    useFetch<ProblemStatement>(async () => {
      const res = await fetch(`/api/problems/${encodeURIComponent(problem.slug)}`)
      if (!res.ok) throw new Error('Unable to load the problem statement')
      return (await res.json()).problem
    }, [problem.slug])

  const rawDetail = problemDetails[problem.slug]
  const detailSummary = rawDetail
    ? localize(rawDetail.summary, uiLang)
    : statement?.description
  const detailNote = rawDetail
    ? localize(rawDetail.note, uiLang)
    : null
  const detailConstraints = rawDetail
    ? localizeList(rawDetail.constraints, uiLang)
    : statement?.constraints_text ? [statement.constraints_text] : []
  const detailHint = rawDetail
    ? localize(rawDetail.hint, uiLang)
    : t('workspace.fallbackHint')

  const samples = statement
    ? statement.samples.map(({ args, expected }) => ({
        input: JSON.stringify(args),
        output: JSON.stringify(expected),
      }))
    : [rawDetail?.ex1, rawDetail?.ex2].flatMap((example) => {
        if (!example) return []
        const [input, output] = example.split('\n')
        return [{
          input: input.replace(/^Input:\s*/i, ''),
          output: output.replace(/^Output:\s*/i, ''),
        }]
      })

  const { resolvedTheme, toggleTheme } = useTheme()
  const [mobileTab, setMobileTab] = useState<'statement' | 'code' | 'result'>('statement')

  // Legacy saved values (e.g. 'C++17') fall back to a language the judge can grade
  const [language, setLanguage] = useState<CodeLanguage>(() =>
    toSupportedLanguage(safeGet<string>('default_lang', 'Python 3'))
  )
  const [fontSize] = useState(() => safeGet<number>('font_size', 14))
  const [leftTab, setLeftTab] = useState<'desc' | 'sub' | 'sol'>('desc')
  const [userScope, setUserScope] = useState(() => getActiveUserScope())
  const key = `codionl:${userScope}:${problem.slug}:${language}`
  const [code, setCode] = useState(() => safeGet<string>(key, starter[language]))
  const [lastSubmittedCode, setLastSubmittedCode] = useState<string | null>(null)
  const [tab, setTab] = useState<BottomTab | 'closed'>('case')
  const [chatOpened, setChatOpened] = useState(false)
  const [chatExpanded, setChatExpanded] = useState(false)
  const [chatRatio, setChatRatio] = useState(() =>
    clampChatRatio(Number(safeGet<number>('workspace_chat_ratio', 45)) || 45)
  )
  const chatDrag = useRef<{ y: number; ratio: number } | null>(null)
  const [running, setRunning] = useState(false)
  // A request that never produced a verdict (judge offline, rate limit, unsupported language,
  // network). Shown on its own so it is never mistaken for a Runtime Error in the user's code.
  const [systemError, setSystemError] = useState<string | null>(null)
  const [lastVerdict, setLastVerdict] = useState<{
    verdict: SubmissionVerdict
    isSubmit: boolean
    runtime: string
    memory: string
    passed: string
    output: string
    expected: string
    sampleInput: string
    detailMsg: string
  } | null>(null)
  const [isSolved, setIsSolved] = useState(() => getSolvedSlugs().includes(problem.slug))
  const [allSubmissions, setAllSubmissions] = useState(() => getSubmissions())

  // Cảnh báo rời trang: Chỉ cảnh báo khi code đã sửa và chưa được nộp thành công
  const isDirty = code !== starter[language] && code !== lastSubmittedCode
  useUnsavedChanges(isDirty, t('workspace.unsavedConfirm'))

  const toast = useToast()

  // 1. Quản lý Split-pane kéo thả tỷ lệ 25% - 75%
  const [splitRatio, setSplitRatio] = useState<number>(() => {
    const saved = safeGet<number>('workspace_split_ratio', 48)
    return Math.min(75, Math.max(25, Number(saved) || 48))
  })
  const [isResizing, setIsResizing] = useState(false)
  const workgridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    safeSet('workspace_split_ratio', splitRatio)
  }, [splitRatio])

  useEffect(() => {
    safeSet('workspace_chat_ratio', chatRatio)
  }, [chatRatio])

  const selectBottomTab = (next: BottomTab) => {
    if (next === 'ai') {
      setChatOpened(true)
      setMobileTab('result')
    }
    setTab(next)
  }

  const closeChat = () => {
    setTab('closed')
    setChatExpanded(false)
    setMobileTab('code')
    document.getElementById('workspace-chat-toggle')?.focus()
  }

  const handleChatResizeKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    setChatRatio((ratio) => {
      if (event.key === 'Home') return CHAT_MIN
      if (event.key === 'End') return CHAT_MAX
      return clampChatRatio(ratio + (event.key === 'ArrowUp' ? 5 : -5))
    })
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsResizing(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isResizing || !workgridRef.current) return
    const rect = workgridRef.current.getBoundingClientRect()
    const clientX = e.clientX
    const relativeX = clientX - rect.left
    const newRatio = (relativeX / rect.width) * 100
    const clamped = Math.min(75, Math.max(25, newRatio))
    setSplitRatio(clamped)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}
    setIsResizing(false)
  }

  const handleSeparatorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setSplitRatio((prev) => Math.max(25, prev - 2))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      setSplitRatio((prev) => Math.min(75, prev + 2))
    } else if (e.key === 'Home') {
      e.preventDefault()
      setSplitRatio(25)
    } else if (e.key === 'End') {
      e.preventDefault()
      setSplitRatio(75)
    }
  }

  // 2. Chế độ Toàn màn hình (Fullscreen)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const editorPanelRef = useRef<HTMLDivElement>(null)

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      if (editorPanelRef.current?.requestFullscreen) {
        editorPanelRef.current.requestFullscreen().catch(() => {
          setIsFullscreen(true)
        })
      } else {
        setIsFullscreen(true)
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {})
      }
      setIsFullscreen(false)
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFullscreen])

  // 3. Sao chép mã nguồn (Copy)
  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = code
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      toast.success(t('workspace.copySuccessTitle'), t('workspace.copySuccessMsg'))
    } catch {
      toast.error(t('workspace.copyErrorTitle'), t('workspace.copyErrorMsg'))
    }
  }

  useEffect(() => {
    setCode(safeGet<string>(key, starter[language]))
    setLastSubmittedCode(null)
  }, [key, language])

  // Đồng bộ lịch sử nộp bài từ SQLite theo tài khoản & cập nhật scope khi đổi người dùng
  useEffect(() => {
    let active = true
    const syncScopeAndSubmissions = () => {
      setUserScope(getActiveUserScope())
      setIsSolved(getSolvedSlugs().includes(problem.slug))
      fetch(`/api/submissions?problem_id=${problem.id}`, { credentials: 'same-origin' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active) return
          if (json?.authenticated === true && Array.isArray(json.submissions)) {
            setAllSubmissions(json.submissions)
          } else {
            setAllSubmissions(getSubmissions())
          }
        })
        .catch(() => {
          if (active) setAllSubmissions(getSubmissions())
        })
    }
    syncScopeAndSubmissions()
    window.addEventListener('codecampus:auth', syncScopeAndSubmissions)
    return () => {
      active = false
      window.removeEventListener('codecampus:auth', syncScopeAndSubmissions)
    }
  }, [problem.id, problem.slug])

  useEffect(() => {
    const timer = setTimeout(() => safeSet(key, code), 400)
    return () => clearTimeout(timer)
  }, [code, key])

  const problemSubmissions = allSubmissions.filter((s) => s.problemSlug === problem.slug)

  const run = async (submit = false) => {
    if (running) return
    setRunning(true)
    setTab('result')
    setMobileTab('result')

    const endpoint = submit ? '/api/submissions' : '/api/judge/run'
    setSystemError(null)

    setLastVerdict({
      verdict: submit ? 'Pending' : 'Judging',
      isSubmit: submit,
      runtime: '—',
      memory: '—',
      passed: submit ? t('workspace.queueingCases') : '—',
      output: '',
      expected: '',
      sampleInput: '',
      detailMsg: submit ? t('workspace.queueingMsg') : t('workspace.runningSampleMsg'),
    })

    try {
      const post = (extra: Record<string, unknown> = {}) =>
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ problem_id: problem.id, language, code, ...extra }),
        })

      let res = await post()
      let data = await res.json().catch(() => ({}))

      // Browser judging: the server sent only the test inputs; run them here, post the outputs back
      if (res.ok && data?.needsClientRun) {
        const clientResult = await runInBrowser(
          { language: data.language, code, cases: data.cases, limitMs: data.limitMs },
          {
            onLoading: () =>
              setLastVerdict((prev) => (prev ? { ...prev, detailMsg: t('workspace.browserJudgeLoadingMsg') } : prev)),
          }
        )
        res = await post({ clientResult })
        data = await res.json().catch(() => ({}))
      }

      if (!res.ok) {
        const errMsg = data?.error || t('workspace.judgeConnErrorMsg')
        setLastVerdict(null)
        setSystemError(errMsg)
        toast.error(t('workspace.systemErrorTitle'), errMsg)
        setRunning(false)
        return
      }

      if (typeof data.verdict !== 'string') {
        throw new Error('Invalid judge response')
      }

      const verdict = data.verdict as SubmissionVerdict
      const runtimeStr =
        verdict === 'Compile Error' || data.runtime_ms === undefined
          ? 'N/A'
          : `${data.runtime_ms} ms`
      const memoryStr =
        verdict === 'Compile Error' || !data.memory_mb ? 'N/A' : `${data.memory_mb} MB`
      const passedStr = String(data.passedCases || '0 / 0')
      const outputStr = String(data.output || '')
      // The server writes its details in Vietnamese; an Accepted run uses the localized summary instead
      const detailStr = String(
        (verdict !== 'Accepted' && data.detail) ||
          t('workspace.evalCompleteMsg', {
            id: String(problem.id).padStart(2, '0'),
            title: problemTitle,
            passed: passedStr,
          })
      )

      setLastVerdict({
        verdict,
        isSubmit: submit,
        runtime: runtimeStr,
        memory: memoryStr,
        passed: passedStr,
        output: outputStr,
        expected: typeof data.expected === 'string' ? data.expected : '',
        sampleInput: typeof data.sampleInput === 'string' ? data.sampleInput : '',
        detailMsg: detailStr,
      })
      setRunning(false)

      if (submit) {
        setLastSubmittedCode(code)
        const subId = String(data.id || `SUB-${Math.floor(1050 + Math.random() * 900)}`)

        if (verdict === 'Accepted') {
          // XP is only earned the first time a problem is solved (same rule as the server)
          const firstSolve = !getSolvedSlugs().includes(problem.slug)
          markProblemSolved(problem.slug)
          setIsSolved(true)
          const acceptedMsg = t('workspace.acceptedToastMsg', { id: problem.id, title: problemTitle })
          if (firstSolve) {
            toast.xp(problem.xp, acceptedMsg)
          } else {
            toast.success(t('workspace.acceptedAgainTitle'), acceptedMsg)
          }
        }

        const updated = addSubmission({
          id: subId,
          problemId: problem.id,
          problemSlug: problem.slug,
          problemTitle,
          difficulty: problem.difficulty,
          verdict,
          language,
          runtime: runtimeStr,
          memory: memoryStr,
          submittedAt: 'Just now',
          passedCases: passedStr,
          code,
        })
        setAllSubmissions(updated)
      }
    } catch (err) {
      // Errors raised in the browser runner (e.g. Pyodide failed to load) carry their own message
      const message =
        err instanceof Error && /Pyodide|Python/.test(err.message) ? err.message : t('workspace.judgeConnErrorMsg')
      setRunning(false)
      setLastVerdict(null)
      setSystemError(message)
      toast.error(t('workspace.judgeConnErrorTitle'), message)
    }
  }

  // Tích hợp useHotkeys xử lý phím tắt Run / Submit theo cấu hình
  const { shortcuts } = useHotkeys({
    onRun: () => run(false),
    onSubmit: () => run(true),
    disabled: running,
  })

  const handleLeftTabKeyDown = (e: React.KeyboardEvent, currentTab: 'desc' | 'sub' | 'sol') => {
    const tabs: ('desc' | 'sub' | 'sol')[] = ['desc', 'sub', 'sol']
    const idx = tabs.indexOf(currentTab)
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = tabs[(idx + 1) % tabs.length]
      setLeftTab(next)
      document.getElementById(`tab-${next}`)?.focus()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length]
      setLeftTab(prev)
      document.getElementById(`tab-${prev}`)?.focus()
    }
  }

  const handleRightTabKeyDown = (e: React.KeyboardEvent, currentTab: BottomTab) => {
    const tabs: BottomTab[] = ['case', 'result', 'ai']
    const idx = tabs.indexOf(currentTab)
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = tabs[(idx + 1) % tabs.length]
      selectBottomTab(next)
      document.getElementById(`tab-${next}`)?.focus()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length]
      selectBottomTab(prev)
      document.getElementById(`tab-${prev}`)?.focus()
    }
  }

  return (
    <main className="workspace">
      {/* Workspace Header Bar */}
      <header className="workbar">
        <div className="workbar-left">
          <Logo />
          <span className="workbar-divider" aria-hidden="true" />
          <Button variant="ghost" onClick={() => go('/problems')}>
            {t('workspace.backToProblems')}
          </Button>
          <Button variant="ghost" onClick={() => go('/submissions')}>
            {t('workspace.submissionsNav')}
          </Button>
        </div>

        <div className="work-title">
          <span className="mono-id">#{String(problem.id).padStart(2, '0')}</span>
          <b>{problemTitle}</b>
          <Badge difficulty={problem.difficulty} />
          {isSolved && <VerdictBadge verdict="Accepted" />}
        </div>

        <div className="work-actions">
          <Button
            id="workspace-chat-toggle"
            variant="ghost"
            aria-expanded={tab === 'ai' && mobileTab === 'result'}
            aria-controls="panel-ai"
            onClick={() => {
              if (tab === 'ai' && mobileTab === 'result') {
                closeChat()
                return
              }
              selectBottomTab('ai')
            }}
          >
            {t('workspace.academicHintBtn')}
          </Button>
          {/* Run Button: Outline (1px solid Primary, transparent background) - Preserved OJ term */}
          <Button variant="secondary" disabled={running} onClick={() => run(false)}>
            <Icon name="play" /> {t('oj.run')}
          </Button>
          {/* Submit Button: Primary background - Preserved OJ term */}
          <Button variant="primary" disabled={running} onClick={() => run(true)}>
            {running ? (
              <>
                <span className="verdict-spin" aria-hidden="true">⟳</span>
                <span>{t('workspace.judgingBtn')}</span>
              </>
            ) : (
              t('oj.submit')
            )}
          </Button>
          <button
            type="button"
            className="theme-switch-btn"
            onClick={toggleTheme}
            aria-pressed={resolvedTheme === 'dark'}
            aria-label={t('header.themeToggleAria')}
            title={
              resolvedTheme === 'dark'
                ? t('header.themeLightTitle')
                : t('header.themeDarkTitle')
            }
          >
            <Icon name={resolvedTheme === 'dark' ? 'sun' : 'moon'} />
            <span>
              {resolvedTheme === 'dark' ? t('header.themeLight') : t('header.themeDark')}
            </span>
          </button>
        </div>
      </header>

      {/* Top Mobile Tab Bar (<900px) */}
      <div
        className="workspace-mobile-tabs"
        role="tablist"
        aria-label={t('workspace.mobileTabsAria')}
      >
        <button
          type="button"
          role="tab"
          id="m-tab-statement"
          aria-selected={mobileTab === 'statement'}
          aria-controls="panel-desc"
          className={mobileTab === 'statement' ? 'active' : ''}
          onClick={() => setMobileTab('statement')}
        >
          {t('workspace.mobileTabStatement')}
        </button>
        <button
          type="button"
          role="tab"
          id="m-tab-code"
          aria-selected={mobileTab === 'code'}
          aria-controls="panel-code"
          className={mobileTab === 'code' ? 'active' : ''}
          onClick={() => setMobileTab('code')}
        >
          {t('workspace.mobileTabCode')}
        </button>
        <button
          type="button"
          role="tab"
          id="m-tab-result"
          aria-selected={mobileTab === 'result'}
          aria-controls="panel-case"
          className={mobileTab === 'result' ? 'active' : ''}
          onClick={() => {
            if (tab === 'closed') setTab('case')
            setMobileTab('result')
          }}
        >
          {t('workspace.mobileTabResult')}{' '}
          {lastVerdict ? `(${lastVerdict.verdict === 'Accepted' ? '✓' : '●'})` : ''}
        </button>
      </div>

      {/* Two-Column Split Layout on Desktop | Single Column on Mobile */}
      <div
        ref={workgridRef}
        className={`workgrid tab-${mobileTab}`}
        style={{
          ['--split-left' as string]: `${splitRatio}%`,
        }}
      >
        {/* LEFT COLUMN: Problem Description / Submissions / Editorial */}
        <section className="panel description" aria-label={t('workspace.leftPaneAria')}>
          <div className="panel-tabs" role="tablist" aria-label={t('workspace.leftTabsAria')}>
            <button
              type="button"
              role="tab"
              id="tab-desc"
              aria-selected={leftTab === 'desc'}
              aria-controls="panel-desc"
              tabIndex={leftTab === 'desc' ? 0 : -1}
              className={leftTab === 'desc' ? 'active' : ''}
              onClick={() => setLeftTab('desc')}
              onKeyDown={(e) => handleLeftTabKeyDown(e, 'desc')}
            >
              {t('workspace.tabStatement')}
            </button>
            <button
              type="button"
              role="tab"
              id="tab-sub"
              aria-selected={leftTab === 'sub'}
              aria-controls="panel-sub"
              tabIndex={leftTab === 'sub' ? 0 : -1}
              className={leftTab === 'sub' ? 'active' : ''}
              onClick={() => setLeftTab('sub')}
              onKeyDown={(e) => handleLeftTabKeyDown(e, 'sub')}
            >
              {t('workspace.tabSubmissions', { count: problemSubmissions.length })}
            </button>
            <button
              type="button"
              role="tab"
              id="tab-sol"
              aria-selected={leftTab === 'sol'}
              aria-controls="panel-sol"
              tabIndex={leftTab === 'sol' ? 0 : -1}
              className={leftTab === 'sol' ? 'active' : ''}
              onClick={() => setLeftTab('sol')}
              onKeyDown={(e) => handleLeftTabKeyDown(e, 'sol')}
            >
              {t('workspace.tabEditorial')}
            </button>
          </div>

          {leftTab === 'desc' && (
            <article className="problem-copy" role="tabpanel" id="panel-desc" aria-labelledby="tab-desc" tabIndex={0}>
              <div className="problem-meta-row">
                <Badge difficulty={problem.difficulty} />
                {statement && (
                  <>
                    <span className="meta-pill">{t('workspace.timeLimit', { ms: statement.time_limit })}</span>
                    <span className="meta-pill">{t('workspace.memoryLimit', { mb: statement.memory_limit })}</span>
                  </>
                )}
                <span className="meta-pill">
                  {t('workspace.acceptanceLabel', { rate: formatAcceptance(statement?.acceptance) })}
                </span>
              </div>

              <h1 className="academic-heading">
                {problem.id}. {problemTitle}
              </h1>

              <div className="tag-strip">
                {problem.tags.map((tag) => (
                  <span className="tag" key={tag}>
                    {localizeTopic(tag, uiLang)}
                  </span>
                ))}
              </div>

              {detailSummary && <p>{detailSummary}</p>}
              {detailNote && <p>{detailNote}</p>}
              {statement && !rawDetail && (
                <>
                  <p><strong>{t('workspace.resultInput')}</strong> · {statement.input_description}</p>
                  <p><strong>{t('workspace.resultOutput')}</strong> · {statement.output_description}</p>
                </>
              )}
              {statementLoading && !rawDetail && <p role="status">{t('workspace.loadingStatement')}</p>}
              {statementError && (
                <div role="status">
                  <p>{t('workspace.statementUnavailable')}</p>
                  <Button variant="secondary" onClick={retryStatement}>{t('workspace.retryStatement')}</Button>
                </div>
              )}

              {samples.map((sample, index) => (
                <section key={index}>
                  <h3>{t('workspace.example', { number: index + 1 })}</h3>
                  <pre className="sample-example">{`${t('workspace.resultInput')}: ${sample.input}\n${t('workspace.resultOutput')}: ${sample.output}`}</pre>
                </section>
              ))}
              {detailConstraints.length > 0 && (
                <>
                  <h3>{t('workspace.constraintsTitle')}</h3>
                  <ul>{detailConstraints.map((constraint) => <li key={constraint}>{constraint}</li>)}</ul>
                </>
              )}
            </article>
          )}

          {leftTab === 'sub' && (
            <div className="problem-copy" role="tabpanel" id="panel-sub" aria-labelledby="tab-sub">
              <h3>{t('workspace.submissionHistoryFor', { title: problemTitle })}</h3>
              {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- A keyboard focus target is needed to scroll the table. */}
              <div className="table-responsive-wrapper overflow-x-auto" role="region" aria-label={t('submissions.tableAria')} tabIndex={0}>
                <table className="oj-table compact-table" style={{ minWidth: '420px' }}>
                  <thead>
                    <tr>
                      <th>{t('workspace.colVerdict')}</th>
                      <th>{t('workspace.colLanguage')}</th>
                      <th>{t('workspace.colRuntime')}</th>
                      <th>{t('workspace.colMemory')}</th>
                      <th>{t('workspace.colSubmitted')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {problemSubmissions.map((s) => (
                      <tr
                        key={s.id}
                        tabIndex={0}
                        role="button"
                        aria-label={t('workspace.loadSubmissionAria', { id: s.id })}
                        onClick={() => setCode(s.code)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setCode(s.code)
                          }
                        }}
                      >
                        <td>
                          <VerdictBadge verdict={s.verdict} />
                        </td>
                        <td className="mono-cell">{s.language}</td>
                        <td className="mono-cell">{s.runtime}</td>
                        <td className="mono-cell">{s.memory}</td>
                        <td className="muted-cell">
                          {localizeRelativeTime(s.submittedAt, uiLang)}
                        </td>
                      </tr>
                    ))}
                    {!problemSubmissions.length && (
                      <tr>
                        <td colSpan={5} className="empty-table-cell">
                          {t('workspace.noSubmissionsYet')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {leftTab === 'sol' && (
            <div className="problem-copy" role="tabpanel" id="panel-sol" aria-labelledby="tab-sol">
              <h3>{t('workspace.editorialMethodTitle')}</h3>
              <p>{detailHint}</p>
              <h3>{t('workspace.editorialRefTitle', { language })}</h3>
              <pre className="editor-highlight">
                <HighlightedCode code={starter[language]} />
              </pre>
            </div>
          )}
        </section>

        {/* Thanh kéo chia cột resizable split-pane bằng pointer events */}
        <div
          className={`workspace-resizer ${isResizing ? 'is-dragging' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={Math.round(splitRatio)}
          aria-valuemin={25}
          aria-valuemax={75}
          aria-label={t('workspace.resizerAria')}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleSeparatorKeyDown}
        >
          <div className="resizer-handle-line" aria-hidden="true" />
        </div>

        {/* RIGHT COLUMN: Code Editor + Testcase + Judge Verdict */}
        <section
          className={tab === 'ai' ? `coding coding--chat${chatExpanded ? ' coding--chat-expanded' : ''}` :
            tab === 'closed' ? 'coding coding--tools-collapsed' : 'coding'}
          style={{ ['--chat-size' as string]: `${chatRatio}%` }}
          aria-label={t('workspace.rightPaneAria')}
        >
          <div
            ref={editorPanelRef}
            className={`panel editor-panel ${isFullscreen ? 'editor-panel-fullscreen' : ''}`}
          >
            <div className="panel-head">
              <span className="editor-title">
                <Icon name="code" /> {t('workspace.sourceEditorLabel')}
              </span>
              <div className="editor-controls">
                <label className="inline-select-label">
                  <span>{t('workspace.languageLabel')}</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(toSupportedLanguage(e.target.value))}
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>

                <Button
                  variant="ghost"
                  onClick={handleCopyCode}
                  title={t('workspace.copyBtnTitle')}
                  aria-label={t('workspace.copyBtnAria')}
                >
                  <Icon name="copy" /> {t('workspace.copyBtn')}
                </Button>

                <Button
                  variant="ghost"
                  onClick={toggleFullscreen}
                  title={
                    isFullscreen
                      ? t('workspace.fullscreenExitTitle')
                      : t('workspace.fullscreenEnterTitle')
                  }
                  aria-label={
                    isFullscreen
                      ? t('workspace.fullscreenExitAria')
                      : t('workspace.fullscreenEnterAria')
                  }
                >
                  <Icon name="expand" />{' '}
                  {isFullscreen
                    ? t('workspace.fullscreenExitBtn')
                    : t('workspace.fullscreenEnterBtn')}
                </Button>

                <Button
                  variant="ghost"
                  onClick={() => {
                    setCode(starter[language])
                  }}
                  title={t('workspace.resetTitle')}
                >
                  {t('workspace.resetBtn')}
                </Button>
              </div>
            </div>

            <CodeEditor code={code} onChange={setCode} fontSize={fontSize} indentSize={language === 'JavaScript' ? 2 : 4} />

            <div className="editor-status">
              <span>
                {t('workspace.shortcutsHint', {
                  runKey: shortcuts.run,
                  submitKey: shortcuts.submit,
                })}
              </span>
              <span>
                {t('workspace.linesCount', {
                  count: code.split('\n').length,
                  language,
                })}
              </span>
            </div>
          </div>

          {tab === 'ai' && !chatExpanded && (
            <div
              className="workspace-resizer workspace-chat-resizer"
              role="separator"
              aria-orientation="horizontal"
              aria-label={t('workspace.chatResizerAria')}
              aria-controls="panel-ai"
              aria-valuemin={CHAT_MIN}
              aria-valuemax={CHAT_MAX}
              aria-valuenow={Math.round(chatRatio)}
              tabIndex={0}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                chatDrag.current = { y: event.clientY, ratio: chatRatio }
              }}
              onPointerMove={(event) => {
                const drag = chatDrag.current
                const height = event.currentTarget.parentElement?.clientHeight
                if (!drag || !height || !event.currentTarget.hasPointerCapture(event.pointerId)) return
                setChatRatio(clampChatRatio(drag.ratio + ((drag.y - event.clientY) / height) * 100))
              }}
              onLostPointerCapture={() => { chatDrag.current = null }}
              onKeyDown={handleChatResizeKey}
            >
              <div className="resizer-handle-line" aria-hidden="true" />
            </div>
          )}

          <div className="panel tests">
            <div className="panel-tabs" role="tablist" aria-label={t('workspace.bottomTabsAria')}>
              <button
                type="button"
                role="tab"
                id="tab-case"
                aria-selected={tab === 'case'}
                aria-controls="panel-case"
                tabIndex={tab === 'case' || tab === 'closed' ? 0 : -1}
                className={tab === 'case' ? 'active' : ''}
                onClick={() => setTab('case')}
                onKeyDown={(e) => handleRightTabKeyDown(e, 'case')}
              >
                {t('workspace.tabTestcase')}
              </button>
              <button
                type="button"
                role="tab"
                id="tab-result"
                aria-selected={tab === 'result'}
                aria-controls="panel-result"
                tabIndex={tab === 'result' ? 0 : -1}
                className={tab === 'result' ? 'active' : ''}
                onClick={() => setTab('result')}
                onKeyDown={(e) => handleRightTabKeyDown(e, 'result')}
              >
                {t('workspace.tabResult')} {lastVerdict ? `(${lastVerdict.verdict})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                id="tab-ai"
                aria-selected={tab === 'ai'}
                aria-controls="panel-ai"
                tabIndex={tab === 'ai' ? 0 : -1}
                className={tab === 'ai' ? 'active' : ''}
                onClick={() => selectBottomTab('ai')}
                onKeyDown={(e) => handleRightTabKeyDown(e, 'ai')}
              >
                {t('workspace.tabAiHint')}
              </button>
            </div>

            {tab === 'case' ? (
              <div className="test-body" role="tabpanel" id="panel-case" aria-labelledby="tab-case">
                <div className="testcase-grid">
                  <label>
                    <span>{t('workspace.inputParamsLabel')}</span>
                    <input value={samples[0]?.input ?? ''} readOnly />
                  </label>
                  <label>
                    <span>{t('workspace.expectedOutputLabel')}</span>
                    <input value={samples[0]?.output ?? ''} readOnly />
                  </label>
                </div>
                <small>{t('workspace.testcaseHelperText')}</small>
              </div>
            ) : tab === 'result' ? (
              <div
                className="result-body"
                role="tabpanel"
                id="panel-result"
                aria-labelledby="tab-result"
                tabIndex={0}
              >
                <div role="status" aria-live="polite">
                  {systemError ? (
                    <div className="verdict-report judge-system-error" role="alert">
                      <div className="verdict-report-head">
                        <strong>{t('workspace.systemErrorTitle')}</strong>
                      </div>
                      <p className="verdict-summary-text">{systemError}</p>
                      <p className="muted-empty">{t('workspace.systemErrorNote')}</p>
                    </div>
                  ) : lastVerdict ? (
                    <div className="verdict-report">
                      <div className="verdict-report-head">
                        <VerdictBadge verdict={lastVerdict.verdict} />
                        <span className="mono-meta">
                          {t('workspace.resultTestcases')} {lastVerdict.passed}
                        </span>
                        <span className="mono-meta">
                          {t('workspace.resultRuntime')} {lastVerdict.runtime}
                        </span>
                        <span className="mono-meta">
                          {t('workspace.resultMemory')} {lastVerdict.memory}
                        </span>
                      </div>
                      <p className="verdict-summary-text">{lastVerdict.detailMsg}</p>
                      {lastVerdict.verdict === 'Pending' || lastVerdict.verdict === 'Judging' ? (
                        <div style={{ marginTop: '0.85rem' }}>
                          <Skeleton height="0.45rem" borderRadius="999px" />
                        </div>
                      ) : lastVerdict.sampleInput ? (
                        <div className="verdict-io-grid">
                          <div>
                            <span>{t('workspace.resultInput')}</span>
                            <pre>{lastVerdict.sampleInput}</pre>
                          </div>
                          <div>
                            <span>{t('workspace.resultOutput')}</span>
                            <pre>{lastVerdict.output}</pre>
                          </div>
                          <div>
                            <span>{t('workspace.resultExpected')}</span>
                            <pre>{lastVerdict.expected}</pre>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="muted-empty">{t('workspace.noEvaluationYet')}</p>
                  )}
                </div>
              </div>
            ) : null}
            <div className="oj-chat-panel" role="tabpanel" id="panel-ai" aria-labelledby="tab-ai" hidden={tab !== 'ai'}>
              {chatOpened && (
                <ChatAssistant
                  problemId={problem.id}
                  problemTitle={problemTitle}
                  visible={tab === 'ai' && mobileTab === 'result'}
                  expanded={chatExpanded}
                  onToggleExpanded={() => setChatExpanded((expanded) => !expanded)}
                  onClose={closeChat}
                />
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
