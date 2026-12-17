import { eq, sql } from 'drizzle-orm'

import { db } from '#/db/index.ts'
import { cards, decks } from '#/db/schema.ts'
import {
  TOPIC_VOCAB_SYSTEM,
  TopicVocabSchema,
  topicVocabPrompt,
} from './ai/prompts.ts'
import { structured } from './ai/provider.ts'

/**
 * bộ thẻ từ vựng theo chủ đề do AI soạn, nhận diện bằng `ref`: đã có (và còn thẻ) thì dùng lại, chưa có thì tạo.
 * Dùng cho việc "thẻ từ" của lộ trình và bộ từ theo chủ đề thi ở mục IELTS.
 */
export async function ensureTopicDeck(opts: {
  ref: string
  name: string
  topic: string
  level: string
  goal?: string
  feature: 'roadmap' | 'ielts'
}) {
  const reuse = db
    .select({ id: decks.id })
    .from(decks)
    .where(eq(decks.ref, opts.ref))
    .get()
  const count = (id: number) =>
    db
      .select({ n: sql<number>`count(${cards.id})` })
      .from(cards)
      .where(eq(cards.deckId, id))
      .get()?.n ?? 0
  if (reuse && count(reuse.id)) return reuse.id

  const out = await structured({
    feature: opts.feature,
    system: TOPIC_VOCAB_SYSTEM,
    prompt: topicVocabPrompt({
      topic: opts.topic,
      level: opts.level,
      goal: opts.goal,
    }),
    schema: TopicVocabSchema,
  })
  return db.transaction((tx) => {
    const id =
      reuse?.id ??
      tx
        .insert(decks)
        .values({ name: opts.name, source: 'custom', ref: opts.ref })
        .returning({ id: decks.id })
        .get().id
    const seen = new Set<string>()
    const rows = out.words
      .filter((w) => {
        const k = w.word.trim().toLowerCase()
        if (!k || seen.has(k)) return false
        seen.add(k)
        return true
      })
      .map((w) => ({
        deckId: id,
        front: w.word.trim(),
        back: w.meaningVi.trim(),
        ipa: w.ipa.replace(/^\/|\/$/g, '').trim() || null,
        example: `${w.exampleEn.trim()}\n${w.exampleVi.trim()}`,
      }))
    if (rows.length) tx.insert(cards).values(rows).run()
    return id
  })
}
