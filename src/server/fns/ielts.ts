import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { IELTS_TOPICS, ieltsDeckRef } from '#/lib/ielts.ts'
import { reportedWriting, speakingForecast } from '../ielts-bank/index.ts'
import { ensureTopicDeck } from '../topic-deck.ts'

/** bộ thẻ từ vựng theo chủ đề thi IELTS: mở lần đầu thì AI soạn (trình độ B2), các lần sau dùng lại */
export const openIeltsDeck = createServerFn({ method: 'POST' })
  .validator(z.object({ topicId: z.string() }))
  .handler(async ({ data }) => {
    const t = IELTS_TOPICS.find((x) => x.id === data.topicId)
    if (!t) throw new Error('Không có chủ đề này')
    const deckId = await ensureTopicDeck({
      ref: ieltsDeckRef(t.id),
      name: `IELTS · ${t.label}`,
      topic: t.prompt,
      level: 'B2',
      goal: 'IELTS Academic 6.5: từ và collocation học thuật dùng được trong Writing và Speaking',
      feature: 'ielts',
    })
    return { deckId }
  })

/** bộ đề dự đoán Speaking của quý (Datio English) */
export const getSpeakingForecast = createServerFn({ method: 'GET' }).handler(
  () => speakingForecast(),
)

/** đề Writing thí sinh báo lại sau các buổi thi gần đây (YouPass), Task 1 và Task 2, mới nhất trước */
export const getReportedWriting = createServerFn({ method: 'GET' }).handler(
  () => reportedWriting(),
)
