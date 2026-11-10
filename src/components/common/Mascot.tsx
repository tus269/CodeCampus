import { useT } from '../../i18n'

export interface MascotProps {
  small?: boolean
  className?: string
}

export function Mascot({ small = false, className = '' }: MascotProps) {
  const { t } = useT()
  return (
    <div
      className={`nibi ${small ? 'nibi-small' : ''} ${className}`.trim()}
      aria-label={t('common.mascotAria')}
    >
      <div className="nibi-antenna">
        <i />
        <b />
      </div>
      <div className="nibi-ear left" />
      <div className="nibi-ear right" />
      <div className="nibi-head">
        <div className="nibi-screen">
          <i />
          <i />
          <span />
        </div>
      </div>
      <div className="nibi-pack" />
      <div className="nibi-body">
        <b>{'<>'}</b>
      </div>
      <div className="nibi-arm left" />
      <div className="nibi-arm right" />
      <div className="nibi-leg left" />
      <div className="nibi-leg right" />
    </div>
  )
}

/** Tương thích ngược với tên gọi Nibi */
export const Nibi = Mascot
