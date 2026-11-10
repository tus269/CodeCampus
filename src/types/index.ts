// File: src/types/index.ts
// Định nghĩa kiểu dữ liệu toàn diện cho toàn bộ nền tảng CodeCampus Online Judge

import type { LocalizedStringArray, LocalizedText } from '../i18n/localize'

export type { LocalizedStringArray, LocalizedText }
export { localize, localizeList, localizeRelativeTime, localizeTopic } from '../i18n/localize'

export type Difficulty = 'Easy' | 'Medium' | 'Hard'

export type SubmissionVerdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Time Limit Exceeded'
  | 'Runtime Error'
  | 'Compile Error'
  | 'Pending'
  | 'Judging'

export type SubmissionEntry = {
  id: string
  problemId: number
  problemSlug: string
  problemTitle: LocalizedText
  difficulty: Difficulty
  verdict: SubmissionVerdict
  language: string
  runtime: string
  memory: string
  submittedAt: LocalizedText
  passedCases: string
  code: string
}

/** Kiểu dữ liệu tóm tắt một bài tập thuật toán trong danh sách ngân hàng đề */
export type Problem = {
  id: number
  slug: string
  title: LocalizedText
  difficulty: Difficulty
  tags: string[]
  acceptance: number
  xp: number
  solved?: boolean
}

/** Chi tiết đề bài, ví dụ mẫu (I/O), ràng buộc thời gian/bộ nhớ và gợi ý */
export type ProblemDetail = {
  summary: LocalizedText
  note: LocalizedText
  ex1: string
  ex2: string
  constraints: LocalizedStringArray
  hint: LocalizedText
}

/** Tin nhắn trao đổi với trợ lý AI Mentor (Gemini 1.5 Flash) */
export type ChatEntry = {
  id?: number
  role: 'user' | 'assistant'
  content: string
  create_time?: string
}

/** Dữ liệu tóm tắt lộ trình học tại trang chủ */
export type TrackItem = [
  title: LocalizedText,
  description: LocalizedText,
  countLabel: LocalizedText,
  progressPercent: number,
]

/** Chi tiết một bài học / thử thách / màn đấu Boss trong lộ trình học */
export type LearnLesson = {
  id: string
  title: LocalizedText
  type: 'Lesson' | 'Practice' | 'Boss'
  xp: number
  duration: LocalizedText
  completed?: boolean
  problemSlug: string
  concept: LocalizedText
  codeSample: string
  challengePrompt: LocalizedText
}

/** Một chương học gồm nhiều bài học liên kết theo dạng cây nhiệm vụ */
export type LearnChapter = {
  id: string
  title: LocalizedText
  subtitle: LocalizedText
  lessons: LearnLesson[]
}

/** Thông tin đầy đủ của một lộ trình học Codédex + LeetCode Study Plan */
export type LearnTrackDetail = {
  slug: string
  title: LocalizedText
  regionName: LocalizedText
  artType: 'valley' | 'coast' | 'grove' | 'peaks' | 'ruins' | 'stacks'
  difficulty: Difficulty
  description: LocalizedText
  totalXp: number
  chapters: LearnChapter[]
}

/** Thông tin một cuộc thi lập trình (Contest) */
export type ContestItem = {
  id: string
  title: LocalizedText
  subtitle: LocalizedText
  status: 'LIVE' | 'UPCOMING' | 'PAST'
  difficulty: Difficulty
  participants: number
  xpReward: number
  badgeReward: LocalizedText
  duration: LocalizedText
  startTimeText: LocalizedText
  startTime?: string
  problems: { title: LocalizedText; slug: string; xp: number; difficulty: Difficulty }[]
}

/** Bài viết thảo luận trong diễn đàn cộng đồng (Community Tavern) */
export type CommunityPost = {
  id: number
  author: string
  avatar: string
  level: number
  guild: LocalizedText
  category: 'Solution Showcase' | 'Algorithm Strategy' | 'Bug Bounties' | 'Guild Tavern'
  title: LocalizedText
  excerpt: LocalizedText
  codeSnippet?: string
  tags: string[]
  upvotes: number
  comments: { author: string; text: LocalizedText; time: LocalizedText }[]
  timeAgo: LocalizedText
}
