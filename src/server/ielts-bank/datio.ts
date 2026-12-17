/**
 * Bộ đề dự đoán IELTS Speaking theo quý của Datio English (ieltsdatio.edu.vn): một trang gồm đủ Part 1 theo chủ đề
 * và Part 2 (cue card) kèm câu hỏi Part 3. Trang giữ nguyên địa chỉ, nội dung đổi theo quý.
 */
import { parse } from 'node-html-parser'
import type { HTMLElement } from 'node-html-parser'

export const DATIO_SPEAKING_URL =
  'https://ieltsdatio.edu.vn/chi-tiet-luyen-thi/forecast-ielts-speaking-2026/'

export interface ForecastPart1 {
  topic: string
  questions: string[]
}

export interface ForecastPart2 {
  title: string
  bullets: string[]
  part3: string[]
}

export interface SpeakingForecast {
  /** tiêu đề trang, nêu quý, vd. "Forecast IELTS Speaking 2026 Quý 3 (T9–12)" */
  title: string
  part1: ForecastPart1[]
  part2: ForecastPart2[]
}

const text = (el: HTMLElement) => el.text.replace(/\s+/g, ' ').trim()

/** đọc lần lượt các thẻ trong bài: h2 chia Part 1 / Part 2-3, h3 là chủ đề hoặc cue card, p là câu hỏi */
export function parseDatioSpeaking(html: string): SpeakingForecast {
  const root = parse(html)
  const title = text(root.querySelector('h1') ?? root).replace(
    /\s*[–-]\s*Full.*$/i,
    '',
  )
  const part1: ForecastPart1[] = []
  const part2: ForecastPart2[] = []
  let section: 'p1' | 'p2' | null = null
  let mode: 'bullets' | 'part3' = 'bullets'

  for (const el of root.querySelectorAll('h2, h3, p')) {
    if (el.closest('.ftwp-item') || el.closest('nav')) continue
    const t = text(el)
    if (!t) continue
    if (el.tagName === 'H2') {
      section = /part\s*1\b/i.test(t) ? 'p1' : /part\s*2/i.test(t) ? 'p2' : null
      continue
    }
    if (!section) continue
    if (el.tagName === 'H3') {
      if (section === 'p1') part1.push({ topic: t, questions: [] })
      else part2.push({ title: t, bullets: [], part3: [] })
      mode = 'bullets'
      continue
    }
    if (/^bài mẫu/i.test(t)) continue
    if (section === 'p1') {
      const cur = part1.at(-1)
      if (
        cur &&
        /[?]$|^(do|does|did|are|is|what|why|how|when|where|who|which|have|has|can|would|will)\b/i.test(
          t,
        )
      )
        if (!cur.questions.includes(t)) cur.questions.push(t)
      continue
    }
    const card = part2.at(-1)
    if (!card) continue
    if (/^you should say/i.test(t)) {
      mode = 'bullets'
      continue
    }
    if (/^part\s*3$/i.test(t)) {
      mode = 'part3'
      continue
    }
    if (mode === 'bullets') card.bullets.push(t)
    else if (!card.part3.includes(t)) card.part3.push(t)
  }

  return {
    title,
    part1: part1.filter((p) => p.questions.length),
    part2: part2.filter((c) => /^describe/i.test(c.title) && c.bullets.length),
  }
}
