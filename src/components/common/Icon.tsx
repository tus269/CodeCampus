import { ReactNode } from 'react'
import { go } from '../../utils/router'

export type IconName =
  | 'logo'
  | 'search'
  | 'moon'
  | 'sun'
  | 'bell'
  | 'play'
  | 'check'
  | 'code'
  | 'copy'
  | 'expand'
  | 'settings'
  | 'arrow-left'

export function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    logo: (
      <>
        <path d="M5 6.5 2.5 9 5 11.5M11 6.5 13.5 9 11 11.5M9.5 3 7 15" />
        <path d="M3 1.5h8.5a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4v-7a4 4 0 0 1 2.5-3.7" />
      </>
    ),
    search: (
      <>
        <circle cx="8" cy="8" r="5.5" />
        <path d="m12 12 4 4" />
      </>
    ),
    moon: <path d="M15 11.5A7 7 0 0 1 6.5 3a6.5 6.5 0 1 0 8.5 8.5Z" />,
    sun: (
      <>
        <circle cx="9" cy="9" r="3.6" />
        <path d="M9 1.8v1.8M9 14.4v1.8M1.8 9h1.8M14.4 9h1.8M3.9 3.9l1.3 1.3M12.8 12.8l1.3 1.3M14.1 3.9l-1.3 1.3M5.2 12.8l-1.3 1.3" />
      </>
    ),
    bell: (
      <>
        <path d="M4 12h10l-1.2-1.8V7a4 4 0 0 0-8 0v3.2L4 12Z" />
        <path d="M7 14a2 2 0 0 0 4 0" />
      </>
    ),
    play: <path d="m6 4 8 5-8 5V4Z" />,
    check: <path d="m3.5 9 3 3 8-8" />,
    code: (
      <>
        <path d="m6 5-4 4 4 4M12 5l4 4-4 4M10 2 8 16" />
      </>
    ),
    copy: (
      <>
        <rect x="5.5" y="5.5" width="9" height="9" rx="1.5" />
        <path d="M3.5 12.5H3a1.5 1.5 0 0 1-1.5-1.5V3a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 12.5 3v.5" />
      </>
    ),
    expand: (
      <>
        <path d="M2.5 6.5V2.5H6.5M15.5 6.5V2.5H11.5M2.5 11.5v4H6.5M15.5 11.5v4H11.5" />
      </>
    ),
    settings: (
      <>
        <circle cx="9" cy="9" r="2.6" />
        <path d="M14.3 9.7a5.5 5.5 0 0 0 0-1.4l1.3-1a.6.6 0 0 0 .1-.7l-1.2-2.1a.6.6 0 0 0-.7-.3l-1.5.6a5.5 5.5 0 0 0-1.2-.7L10.9 2.5a.6.6 0 0 0-.6-.5H7.7a.6.6 0 0 0-.6.5l-.2 1.6a5.5 5.5 0 0 0-1.2.7l-1.5-.6a.6.6 0 0 0-.7.3L2.3 6.6a.6.6 0 0 0 .1.7l1.3 1a5.5 5.5 0 0 0 0 1.4l-1.3 1a.6.6 0 0 0-.1.7l1.2 2.1a.6.6 0 0 0 .7.3l1.5-.6a5.5 5.5 0 0 0 1.2.7l.2 1.6a.6.6 0 0 0 .6.5h2.6a.6.6 0 0 0 .6-.5l.2-1.6a5.5 5.5 0 0 0 1.2-.7l1.5.6a.6.6 0 0 0 .7-.3l1.2-2.1a.6.6 0 0 0-.1-.7l-1.3-1Z" />
      </>
    ),
    'arrow-left': <path d="M14 9H4M8.5 4.5 4 9l4.5 4.5" />,
  }

  return (
    <svg
      className="icon"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths[name]}
    </svg>
  )
}

export function Logo() {
  return (
    <a
      href="/"
      className="brand"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        e.preventDefault()
        go('/')
      }}
    >
      <span className="brandmark">
        <img
          src="/logo-64.png"
          alt="CodeCampus"
          className="brand-logo-img"
          width={28}
          height={28}
        />
      </span>
      <b className="brand-wordmark" translate="no">
        Code<span>Campus</span>
      </b>
    </a>
  )
}
