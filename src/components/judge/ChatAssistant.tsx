import { FormEvent, useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { Button, Icon } from '../common'
import { ChatEntry } from '../../types'

type ChatAssistantProps = {
  problemId: number
  problemTitle: string
  problemHint?: string
  expanded: boolean
  onToggleExpanded: () => void
}

export function ChatAssistant({
  problemId,
  problemTitle,
  problemHint,
  expanded,
  onToggleExpanded,
}: ChatAssistantProps) {
  const { t, language } = useT()
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const quickPrompts = [
    { label: t('chat.quickApproach'), question: t('chat.prompt1') },
    { label: t('chat.quickComplexity'), question: t('chat.prompt2') },
    { label: t('chat.quickEdgeCases'), question: t('chat.prompt3') },
  ]

  const buildSmartSocraticReply = (query: string, title: string, hint?: string): string => {
    const q = query.toLowerCase()
    const baseHint =
      hint ||
      (language === 'vi'
        ? 'Hãy quan sát kỹ điều kiện đầu vào và tìm cách giảm số vòng lặp lồng nhau bằng bảng băm (Hash Map) hoặc Hai con trỏ (Two Pointers).'
        : 'Examine the input constraints and consider reducing nested loops using a Hash Map or Two Pointers.')

    if (
      q.includes('cấu trúc') ||
      q.includes('tối ưu') ||
      q.includes('độ phức tạp') ||
      q.includes('big-o') ||
      q.includes('complexity') ||
      q.includes('time') ||
      q.includes('space')
    ) {
      return t('chat.socraticComplexity', { title, hint: baseHint })
    }
    if (
      q.includes('biên') ||
      q.includes('edge') ||
      q.includes('sai') ||
      q.includes('bug')
    ) {
      return t('chat.socraticEdgeCase', {
        title,
        constraints: '1 ≤ n ≤ 10⁵',
        language: 'Python / C++ / JS',
      })
    }
    return t('chat.socraticDefault', {
      title,
      tags: 'O(n)',
      hint: baseHint,
    })
  }

  useEffect(() => {
    let active = true
    fetch(`/api/chat?problem_id=${problemId}`, { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : { messages: [] }))
      .then((data) => {
        if (!active) return
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages)
        } else {
          setMessages([
            {
              role: 'assistant',
              content: t('chat.greeting', { title: problemTitle }),
            },
          ])
        }
      })
      .catch(() => {
        if (!active) return
        setMessages([
          {
            role: 'assistant',
            content: t('chat.greeting', { title: problemTitle }),
          },
        ])
      })
    return () => {
      active = false
    }
  }, [problemId, problemTitle, t])

  useEffect(() => {
    const list = listRef.current
    const latest = list?.lastElementChild
    if (!list || !latest) return

    // A reply taller than the transcript starts at its first line.
    const latestRect = latest.getBoundingClientRect()
    if (latestRect.height > list.clientHeight) {
      const topPadding = Number.parseFloat(getComputedStyle(list).paddingTop)
      list.scrollTop += latestRect.top - list.getBoundingClientRect().top - topPadding
    } else {
      list.scrollTop = list.scrollHeight
    }
  }, [messages, loading])

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || loading) return

    const prevHistory = messages.slice(-8)
    const demoReply = () => `${t('chat.demoLabel')}\n${buildSmartSocraticReply(trimmed, problemTitle, problemHint)}`
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          problem_id: problemId,
          message: trimmed,
          history: prevHistory,
        }),
      })
      if (!res.ok) {
        throw new Error('Offline mode')
      }
      const data = await res.json()
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: typeof data.reply === 'string' && data.reply ? data.reply : demoReply(),
        },
      ])
    } catch {
      await new Promise((r) => setTimeout(r, 320))
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: demoReply(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="oj-chat-box">
      <header className="oj-chat-header">
        <div className="oj-chat-identity">
          <span className="oj-chat-avatar" aria-hidden="true">N</span>
          <div>
            <strong className="oj-chat-title">{t('chat.headerTitle')}</strong>
            <p className="oj-chat-policy">{t('chat.headerSub')}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          className="oj-chat-expand"
          onClick={onToggleExpanded}
        >
          {!expanded && <Icon name="expand" />}
          {t(expanded ? 'chat.collapse' : 'chat.expand')}
        </Button>
      </header>

      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keep the scrollable transcript reachable by keyboard. */}
      <div className="oj-chat-messages" role="log" aria-label={t('chat.ariaLabel')} tabIndex={0} ref={listRef}>
        {messages.map((m, i) => (
          <div key={m.id ?? i} className={`oj-msg ${m.role}`}>
            <span className="oj-msg-role">{m.role === 'user' ? t('chat.you') : 'NIBI'}</span>
            <div className="oj-msg-bubble">{m.content}</div>
          </div>
        ))}
        {loading && (
          <div className="oj-msg assistant">
            <span className="oj-msg-role">NIBI</span>
            <div className="oj-msg-bubble oj-msg-loading">{t('chat.thinking')}</div>
          </div>
        )}
      </div>

      <div className="oj-chat-composer">
        <div className="oj-chat-chips">
          {quickPrompts.map(({ label, question }) => (
            <button
              key={label}
              type="button"
              disabled={loading}
              onClick={() => sendMessage(question)}
              className="oj-chip"
              title={question}
            >
              {label}
            </button>
          ))}
        </div>
        <form className="oj-chat-form" onSubmit={onSubmit}>
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
            placeholder={t('chat.inputPlaceholder')}
            aria-label={t('chat.inputAria')}
          />
          <Button type="submit" disabled={loading || !input.trim()}>
            {t('chat.sendBtn')}
          </Button>
        </form>
      </div>
    </div>
  )
}
