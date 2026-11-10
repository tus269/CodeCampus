import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../../i18n'

export type RegionArtType = 'valley' | 'coast' | 'grove' | 'peaks' | 'ruins' | 'stacks'

export const RegionArt3D = memo(function RegionArt3D({
  type,
  index,
}: {
  type: RegionArtType
  index: number
}) {
  const { t } = useT()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [isIntersecting, setIsIntersecting] = useState(true)

  // IntersectionObserver: Tự động tạm dừng animation CSS khi thẻ cuộn ra ngoài màn hình
  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsIntersecting(entry.isIntersecting)
      },
      { rootMargin: '80px 0px' }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const scenes: Record<RegionArtType, ReactNode> = {
    valley: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        <rect x="38" y="22" width="4" height="4" fill="var(--scene-cloud)" opacity="0.7" />
        <rect x="210" y="18" width="4" height="4" fill="var(--accent)" opacity="0.8" />
        {/* Stepped Pixel Hills in Navy & Antique Gold */}
        <path d="M0 135 H80 V120 H180 V130 H320 V180 H0 Z" fill="var(--scene-hill-back)" />
        <path d="M0 152 H120 V142 H240 V150 H320 V180 H0 Z" fill="var(--scene-hill-front)" />
        {/* Pixel Scroll & Terminal Console (Streamlined SVG Nodes, no heavy filters) */}
        <g className="float-3d">
          <rect
            x="64"
            y="26"
            width="192"
            height="98"
            rx="4"
            fill="var(--panel)"
            stroke="var(--border)"
            strokeWidth="2"
          />
          <rect x="64" y="26" width="192" height="22" fill="var(--scene-hill-back)" />
          <rect x="74" y="33" width="8" height="8" fill="var(--scene-cloud)" />
          <rect x="88" y="33" width="8" height="8" fill="var(--accent)" />
          <text x="106" y="41" fill="var(--scene-cloud)" fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            QUEST_01.PY
          </text>
          <text x="80" y="72" fill="var(--syn-keyword)" fontSize="12" fontWeight="700" fontFamily="var(--font-mono)">
            {'def hero_start():'}
          </text>
          <text x="92" y="94" fill="var(--syn-string)" fontSize="12" fontWeight="700" fontFamily="var(--font-mono)">
            {'return "VICTORY!"'}
          </text>
          <rect x="80" y="104" width="86" height="10" rx="2" fill="var(--accent)" />
        </g>
      </svg>
    ),
    coast: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        <path d="M0 140 H320 V180 H0 Z" fill="var(--scene-hill-back)" />
        <path d="M20 140 H60 V146 H20 Z M110 140 H160 V146 H110 Z M220 140 H270 V146 H220 Z" fill="var(--accent)" />
        {/* Contiguous Array Memory Chests [0][1][2][3] - Simplified direct node placement */}
        <g className="float-3d">
          {[0, 1, 2, 3].map((idx) => {
            const x = 32 + idx * 66
            const active = idx === 1 || idx === 2
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y="56"
                  width="54"
                  height="54"
                  rx="4"
                  fill={active ? 'var(--accent)' : 'var(--panel)'}
                  stroke="var(--border)"
                  strokeWidth="2"
                />
                <rect
                  x={x + 6}
                  y="62"
                  width="42"
                  height="14"
                  rx="2"
                  fill="var(--scene-hill-back)"
                />
                <text
                  x={x + 13}
                  y="72"
                  fill="var(--scene-cloud)"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  [{idx}]
                </text>
                <text
                  x={x + 16}
                  y="98"
                  fill={active ? 'var(--primary-fg)' : 'var(--text)'}
                  fontSize="15"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {idx * 4 + 2}
                </text>
              </g>
            )
          })}
          <text x="98" y="38" fill="var(--scene-cloud)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">
            ▼ L=1        ▼ R=2
          </text>
        </g>
      </svg>
    ),
    grove: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        <g className="float-3d">
          <path
            d="M160 44 L100 92 M160 44 L220 92 M100 92 L65 140 M100 92 L135 140 M220 92 L185 140 M220 92 L255 140"
            stroke="var(--accent)"
            strokeWidth="3"
          />
          {[
            [160, 44, 'ROOT', true],
            [100, 92, 'L', false],
            [220, 92, 'R', true],
            [65, 140, '01', false],
            [135, 140, '04', false],
            [185, 140, '09', false],
            [255, 140, '15', true],
          ].map(([cx, cy, txt, active], idx) => {
            const rx = Number(cx) - 20
            const ry = Number(cy) - 16
            return (
              <g key={idx}>
                <rect
                  x={rx}
                  y={ry}
                  width="40"
                  height="32"
                  rx="4"
                  fill={active ? 'var(--accent)' : 'var(--panel)'}
                  stroke="var(--border)"
                  strokeWidth="2"
                />
                <text
                  x={Number(cx)}
                  y={ry + 20}
                  textAnchor="middle"
                  fill={active ? 'var(--primary-fg)' : 'var(--text)'}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {String(txt)}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
    ),
    peaks: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        <path
          d="M20 170 V130 H45 V100 H70 V70 H95 V100 H120 V130 H145 V85 H175 V50 H205 V85 H235 V120 H265 V90 H290 V170 Z"
          fill="var(--scene-hill-back)"
        />
        <g className="float-3d">
          <polyline
            points="55,125 115,85 190,48 265,95"
            fill="none"
            stroke="var(--scene-cloud)"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          {[
            [55, 125, 'LO', false],
            [115, 85, 'MID', true],
            [190, 48, '★', true],
            [265, 95, 'HI', false],
          ].map(([x, y, lbl, active], i) => {
            const rx = Number(x) - 18
            const ry = Number(y) - 14
            return (
              <g key={i}>
                <rect
                  x={rx}
                  y={ry}
                  width="36"
                  height="28"
                  rx="4"
                  fill={active ? 'var(--accent)' : 'var(--panel)'}
                  stroke="var(--border)"
                  strokeWidth="2"
                />
                <text
                  x={Number(x)}
                  y={ry + 18}
                  textAnchor="middle"
                  fill={active ? 'var(--primary-fg)' : 'var(--text)'}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {String(lbl)}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
    ),
    ruins: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        {/* Streamlined DP Table Nodes without redundant nested <g> wrappers */}
        <g className="float-3d">
          <rect
            x="64"
            y="22"
            width="192"
            height="132"
            rx="4"
            fill="var(--scene-hill-back)"
            stroke="var(--accent)"
            strokeWidth="2"
          />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const hit = (r === 0 && c === 0) || (r === 1 && c === 1) || (r === 2 && c >= 2)
              const bx = 78 + c * 42
              const by = 36 + r * 34
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={bx}
                    y={by}
                    width="36"
                    height="28"
                    rx="3"
                    fill={hit ? 'var(--accent)' : 'var(--panel)'}
                    stroke="var(--border)"
                    strokeWidth="1.5"
                  />
                  <text
                    x={bx + 18}
                    y={by + 19}
                    textAnchor="middle"
                    fill={hit ? 'var(--primary-fg)' : 'var(--text)'}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {r + c + 1}
                  </text>
                </g>
              )
            })
          )}
          <text x="80" y="146" fill="var(--scene-cloud)" fontSize="10" fontWeight="700" fontFamily="var(--font-mono)">
            DP[i][j] OPTIMAL PATH
          </text>
        </g>
      </svg>
    ),
    stacks: (
      <svg viewBox="0 0 320 180" className="art3d-svg pixel-art-svg" aria-hidden="true">
        <rect width="320" height="180" fill="var(--scene-sky)" />
        <circle cx="260" cy="42" r="26" fill="var(--accent)" opacity="0.25" />
        {/* Streamlined Stack Frames without redundant wrappers */}
        <g className="float-3d">
          {[0, 1, 2].map((layer) => {
            const by = 22 + layer * 38
            return (
              <g key={layer}>
                <rect
                  x="88"
                  y={by}
                  width="144"
                  height="30"
                  rx="4"
                  fill={layer === 0 ? 'var(--accent)' : 'var(--panel)'}
                  stroke="var(--border)"
                  strokeWidth="2"
                />
                <text
                  x="160"
                  y={by + 20}
                  textAnchor="middle"
                  fill={layer === 0 ? 'var(--primary-fg)' : 'var(--text)'}
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {layer === 0 ? 'TOP -> PUSH()' : `STACK_FRAME_0${3 - layer}`}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
    ),
  }

  return (
    <div
      ref={containerRef}
      className={`region-art region-art-3d type-${type} ${!isIntersecting ? 'is-offscreen' : ''}`}
    >
      {scenes[type]}
      <span className="region-badge-3d">
        {t('common.realmBadge', { index: index + 1 })}
      </span>
    </div>
  )
})
