import { createServerFn } from '@tanstack/react-start'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db/index.ts'
import { writingAttempts } from '#/db/schema.ts'
import type { WritingFeedback, WritingVisual } from '#/db/schema.ts'
import { SPEAKING_TARGETS } from '#/lib/speaking-topics.ts'
import {
  TASK1_KINDS,
  WRITING_ESSAY_MAX,
  WRITING_TASKS,
  countWords,
} from '#/lib/writing-topics.ts'
import {
  WritingFeedbackSchema,
  WritingTask1Schema,
  writingFeedbackPrompt,
  writingFeedbackSystem,
  writingTask1Prompt,
} from '../ai/prompts.ts'
import { structured } from '../ai/provider.ts'
import { recordSpeechMistakes } from '../mistakes.ts'

function requireAttempt(id: number) {
  const row = db
    .select()
    .from(writingAttempts)
    .where(eq(writingAttempts.id, id))
    .get()
  if (!row) throw new Error('Không tìm thấy bài viết')
  return row
}

export const listWritingAttempts = createServerFn({ method: 'GET' }).handler(
  async () =>
    db
      .select({
        id: writingAttempts.id,
        task: writingAttempts.task,
        promptText: writingAttempts.promptText,
        wordCount: writingAttempts.wordCount,
        feedback: writingAttempts.feedback,
        createdAt: writingAttempts.createdAt,
      })
      .from(writingAttempts)
      .orderBy(desc(writingAttempts.id))
      .limit(50)
      .all()
      .map(({ feedback, ...a }) => ({
        ...a,
        overall: feedback?.overall ?? null,
      })),
)

export const getWritingAttempt = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => requireAttempt(data.id))

/** AI soạn đề Task 1 kèm số liệu; chưa lưu, chỉ lưu khi người học nộp bài */
export const generateTask1 = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      kind: z.enum(TASK1_KINDS),
      topic: z.string().trim().max(400).optional(),
    }),
  )
  .handler(
    async ({ data }): Promise<{ prompt: string; visual: WritingVisual }> => {
      const out = await structured({
        feature: 'writing',
        system: 'Bạn là người soạn đề IELTS Academic Writing giàu kinh nghiệm.',
        prompt: writingTask1Prompt(data.kind, data.topic ?? ''),
        schema: WritingTask1Schema,
      })
      const v = out.visual
      // AI đôi khi trả dãy số lệch độ dài: cắt / bù cho khớp số nhãn để biểu đồ vẽ đúng
      const series =
        data.kind === 'process'
          ? []
          : v.series.map((s) => ({
              name: s.name,
              values: v.categories.map((_, i) => s.values[i] ?? 0),
            }))
      return { prompt: out.prompt, visual: { ...v, kind: data.kind, series } }
    },
  )

const VisualSchema = z.object({
  kind: z.enum(TASK1_KINDS),
  title: z.string().max(200),
  unit: z.string().max(60),
  categories: z.array(z.string().max(200)).max(12),
  series: z
    .array(
      z.object({
        name: z.string().max(100),
        values: z.array(z.number()).max(12),
      }),
    )
    .max(6),
})

export const submitWriting = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      task: z.enum(WRITING_TASKS),
      topicId: z.string().min(1).max(60),
      promptText: z.string().trim().min(10).max(2000),
      visual: VisualSchema.nullable(),
      essay: z.string().trim().min(1).max(WRITING_ESSAY_MAX),
      durationSec: z
        .number()
        .int()
        .min(0)
        .max(4 * 3600),
      target: z.enum(SPEAKING_TARGETS).catch('6'),
    }),
  )
  .handler(async ({ data }) => {
    const wordCount = countWords(data.essay)
    if (wordCount < 30)
      throw new Error('Bài quá ngắn để chấm (cần ít nhất 30 từ)')
    return db
      .insert(writingAttempts)
      .values({ ...data, wordCount })
      .returning({ id: writingAttempts.id })
      .get()
  })

/** chấm riêng khỏi lúc nộp để AI lỗi thì bấm chấm lại, không mất bài */
export const assessWriting = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }): Promise<WritingFeedback> => {
    const row = requireAttempt(data.id)
    if (row.feedback) return row.feedback
    const task = row.task === '1' ? '1' : '2'
    const feedback = await structured({
      feature: 'writing',
      system: writingFeedbackSystem(task),
      prompt: writingFeedbackPrompt(row),
      schema: WritingFeedbackSchema,
    })
    db.update(writingAttempts)
      .set({ feedback })
      .where(eq(writingAttempts.id, row.id))
      .run()
    recordSpeechMistakes('writing', feedback.corrections)
    return feedback
  })

export const deleteWritingAttempt = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    db.delete(writingAttempts).where(eq(writingAttempts.id, data.id)).run()
    return { ok: true }
  })
