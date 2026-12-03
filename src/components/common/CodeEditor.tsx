import { ReactNode, useId, useRef } from 'react'
import { useT } from '../../i18n'

const KEYWORDS = new Set([
  'def',
  'return',
  'class',
  'for',
  'in',
  'while',
  'if',
  'else',
  'elif',
  'import',
  'from',
  'const',
  'let',
  'var',
  'function',
  'public',
  'private',
  'int',
  'double',
  'float',
  'bool',
  'void',
  'vector',
  'string',
  'auto',
  'true',
  'false',
  'True',
  'False',
  'None',
  'null',
  'pass',
  'break',
  'continue',
  'and',
  'or',
  'not',
])

function tokenizeLine(line: string): ReactNode[] {
  let commentIdx = -1
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === "'" && !inDouble && line[i - 1] !== '\\') inSingle = !inSingle
    else if (ch === '"' && !inSingle && line[i - 1] !== '\\') inDouble = !inDouble
    else if (!inSingle && !inDouble) {
      if (ch === '#') {
        commentIdx = i
        break
      }
      if (ch === '/' && line[i + 1] === '/') {
        commentIdx = i
        break
      }
    }
  }

  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''

  const tokens: ReactNode[] = []
  const tokenRegex = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*(?=\s*\()|\b[A-Za-z_]\w*\b)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(codePart.slice(lastIndex, match.index))
    }
    const raw = match[0]
    const nextChar = codePart.slice(tokenRegex.lastIndex).trimStart()[0]

    if (raw.startsWith('"') || raw.startsWith("'")) {
      tokens.push(
        <span key={match.index} className="tok-str">
          {raw}
        </span>
      )
    } else if (/^\d/.test(raw)) {
      tokens.push(
        <span key={match.index} className="tok-num">
          {raw}
        </span>
      )
    } else if (KEYWORDS.has(raw)) {
      tokens.push(
        <span key={match.index} className="tok-kw">
          {raw}
        </span>
      )
    } else if (nextChar === '(') {
      tokens.push(
        <span key={match.index} className="tok-fn">
          {raw}
        </span>
      )
    } else {
      tokens.push(raw)
    }
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < codePart.length) {
    tokens.push(codePart.slice(lastIndex))
  }

  if (commentPart) {
    tokens.push(
      <span key="cmt" className="tok-cmt">
        {commentPart}
      </span>
    )
  }

  return tokens
}

export function HighlightedCode({ code }: { code: string }) {
  const lines = code.split('\n')
  return (
    <>
      {lines.map((line, i) => (
        <div key={i} className="code-line">
          {line ? tokenizeLine(line) : ' '}
        </div>
      ))}
    </>
  )
}

export interface CodeEditorProps {
  code: string
  onChange: (next: string) => void
  fontSize?: number
  indentSize?: 2 | 4
}

export function CodeEditor({
  code,
  onChange,
  fontSize = 14,
  indentSize = 4,
}: CodeEditorProps) {
  const { t } = useT()
  const preRef = useRef<HTMLPreElement>(null)
  const linesRef = useRef<HTMLDivElement>(null)
  const releaseTab = useRef(false)
  const instructionsId = useId()

  const handleIndent = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      releaseTab.current = true
      return
    }

    const leaveEditor = releaseTab.current
    releaseTab.current = false
    if (event.key !== 'Tab' || leaveEditor || event.altKey || event.ctrlKey || event.metaKey ||
      event.nativeEvent.isComposing) return

    event.preventDefault()
    const editor = event.currentTarget
    const { value, selectionStart, selectionEnd } = editor
    const selected = selectionStart !== selectionEnd
    const firstLine = selectionStart > 0 ? value.lastIndexOf('\n', selectionStart - 1) + 1 : 0
    let from = selectionStart
    let to = selectionEnd
    let replacement: string
    let caret = selectionStart

    if (selected || event.shiftKey) {
      from = firstLine
      const lineEnd = value.indexOf('\n', selected ? selectionEnd - 1 : selectionStart)
      to = lineEnd === -1 ? value.length : lineEnd
      const lines = value.slice(from, to).split('\n')
      const indent = ' '.repeat(indentSize)
      const leadingIndent = new RegExp(`^(?:\\t| {1,${indentSize}})`)
      const edited = lines.map((line) => event.shiftKey ? line.replace(leadingIndent, '') : indent + line)
      replacement = edited.join('\n')
      if (!selected) caret = Math.max(from, selectionStart + edited[0].length - lines[0].length)
    } else {
      const column = value.slice(firstLine, selectionStart).split('').reduce(
        (width, char) => width + (char === '\t' ? indentSize - width % indentSize : 1),
        0,
      )
      replacement = ' '.repeat(indentSize - column % indentSize)
      caret += replacement.length
    }

    if (value.slice(from, to) === replacement) return
    editor.setSelectionRange(from, to)
    // Native text editing keeps indentation in the browser's Undo stack.
    document.execCommand?.(replacement ? 'insertText' : 'delete', false, replacement)
    if (editor.value === value) {
      editor.setRangeText(replacement, from, to)
      onChange(editor.value)
    }
    editor.setSelectionRange(selected ? from : caret, selected ? from + replacement.length : caret)
  }

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const top = e.currentTarget.scrollTop
    const left = e.currentTarget.scrollLeft
    if (preRef.current) {
      preRef.current.scrollTop = top
      preRef.current.scrollLeft = left
    }
    if (linesRef.current) {
      linesRef.current.scrollTop = top
    }
  }

  const lineCount = code.split('\n').length

  return (
    <div className="editor" style={{ fontSize: `${fontSize}px`, ['--editor-tab-size' as string]: indentSize }}>
      <span className="sr-only" id={instructionsId}>{t('common.codeEditorKeys')}</span>
      <div className="lines" ref={linesRef} aria-hidden="true">
        {Array.from({ length: lineCount }, (_, i) => (
          <span key={i}>{i + 1}</span>
        ))}
      </div>
      <div className="editor-stage">
        <pre className="editor-highlight" ref={preRef} aria-hidden="true">
          <HighlightedCode code={code} />
        </pre>
        <textarea
          className="editor-textarea"
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleIndent}
          onBlur={() => { releaseTab.current = false }}
          onScroll={handleScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label={t('common.codeEditorAria')}
          aria-describedby={instructionsId}
        />
      </div>
    </div>
  )
}
