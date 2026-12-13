import { FormEvent, useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { Button, Icon } from '../common'
import { ChatEntry } from '../../types'

type ChatAssistantProps = {
  problemId: number
  problemTitle: string
  visible: boolean
  expanded: boolean
  onToggleExpanded: () => void
  onClose: () => void
}

export function ChatAssistant({
  problemId,
  problemTitle,
  visible,
  expanded,
  onToggleExpanded,
  onClose,
}: ChatAssistantProps) {
  const { t, language } = useT()
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  // Server message for a known limit (e.g. today's free AI requests are used up)
  const [limitMessage, setLimitMessage] = useState('')
  const busy = loading || historyLoading
  const listRef = useRef<HTMLDivElement>(null)

  const quickPrompts = [
    { label: t('chat.quickApproach'), question: t('chat.prompt1') },
    { label: t('chat.quickComplexity'), question: t('chat.prompt2') },
    { label: t('chat.quickEdgeCases'), question: t('chat.prompt3') },
  ]

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/chat?problem_id=${problemId}`, {
      credentials: 'same-origin',
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data?.messages)) setMessages(data.messages)
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false)
      })
    return () => controller.abort()
  }, [problemId])

  useEffect(() => {
    const list = listRef.current
    const latest = list?.lastElementChild
    if (!visible || !list || !latest) return

    // A reply taller than the transcript starts at its first line.
    const latestRect = latest.getBoundingClientRect()
    if (latestRect.height > list.clientHeight) {
      const topPadding = Number.parseFloat(getComputedStyle(list).paddingTop)
      list.scrollTop += latestRect.top - list.getBoundingClientRect().top - topPadding
    } else {
      list.scrollTop = list.scrollHeight
    }
  }, [messages, loading, visible])

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || busy) return

    const history = messages.slice(-6).map(({ role, content }) => ({
      role, content: content.slice(0, 500),
    }))
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setInput('')
    setHasError(false)
    setLimitMessage('')
    setLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ problem_id: problemId, message: trimmed, history, language }),
      })
      if (!response.ok) {
        if (response.status === 429) {
          const failure = await response.json().catch(() => null)
          if (typeof failure?.error === 'string') setLimitMessage(failure.error)
        }
        throw new Error('Chat request failed')
      }
      const data = await response.json()
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('Empty chat reply')
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }])
    } catch {
      setMessages((prev) => prev.slice(0, -1))
      setInput((current) => current || trimmed)
      setHasError(true)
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
        <div className="oj-chat-actions">
          <Button variant="ghost" className="oj-chat-expand" onClick={onToggleExpanded}>
            {!expanded && <Icon name="expand" />}
            {t(expanded ? 'chat.collapse' : 'chat.expand')}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t('chat.hide')}
          </Button>
        </div>
      </header>

      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keep the scrollable transcript reachable by keyboard. */}
      <div className="oj-chat-messages" role="log" aria-label={t('chat.ariaLabel')} tabIndex={0} ref={listRef}>
        {messages.length === 0 && (
          <div className="oj-msg assistant">
            <span className="oj-msg-role">NIBI</span>
            <div className="oj-msg-bubble">{t('chat.greeting', { title: problemTitle })}</div>
          </div>
        )}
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
              disabled={busy}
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
            maxLength={1500}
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
          <Button type="submit" disabled={busy || !input.trim()}>
            {t('chat.sendBtn')}
          </Button>
        </form>
        {hasError && <p className="oj-chat-error" role="alert">{limitMessage || t('chat.requestError')}</p>}
      </div>
    </div>
  )
}
