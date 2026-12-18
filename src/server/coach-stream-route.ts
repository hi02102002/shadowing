import { defineHandler } from 'nitro/h3'
import { z } from 'zod'

import { COACH_MAX_MESSAGES, COACH_MAX_QUESTION } from '#/lib/coach.ts'
import { COACH_SYSTEM, coachPrompt } from './ai/coach-prompts.ts'
import { streamText } from './ai/provider.ts'
import { coachSnapshot } from './coach.ts'
import { getConfig, hasLlm } from './config.ts'

const BodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'coach']),
        text: z.string().trim().min(1).max(8000),
      }),
    )
    .max(200),
})

/** Coach học tập: lịch sử chat chỉ nằm ở trình duyệt, mỗi lượt gửi lại phần cuối kèm dữ liệu học mới nhất */
export default defineHandler(async (event) => {
  if (event.req.method !== 'POST')
    return new Response('Method not allowed', { status: 405 })
  const parsed = BodySchema.safeParse(await event.req.json().catch(() => null))
  if (!parsed.success)
    return new Response('Yêu cầu không hợp lệ', { status: 400 })
  const messages = parsed.data.messages.slice(-COACH_MAX_MESSAGES)
  const last = messages.at(-1)
  if (last && last.role !== 'user')
    return new Response('Tin nhắn cuối phải là câu hỏi của bạn', {
      status: 400,
    })
  if (last && last.text.length > COACH_MAX_QUESTION)
    return new Response(`Câu hỏi tối đa ${COACH_MAX_QUESTION} ký tự`, {
      status: 400,
    })
  const cfg = getConfig()
  if (!hasLlm(cfg) || !cfg.llmModel)
    return new Response(
      'Chưa cấu hình mô hình ngôn ngữ. Vào Cài đặt để chọn provider và model.',
      { status: 400 },
    )

  const abort = new AbortController()
  event.req.signal.addEventListener('abort', () => abort.abort(), {
    once: true,
  })
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (value: object) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`))
      void (async () => {
        try {
          let reply = ''
          for await (const delta of streamText({
            system: COACH_SYSTEM,
            prompt: coachPrompt(coachSnapshot(), messages),
            cfg,
            feature: 'coach',
            signal: abort.signal,
          })) {
            reply += delta
            emit({ type: 'delta', text: delta })
          }
          if (!reply.trim()) throw new Error('AI trả câu trả lời rỗng')
          emit({ type: 'done' })
        } catch (error) {
          if (!abort.signal.aborted) {
            try {
              emit({
                type: 'error',
                message: error instanceof Error ? error.message : 'Lỗi Coach',
              })
            } catch {
              /* client left */
            }
          }
        } finally {
          try {
            controller.close()
          } catch {
            /* client left */
          }
        }
      })()
    },
    cancel() {
      abort.abort()
    },
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  })
})
