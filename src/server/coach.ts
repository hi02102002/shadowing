/** Gom dữ liệu học thật của người dùng để Coach đưa lời khuyên sát với họ */
import { and, asc, desc, eq, sql } from 'drizzle-orm'

import { db } from '#/db/index.ts'
import {
  mistakes,
  roadmapTasks,
  roadmaps,
  speakingAttempts,
  writingAttempts,
} from '#/db/schema.ts'
import { addDays, computeStreak, dayKey } from '#/lib/streak.ts'
import { activeDays, activityByKind, dailyActivity } from './activity.ts'
import { getConfig } from './config.ts'

/** cửa sổ "gần đây" để đánh giá nhịp học */
export const COACH_RECENT_DAYS = 14

const one = <T>(q: ReturnType<typeof sql>) => db.get<T>(q)

function latestRoadmap() {
  const roadmap = db
    .select()
    .from(roadmaps)
    .orderBy(desc(roadmaps.createdAt), desc(roadmaps.id))
    .limit(1)
    .get()
  if (!roadmap) return null
  const counts = db
    .select({
      total: sql<number>`count(*)`,
      done: sql<number>`coalesce(sum(${roadmapTasks.completedAt} is not null), 0)`,
    })
    .from(roadmapTasks)
    .where(eq(roadmapTasks.roadmapId, roadmap.id))
    .get()!
  // "hôm nay" của lộ trình = ngày đầu tiên còn việc chưa xong (cùng cách trang Lộ trình / IELTS chọn)
  const next = db
    .select({ week: roadmapTasks.weekNumber, day: roadmapTasks.dayNumber })
    .from(roadmapTasks)
    .where(
      and(
        eq(roadmapTasks.roadmapId, roadmap.id),
        sql`${roadmapTasks.completedAt} is null`,
      ),
    )
    .orderBy(
      asc(roadmapTasks.weekNumber),
      asc(roadmapTasks.dayNumber),
      asc(roadmapTasks.position),
    )
    .limit(1)
    .get()
  const nextDay = next
    ? db
        .select({
          title: roadmapTasks.title,
          dayTitle: roadmapTasks.dayTitle,
          activityType: roadmapTasks.activityType,
          minutes: roadmapTasks.durationMinutes,
          done: sql<boolean>`${roadmapTasks.completedAt} is not null`,
        })
        .from(roadmapTasks)
        .where(
          and(
            eq(roadmapTasks.roadmapId, roadmap.id),
            eq(roadmapTasks.weekNumber, next.week),
            eq(roadmapTasks.dayNumber, next.day),
          ),
        )
        .orderBy(asc(roadmapTasks.position))
        .all()
        .map((t) => ({ ...t, done: Boolean(t.done) }))
    : []
  return {
    id: roadmap.id,
    title: roadmap.title,
    goal: roadmap.goal,
    currentLevel: roadmap.currentLevel,
    targetLevel: roadmap.targetLevel,
    dailyMinutes: roadmap.dailyMinutes,
    totalWeeks: roadmap.totalWeeks,
    focusSkills: roadmap.focusSkills,
    generatedTasks: counts.total,
    completedTasks: counts.done,
    next: next ? { week: next.week, day: next.day, tasks: nextDay } : null,
  }
}

function mistakeSummary() {
  const total = one<{ n: number; times: number | null }>(
    sql`select count(*) as n, sum(count) as times from mistakes`,
  )
  const bySource = db
    .select({
      source: mistakes.source,
      n: sql<number>`count(*)`,
      times: sql<number>`sum(${mistakes.count})`,
    })
    .from(mistakes)
    .groupBy(mistakes.source)
    .orderBy(desc(sql`sum(${mistakes.count})`))
    .all()
  const byType = db
    .select({
      type: mistakes.type,
      times: sql<number>`sum(${mistakes.count})`,
    })
    .from(mistakes)
    .groupBy(mistakes.type)
    .orderBy(desc(sql`sum(${mistakes.count})`))
    .limit(6)
    .all()
  const top = db
    .select({
      word: mistakes.word,
      heard: mistakes.heard,
      type: mistakes.type,
      source: mistakes.source,
      count: mistakes.count,
    })
    .from(mistakes)
    .orderBy(desc(mistakes.count), desc(mistakes.lastSeenAt))
    .limit(8)
    .all()
  return { total: total.n, times: total.times ?? 0, bySource, byType, top }
}

