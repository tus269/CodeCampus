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
import { problemDetails, problems, starter } from '../data'
import {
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
import { SubmissionVerdict } from '../types'
import {
  addSubmission,
  getSolvedSlugs,
  getSubmissions,
  go,
  markProblemSolved,
} from '../utils/router'
import { safeGet, safeSet } from '../utils/storage'

export function WorkspacePage({ slug }: { slug: string }) {
  const { t, language: uiLang } = useT()
  const problem = problems.find((p) => p.slug === slug) || problems[1]
  const problemTitle = localize(problem.title, uiLang)

  // Workspace dùng tên bài làm tiêu đề theo yêu cầu
  usePageMeta({
    title: problemTitle,
    description: t('workspace.metaDesc', {
      title: problemTitle,
      difficulty: problem.difficulty,
    }),
  })

  const rawDetail = problemDetails[problem.slug]
  const detailSummary = rawDetail
    ? localize(rawDetail.summary, uiLang)
    : t('workspace.fallbackSummary', { title: problemTitle })
  const detailNote = rawDetail
    ? localize(rawDetail.note, uiLang)
    : t('workspace.fallbackNote')
  const detailEx1 =
    rawDetail?.ex1 || `Input: sample_input("${problem.slug}", 1)\nOutput: valid_output_1`
  const detailEx2 =
    rawDetail?.ex2 || `Input: sample_input("${problem.slug}", 2)\nOutput: valid_output_2`
  const detailConstraints = rawDetail
    ? localizeList(rawDetail.constraints, uiLang)
    : ['1 ≤ n ≤ 10⁵', t('workspace.fallbackConstraint1')]
  const detailHint = rawDetail
    ? localize(rawDetail.hint, uiLang)
    : t('workspace.fallbackHint')

  const defaultCaseInput =
    detailEx1.split('\n')[0]?.replace(/^Input:\s*/i, '') || 'nums = [2, 7, 11, 15], target = 9'
  const expectedOutput = detailEx1.split('\n')[1]?.replace(/^Output:\s*/i, '') || '[0, 1]'

  const { resolvedTheme, toggleTheme } = useTheme()
  const [mobileTab, setMobileTab] = useState<'statement' | 'code' | 'result'>('statement')

  const [language, setLanguage] = useState(
    () => safeGet<string>('default_lang', 'Python 3')
  )
  const [fontSize] = useState(() => safeGet<number>('font_size', 14))
  const [leftTab, setLeftTab] = useState<'desc' | 'sub' | 'sol'>('desc')
  const key = `codionl:${problem.slug}:${language}`
  const [code, setCode] = useState(() => safeGet<string>(key, starter[language]))
  const [lastSubmittedCode, setLastSubmittedCode] = useState<string | null>(null)
  const [tab, setTab] = useState<'case' | 'result' | 'ai'>('case')
  const [customInput, setCustomInput] = useState(defaultCaseInput)
  const [running, setRunning] = useState(false)
  const [simulatedVerdict, setSimulatedVerdict] = useState<SubmissionVerdict>('Accepted')
  const [lastVerdict, setLastVerdict] = useState<{
    verdict: SubmissionVerdict
    isSubmit: boolean
    runtime: string
    memory: string
    passed: string
    output: string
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

  useEffect(() => {
    setCustomInput(defaultCaseInput)
    setIsSolved(getSolvedSlugs().includes(problem.slug))
    setLastVerdict(null)
  }, [problem.slug, defaultCaseInput])

  useEffect(() => {
    const timer = setTimeout(() => safeSet(key, code), 400)
    return () => clearTimeout(timer)
  }, [code, key])

  const problemSubmissions = allSubmissions.filter((s) => s.problemSlug === problem.slug)

  /**
    * Cấu trúc sẵn sàng cho polling GET /api/submissions/:id khi kết nối backend thật
    */
  const pollSubmissionResult = async (submissionId: string, targetVerdict: SubmissionVerdict) => {
    // 1. Chờ máy chấm nhận bài (Pending -> Judging)
    await new Promise((r) => setTimeout(r, 350))
    setLastVerdict((prev) =>
      prev
        ? {
            ...prev,
            verdict: 'Judging',
            passed: t('workspace.runningCases'),
            detailMsg: t('workspace.runningSandboxMsg'),
          }
        : null
    )

    // 2. Thử gọi API polling GET /api/submissions/:id nếu có
    const maxPolls = 2
    for (let i = 0; i < maxPolls; i++) {
      try {
        const res = await fetch(`/api/submissions/${submissionId}`)
        if (res.ok) {
          const remote = await res.json()
          if (remote && remote.verdict && remote.verdict !== 'Pending' && remote.verdict !== 'Judging') {
            return {
              verdict: remote.verdict as SubmissionVerdict,
              runtime: remote.runtime || '28 ms',
              memory: remote.memory || '14.2 MB',
              passed: remote.passedCases || '18 / 18',
              output: remote.output || expectedOutput,
              detailMsg: t('workspace.judgingDoneMsg', { id: submissionId }),
            }
          }
        }
      } catch {
        // Fallback mô phỏng nếu API offline
      }
      await new Promise((r) => setTimeout(r, 400))
    }

    // 3. Kết quả đánh giá chuẩn mực
    const runtimeMs =
      targetVerdict === 'Time Limit Exceeded'
        ? '> 1000 ms'
        : targetVerdict === 'Compile Error' || targetVerdict === 'Runtime Error'
          ? 'N/A'
          : `${24 + (problem.id % 11)} ms`
    const memoryMb =
      targetVerdict === 'Compile Error' ? 'N/A' : `${(13.6 + (problem.id % 5) * 0.2).toFixed(1)} MB`
    const passed =
      targetVerdict === 'Accepted'
        ? '18 / 18'
        : targetVerdict === 'Wrong Answer'
          ? '14 / 18'
          : targetVerdict === 'Time Limit Exceeded'
            ? '15 / 18'
            : targetVerdict === 'Runtime Error'
              ? '3 / 18'
              : '0 / 18'

    const actualOutput =
      targetVerdict === 'Accepted'
        ? expectedOutput
        : targetVerdict === 'Wrong Answer'
          ? '[-1, -1]'
          : targetVerdict === 'Time Limit Exceeded'
            ? t('workspace.tleOutput')
            : targetVerdict === 'Runtime Error'
              ? t('workspace.reOutput')
              : t('workspace.ceOutput')

    return {
      verdict: targetVerdict,
      runtime: runtimeMs,
      memory: memoryMb,
      passed,
      output: actualOutput,
      detailMsg: t('workspace.evalCompleteMsg', {
        id: String(problem.id).padStart(2, '0'),
        title: problemTitle,
        passed,
      }),
    }
  }

  const run = async (submit = false) => {
    if (running) return
    setRunning(true)
    setTab('result')
    setMobileTab('result')

    const newSubId = `SUB-${Math.floor(1050 + Math.random() * 900)}`

    if (submit) {
      // Đặt ngay trạng thái Pending với đầy đủ văn bản và biểu tượng
      setLastVerdict({
        verdict: 'Pending',
        isSubmit: true,
        runtime: '—',
        memory: '—',
        passed: t('workspace.queueingCases'),
        output: '',
        detailMsg: t('workspace.queueingMsg'),
      })

      fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: newSubId, problem_id: problem.id, language, code }),
      }).catch(() => {
        toast.error(t('workspace.judgeConnErrorTitle'), t('workspace.judgeConnErrorMsg'))
      })

      const finalResult = await pollSubmissionResult(newSubId, simulatedVerdict)

      setLastVerdict({
        verdict: finalResult.verdict,
        isSubmit: true,
        runtime: finalResult.runtime,
        memory: finalResult.memory,
        passed: finalResult.passed,
        output: finalResult.output,
        detailMsg: finalResult.detailMsg,
      })

      setRunning(false)
      setLastSubmittedCode(code)

      if (finalResult.verdict === 'Accepted') {
        markProblemSolved(problem.slug)
        setIsSolved(true)
        toast.xp(
          problem.xp,
          t('workspace.acceptedToastMsg', { id: problem.id, title: problemTitle })
        )
      }

      const updated = addSubmission({
        id: newSubId,
        problemId: problem.id,
        problemSlug: problem.slug,
        problemTitle,
        difficulty: problem.difficulty,
        verdict: finalResult.verdict,
        language,
        runtime: finalResult.runtime,
        memory: finalResult.memory,
        submittedAt: 'Just now',
        passedCases: finalResult.passed,
        code,
      })
      setAllSubmissions(updated)
    } else {
      // Chạy thử testcase mẫu
      setLastVerdict({
        verdict: 'Judging',
        isSubmit: false,
        runtime: '—',
        memory: '—',
        passed: t('workspace.sampleCount'),
        output: '',
        detailMsg: t('workspace.runningSampleMsg'),
      })

      setTimeout(() => {
        setRunning(false)
        const verdict = simulatedVerdict
        const runtimeMs =
          verdict === 'Time Limit Exceeded'
            ? '> 1000 ms'
            : verdict === 'Compile Error' || verdict === 'Runtime Error'
              ? 'N/A'
              : '16 ms'
        const memoryMb = verdict === 'Compile Error' ? 'N/A' : '13.8 MB'
        const passed = verdict === 'Accepted' ? '1 / 1' : '0 / 1'
        const actualOutput =
          verdict === 'Accepted'
            ? expectedOutput
            : verdict === 'Wrong Answer'
              ? '[-1, -1]'
              : verdict === 'Time Limit Exceeded'
                ? t('workspace.tleOutput')
                : t('workspace.reOutput')

        setLastVerdict({
          verdict,
          isSubmit: false,
          runtime: runtimeMs,
          memory: memoryMb,
          passed,
          output: actualOutput,
          detailMsg:
            verdict === 'Accepted'
              ? t('workspace.sampleFinishedPassed')
              : t('workspace.sampleFinishedFailed'),
        })
      }, 420)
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

  const handleRightTabKeyDown = (e: React.KeyboardEvent, currentTab: 'case' | 'result' | 'ai') => {
    const tabs: ('case' | 'result' | 'ai')[] = ['case', 'result', 'ai']
    const idx = tabs.indexOf(currentTab)
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      const next = tabs[(idx + 1) % tabs.length]
      setTab(next)
      document.getElementById(`tab-${next}`)?.focus()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length]
      setTab(prev)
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
            variant="ghost"
            onClick={() => {
              setTab('ai')
              setMobileTab('result')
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
          onClick={() => setMobileTab('result')}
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
            <article className="problem-copy" role="tabpanel" id="panel-desc" aria-labelledby="tab-desc">
              <div className="problem-meta-row">
                <Badge difficulty={problem.difficulty} />
                <span className="meta-pill">{t('workspace.timeLimit')}</span>
                <span className="meta-pill">{t('workspace.memoryLimit')}</span>
                <span className="meta-pill">
                  {t('workspace.acceptanceLabel', { rate: problem.acceptance })}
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

              <p>{detailSummary}</p>
              <p>{detailNote}</p>

              <h3>{t('workspace.example1')}</h3>
              <pre>{detailEx1}</pre>

              <h3>{t('workspace.example2')}</h3>
              <pre>{detailEx2}</pre>

              <h3>{t('workspace.constraintsTitle')}</h3>
              <ul>
                {detailConstraints.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </article>
          )}

          {leftTab === 'sub' && (
            <div className="problem-copy" role="tabpanel" id="panel-sub" aria-labelledby="tab-sub">
              <h3>{t('workspace.submissionHistoryFor', { title: problemTitle })}</h3>
              <div className="table-responsive-wrapper overflow-x-auto">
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
        <section className="coding" aria-label={t('workspace.rightPaneAria')}>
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
                  <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                    {Object.keys(starter).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-select-label" title={t('workspace.simulateTitle')}>
                  <span>{t('workspace.simulateLabel')}</span>
                  <select
                    value={simulatedVerdict}
                    onChange={(e) => setSimulatedVerdict(e.target.value as SubmissionVerdict)}
                  >
                    <option value="Accepted">✓ Accepted</option>
                    <option value="Wrong Answer">✗ Wrong Answer</option>
                    <option value="Time Limit Exceeded">⏱ Time Limit Exceeded</option>
                    <option value="Runtime Error">! Runtime Error</option>
                    <option value="Compile Error">⚙ Compile Error</option>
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

            <CodeEditor code={code} onChange={setCode} fontSize={fontSize} />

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

          <div className="panel tests">
            <div className="panel-tabs" role="tablist" aria-label={t('workspace.bottomTabsAria')}>
              <button
                type="button"
                role="tab"
                id="tab-case"
                aria-selected={tab === 'case'}
                aria-controls="panel-case"
                tabIndex={tab === 'case' ? 0 : -1}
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
                onClick={() => setTab('ai')}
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
                    <input
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                    />
                  </label>
                  <label>
                    <span>{t('workspace.expectedOutputLabel')}</span>
                    <input value={expectedOutput} readOnly />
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
                  {lastVerdict ? (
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
                      ) : (
                        <div className="verdict-io-grid">
                          <div>
                            <span>{t('workspace.resultInput')}</span>
                            <pre>{customInput}</pre>
                          </div>
                          <div>
                            <span>{t('workspace.resultOutput')}</span>
                            <pre>{lastVerdict.output}</pre>
                          </div>
                          <div>
                            <span>{t('workspace.resultExpected')}</span>
                            <pre>{expectedOutput}</pre>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="muted-empty">{t('workspace.noEvaluationYet')}</p>
                  )}
                </div>
              </div>
            ) : (
              <div role="tabpanel" id="panel-ai" aria-labelledby="tab-ai" style={{ height: '100%' }}>
                <ChatAssistant
                  problemId={problem.id}
                  problemTitle={problemTitle}
                  problemHint={detailHint}
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
