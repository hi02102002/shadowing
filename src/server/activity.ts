/** Hoạt động học theo ngày (giờ máy) gộp từ mọi chế độ luyện — dùng cho chuỗi ngày và trang Thống kê */
import { sql } from 'drizzle-orm'

import { db } from '#/db/index.ts'

export const ACTIVITY_KINDS = [
  'dictation',
  'pronunciation',
  'review',
  'grammar',
  'conversation',
  'speaking',
  'reading',
  'listening',
  'reflex',
  'writing',
] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

/**
 * mọi lượt luyện: câu chép chính tả, lượt nói, lượt ôn thẻ, câu ngữ pháp, lượt nói trong hội thoại, bài nói theo đề,
 * câu đọc hiểu, câu nghe hiểu, câu luyện phản xạ, bài IELTS Writing
 * (ngữ pháp chỉ giữ lần làm gần nhất mỗi câu nên tính theo lúc làm lại)
 */
const EVENTS = sql`
  select 'dictation' as kind, created_at as at from dictation_attempts
  union all select 'pronunciation', created_at from pronunciation_attempts
  union all select 'review', reviewed_at from review_logs
  union all select 'grammar', updated_at from grammar_answers
  union all select 'conversation', created_at from conversation_turns where role = 'user'
  union all select 'speaking', created_at from speaking_attempts
  union all select 'reading', answered_at from reading_passages, json_each(reading_passages.answers) where answered_at is not null
  union all select 'listening', answered_at from listening_passages, json_each(listening_passages.answers) where answered_at is not null
  union all select 'reflex', answered_at from reflex_items where answered_at is not null
  union all select 'writing', created_at from writing_attempts`

/** các ngày có học (YYYY-MM-DD), toàn bộ lịch sử */
export const activeDays = () =>
  db
    .all<{ day: string }>(
      sql`select distinct date(at, 'unixepoch', 'localtime') as day from (${EVENTS})`,
    )
    .map((r) => r.day)

/** số lượt luyện mỗi ngày theo từng loại, từ ngày `since` (YYYY-MM-DD) */
export function dailyActivity(since: string) {
  const rows = db.all<{ day: string; kind: ActivityKind; n: number }>(
    sql`select date(at, 'unixepoch', 'localtime') as day, kind, count(*) as n from (${EVENTS})
        where date(at, 'unixepoch', 'localtime') >= ${since} group by day, kind`,
  )
  const days = new Map<string, Record<ActivityKind, number>>()
  for (const r of rows) {
    const d = days.get(r.day) ?? {
      dictation: 0,
      pronunciation: 0,
      review: 0,
      grammar: 0,
      conversation: 0,
      speaking: 0,
      reading: 0,
      listening: 0,
      reflex: 0,
      writing: 0,
    }
    d[r.kind] = r.n
    days.set(r.day, d)
  }
  return days
}

/** mỗi loại luyện: tổng số lượt, số lượt từ ngày `since` (YYYY-MM-DD) và ngày luyện gần nhất */
export function activityByKind(since: string) {
  const rows = db.all<{
    kind: ActivityKind
    total: number
    recent: number
    last: string
  }>(
    sql`select kind, count(*) as total,
          sum(date(at, 'unixepoch', 'localtime') >= ${since}) as recent,
          max(date(at, 'unixepoch', 'localtime')) as last
        from (${EVENTS}) group by kind`,
  )
  const byKind = new Map(rows.map((r) => [r.kind, r]))
  return ACTIVITY_KINDS.map((kind) => ({
    kind,
    total: byKind.get(kind)?.total ?? 0,
    recent: byKind.get(kind)?.recent ?? 0,
    last: byKind.get(kind)?.last ?? null,
  }))
}