function scores() {
  const since = Math.floor(Date.now() / 1000) - 30 * 86400
  const avg = (table: string, column: string) =>
    one<{ n: number; avg: number | null }>(
      sql`select count(*) as n, round(avg(${sql.raw(column)})) as avg from ${sql.raw(table)} where created_at >= ${since}`,
    )
  // mảng answers có đủ ô cho mọi câu, ô bỏ trống = chưa làm: tỉ lệ đúng tính trên số câu đã trả lời
  const ratio = (table: string) =>
    one<{ n: number; correct: number | null; questions: number | null }>(
      sql`select count(*) as n, sum(score) as correct,
            sum((select count(*) from json_each(answers) where trim(json_each.value) != '')) as questions
          from ${sql.raw(table)} where answers is not null`,
    )
  const bands = (rows: Array<{ overall: number | null | undefined }>) =>
    rows.flatMap((r) => (typeof r.overall === 'number' ? [r.overall] : []))
  return {
    /** 30 ngày gần nhất */
    dictation: avg('dictation_attempts', 'score'),
    pronunciation: avg('pronunciation_attempts', 'accuracy'),
    reading: ratio('reading_passages'),
    listening: ratio('listening_passages'),
    reflex: one<{ n: number; avg: number | null }>(
      sql`select count(*) as n, round(avg(score), 1) as avg from reflex_items where answered_at is not null`,
    ),
    grammar: one<{ n: number; correct: number | null }>(
      sql`select count(*) as n, sum(correct) as correct from grammar_answers`,
    ),
    /** band 3 bài gần nhất, mới nhất trước */
    writingBands: bands(
      db
        .select({ feedback: writingAttempts.feedback })
        .from(writingAttempts)
        .orderBy(desc(writingAttempts.id))
        .limit(3)
        .all()
        .map((r) => ({ overall: r.feedback?.overall })),
    ),
    speakingBands: bands(
      db
        .select({ feedback: speakingAttempts.feedback })
        .from(speakingAttempts)
        .orderBy(desc(speakingAttempts.id))
        .limit(3)
        .all()
        .map((r) => ({ overall: r.feedback?.overall })),
    ),
  }
}

function cardSummary() {
  const now = Math.floor(Date.now() / 1000)
  return one<{ total: number; due: number; fresh: number; learned: number }>(
    sql`select count(*) as total,
          coalesce(sum(state != 0 and due <= ${now}), 0) as due,
          coalesce(sum(state = 0), 0) as fresh,
          coalesce(sum(state = 2), 0) as learned
        from cards`,
  )
}

/** ảnh chụp tình hình học hiện tại: hiện ở trang Coach và đưa vào prompt */
export function coachSnapshot() {
  const today = dayKey(new Date())
  const since = addDays(today, -(COACH_RECENT_DAYS - 1))
  const days = activeDays()
  const recentDays = days.filter((d) => d >= since).length
  const kinds = activityByKind(since)
  const todayKinds = dailyActivity(today).get(today)
  const todayCount = todayKinds
    ? Object.values(todayKinds).reduce((n, c) => n + c, 0)
    : 0
  return {
    today,
    dailyGoal: getConfig().dailyGoal,
    todayCount,
    streak: computeStreak(days, today),
    activeDays: days.length,
    recentDays,
    recentWindow: COACH_RECENT_DAYS,
    kinds,
    roadmap: latestRoadmap(),
    mistakes: mistakeSummary(),
    scores: scores(),
    cards: cardSummary(),
  }
}

export type CoachSnapshot = ReturnType<typeof coachSnapshot>
