import { safeGet } from '../utils/storage'
import type { Language } from './types'

export type LocalizedText = string | { vi: string; en: string }
export type LocalizedStringArray = string[] | { vi: string[]; en: string[] }

const LANGUAGE_KEY = 'codecampus:language'

/**
 * Đọc ngôn ngữ hiện tại từ bộ nhớ trình duyệt (dùng cho cả module ngoài React)
 */
export function getCurrentLanguage(): Language {
  const saved = safeGet<string>(LANGUAGE_KEY, 'vi')
  return saved === 'en' ? 'en' : 'vi'
}

/**
 * Trích xuất chuỗi văn bản theo ngôn ngữ đang chọn từ trường dữ liệu { vi, en } hoặc chuỗi thuần
 */
export function localize(field: LocalizedText | undefined | null, lang: Language = 'vi'): string {
  if (!field) return ''
  if (typeof field === 'string') return field
  return field[lang] ?? field.vi ?? field.en ?? ''
}

/**
 * Trích xuất mảng chuỗi theo ngôn ngữ đang chọn từ { vi: string[], en: string[] } hoặc string[]
 */
export function localizeList(
  field: LocalizedStringArray | undefined | null,
  lang: Language = 'vi'
): string[] {
  if (!field) return []
  if (Array.isArray(field)) return field
  return field[lang] ?? field.vi ?? field.en ?? []
}

const TOPIC_VI_MAP: Record<string, string> = {
  'All Topics': 'Tất cả chủ đề',
  Arrays: 'Mảng',
  Strings: 'Chuỗi ký tự',
  'Hash Map': 'Bảng băm',
  'Two Pointers': 'Hai con trỏ',
  'Sliding Window': 'Cửa sổ trượt',
  Stack: 'Ngăn xếp (Stack)',
  Queue: 'Hàng đợi (Queue)',
  'Monotonic Stack': 'Ngăn xếp đơn điệu',
  'Binary Search': 'Tìm kiếm nhị phân',
  'Linked List': 'Danh sách liên kết',
  Trees: 'Cây (Trees)',
  Tries: 'Cây tiền tố (Trie)',
  Trie: 'Cây tiền tố (Trie)',
  Heap: 'Đống ưu tiên (Heap)',
  Backtracking: 'Quay lui',
  Graphs: 'Đồ thị (Graphs)',
  BFS: 'Duyệt chiều rộng (BFS)',
  DFS: 'Duyệt chiều sâu (DFS)',
  'Dynamic Programming': 'Quy hoạch động',
  DP: 'Quy hoạch động (DP)',
  Greedy: 'Tham lam (Greedy)',
  Intervals: 'Khoảng đoạn (Intervals)',
  Matrix: 'Ma trận',
  Math: 'Toán học',
  'Bit Manipulation': 'Thao tác Bit',
  Design: 'Thiết kế hệ thống',
  'Divide and Conquer': 'Chia để trị',
  Sorting: 'Sắp xếp',
  Recursion: 'Đệ quy',
  'Union Find': 'Tập hợp rời nhau (DSU)',
  'Topological Sort': 'Sắp xếp Topo',
  'Prefix Sum': 'Mảng cộng dồn',
  Basics: 'Cơ bản',
  'I/O': 'Nhập / Xuất',
  General: 'Tổng hợp',
  'Visual Guide': 'Minh họa trực quan',
  'Contest Prep': 'Ôn thi đấu trường',
  Optimization: 'Tối ưu hóa',
  'Guild Recruitment': 'Chiêu mộ đội nhóm',
  'Team Raid': 'Đấu đội',
  Contests: 'Kỳ thi',
}

/**
 * Dịch nhãn chủ đề thuật toán (tag/topic) sang ngôn ngữ đích
 */
export function localizeTopic(topic: LocalizedText, lang: Language = 'vi'): string {
  const raw = localize(topic, lang)
  if (lang === 'en') return raw
  return TOPIC_VI_MAP[raw] || raw
}

/**
 * Dịch các chuỗi thời gian tương đối trong dữ liệu mẫu sang ngôn ngữ đích
 */
export function localizeRelativeTime(timeStr: LocalizedText, lang: Language = 'vi'): string {
  const raw = localize(timeStr, lang)
  if (lang === 'en') {
    if (raw === 'Vừa xong') return 'Just now'
    if (raw === 'Hôm qua') return 'Yesterday'
    return raw
  }

  const trimmed = raw.trim()
  if (trimmed.toLowerCase() === 'just now') return 'Vừa xong'
  if (trimmed.toLowerCase() === 'yesterday') return 'Hôm qua'

  const minsMatch = trimmed.match(/^(\d+)\s*(?:mins?|m)\s*ago$/i)
  if (minsMatch) return `${minsMatch[1]} phút trước`

  const hoursMatch = trimmed.match(/^(\d+)\s*(?:hours?|h)\s*ago$/i)
  if (hoursMatch) return `${hoursMatch[1]} giờ trước`

  const daysMatch = trimmed.match(/^(\d+)\s*(?:days?|d)\s*ago$/i)
  if (daysMatch) return `${daysMatch[1]} ngày trước`

  const weeksMatch = trimmed.match(/^(\d+)\s*(?:weeks?|w)\s*ago$/i)
  if (weeksMatch) return `${weeksMatch[1]} tuần trước`

  return raw
}
