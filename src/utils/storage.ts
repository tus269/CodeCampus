/**
 * Tiện ích quản lý LocalStorage an toàn (Safe Storage Helper):
 * - Bọc toàn bộ thao tác trong try/catch chống sập ứng dụng (Private mode, QuotaExceeded, Storage blocked).
 * - Parse JSON an toàn, hỗ trợ cả chuỗi nguyên bản (raw string) và dữ liệu phức tạp (Object, Array).
 * - Tự động fallback sang bộ nhớ tạm thời (In-memory storage) nếu LocalStorage bị vô hiệu hóa.
 * - Tự động thêm tiền tố 'codecampus:' để tránh xung đột khóa.
 */

const memoryFallback = new Map<string, string>()

function normalizeKey(key: string): string {
  return key.startsWith('codecampus:') ? key : `codecampus:${key}`
}

function isStorageAvailable(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'localStorage' in window &&
      window.localStorage !== null
    )
  } catch {
    return false
  }
}

/**
 * Đọc dữ liệu an toàn từ LocalStorage với fallback
 */
export function safeGet<T>(key: string, fallback: T): T {
  const fullKey = normalizeKey(key)
  try {
    let raw: string | null = null

    if (isStorageAvailable()) {
      raw = window.localStorage.getItem(fullKey)
    }

    if (raw === null) {
      raw = memoryFallback.get(fullKey) ?? null
    }

    if (raw === null || raw === undefined) {
      return fallback
    }

    try {
      return JSON.parse(raw) as T
    } catch {
      // Nếu không parse được JSON (ví dụ chuỗi raw thuần), trả về raw nếu kiểu fallback là string
      if (typeof fallback === 'string') {
        return raw as unknown as T
      }
      return fallback
    }
  } catch {
    return fallback
  }
}

/**
 * Ghi dữ liệu an toàn vào LocalStorage với fallback bộ nhớ tạm
 */
export function safeSet<T>(key: string, value: T): boolean {
  const fullKey = normalizeKey(key)
  try {
    const serialized = typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value)

    if (isStorageAvailable()) {
      window.localStorage.setItem(fullKey, serialized)
    }
    memoryFallback.set(fullKey, serialized)
    return true
  } catch {
    try {
      const serialized = typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value)
      memoryFallback.set(fullKey, serialized)
    } catch {
      // Bỏ qua lỗi serialize
    }
    return false
  }
}

/**
 * Xóa dữ liệu an toàn khỏi LocalStorage và bộ nhớ tạm
 */
export function safeRemove(key: string): boolean {
  const fullKey = normalizeKey(key)
  try {
    if (isStorageAvailable()) {
      window.localStorage.removeItem(fullKey)
    }
    memoryFallback.delete(fullKey)
    return true
  } catch {
    memoryFallback.delete(fullKey)
    return false
  }
}

export const storage = {
  safeGet,
  safeSet,
  safeRemove,
}
