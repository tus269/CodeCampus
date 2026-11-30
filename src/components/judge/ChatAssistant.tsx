import { FormEvent, useEffect, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { ChatEntry } from '../../types'

type ChatAssistantProps = {
  problemId: number
  problemTitle: string
  problemHint?: string
}

export function ChatAssistant({ problemId, problemTitle, problemHint }: ChatAssistantProps) {
  const { t, language } = useT()
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const quickPrompts = [t('chat.prompt1'), t('chat.prompt2'), t('chat.prompt3')]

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
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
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
    <div className="oj-chat-box" aria-label={t('chat.ariaLabel')}>
      <div className="oj-chat-header">
        <div className="oj-chat-title">
          <span className="oj-chat-dot" />
          <b>{t('chat.headerTitle')}</b>
        </div>
        <span className="oj-chat-policy">{t('chat.headerSub')}</span>
      </div>

      <div className="oj-chat-chips">
        {quickPrompts.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => sendMessage(q)}
            className="oj-chip"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="oj-chat-messages" ref={listRef}>
        {messages.map((m, i) => (
          <div key={m.id ?? i} className={`oj-msg ${m.role}`}>
            <span className="oj-msg-role">{m.role === 'user' ? t('chat.you') : 'NIBI'}</span>
            <div className="oj-msg-bubble" style={{ whiteSpace: 'pre-line' }}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="oj-msg assistant">
            <span className="oj-msg-role">NIBI</span>
            <div className="oj-msg-bubble oj-msg-loading">
              <i className="oj-spinner" /> {t('chat.thinking')}
            </div>
          </div>
        )}
      </div>

      <form className="oj-chat-form" onSubmit={onSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('chat.inputPlaceholder')}
          aria-label={t('chat.inputAria')}
        />
        <button type="submit" disabled={loading || !input.trim()} className="button primary">
          {loading ? '…' : t('chat.sendBtn')}
        </button>
      </form>
    </div>
  )
}
