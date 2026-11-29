/**
 * src/utils/format.ts
 * Tiện ích định dạng ngày giờ chuẩn hóa sử dụng Intl.DateTimeFormat và Intl.RelativeTimeFormat.
 * Tự động tuân theo locale đang chọn (vi-VN hoặc en-US), hiển thị rõ ràng múi giờ cho kỳ thi.
 */

function toDate(value: Date | string | number): Date {
  if (value instanceof Date) return value
  const parsed = new Date(value)
  return isNaN(parsed.getTime()) ? new Date() : parsed
}

/**
 * Định dạng ngày (Ngày / Tháng / Năm)
 */
export function formatDate(
  value: Date | string | number,
  locale: string = 'vi-VN',
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }
): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(toDate(value))
  } catch {
    const d = toDate(value)
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`
  }
}

/**
 * Định dạng giờ (Giờ:Phút hoặc kèm Giây)
 */
export function formatTime(
  value: Date | string | number,
  locale: string = 'vi-VN',
  options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }
): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(toDate(value))
  } catch {
    const d = toDate(value)
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  }
}

/**
 * Định dạng ngày và giờ kết hợp
 */
export function formatDateTime(
  value: Date | string | number,
  locale: string = 'vi-VN',
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }
): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(toDate(value))
  } catch {
    return `${formatDate(value, locale)} ${formatTime(value, locale)}`
  }
}

/**
 * Định dạng thời gian tương đối (vd: "2 giờ trước", "in 3 days")
 */
export function formatRelativeTime(
  value: Date | string | number,
  locale: string = 'vi-VN'
): string {
  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    const diffMs = toDate(value).getTime() - Date.now()
    const diffSec = Math.round(diffMs / 1000)
    const diffMin = Math.round(diffSec / 60)
    const diffHour = Math.round(diffMin / 60)
    const diffDay = Math.round(diffHour / 24)

    if (Math.abs(diffSec) < 60) {
      return rtf.format(diffSec, 'second')
    }
    if (Math.abs(diffMin) < 60) {
      return rtf.format(diffMin, 'minute')
    }
    if (Math.abs(diffHour) < 24) {
      return rtf.format(diffHour, 'hour')
    }
    if (Math.abs(diffDay) < 30) {
      return rtf.format(diffDay, 'day')
    }
    return formatDate(value, locale)
  } catch {
    return formatDate(value, locale)
  }
}

/**
 * Định dạng thời gian cho Kỳ thi / Contest kèm múi giờ rõ ràng (vd: GMT+7 / ICT)
 */
export function formatContestTime(
  value: Date | string | number,
  locale: string = 'vi-VN',
  timeZone?: string
): string {
  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      timeZoneName: 'short',
    })
    return formatter.format(toDate(value))
  } catch {
    const dt = formatDateTime(value, locale)
    return `${dt} (GMT+7)`
  }
}

/** Acceptance rate for display: "61.5%", or "—" when nobody has submitted yet. */
export function formatAcceptance(rate: number | null | undefined): string {
  return typeof rate === 'number' && Number.isFinite(rate) ? `${rate.toFixed(1)}%` : '—'
}
