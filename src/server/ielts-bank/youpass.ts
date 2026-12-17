/**
 * Đề IELTS thật thí sinh báo lại sau mỗi buổi thi ở Việt Nam (dethi.youpass.vn): theo ngày, điểm thi, từng Task / Part.
 * Task 2 là đề tiếng Anh đầy đủ; Task 1 có khi chỉ là mô tả ngắn tiếng Việt và không có hình.
 */
import { parse } from 'node-html-parser'

export const YOUPASS_BASE = 'https://dethi.youpass.vn/cap-nhat-de-thi'

export const youpassWritingUrl = (page: number) =>
  page > 1 ? `${YOUPASS_BASE}?trang=${page}` : YOUPASS_BASE

export interface ReportedPrompt {
  /** YYYY-MM-DD */
  date: string
  centre: string
  /** "Task 1" | "Task 2" (Writing) */
  part: string
  prompt: string
  /** dạng đề, vd. "Table", "To what extent agree or disagree"; bỏ ghi chú forecast */
  types: string[]
}

export function parseYoupass(html: string): ReportedPrompt[] {
  const root = parse(html)
  const out: ReportedPrompt[] = []
  for (const day of root.querySelectorAll('article.hub-day')) {
    const date = day.querySelector('time')?.getAttribute('datetime') ?? ''
    for (const centre of day.querySelectorAll('.hub-center')) {
      const name =
        centre.querySelector('.hub-center-head h2')?.text.trim() ?? ''
      for (const row of centre.querySelectorAll('.hub-part-row')) {
        const prompt = row
          .querySelector('.hub-part-title')
          ?.text.replace(/\s+/g, ' ')
          .trim()
        if (!prompt) continue
        out.push({
          date,
          centre: name,
          part: row.querySelector('.hub-part-no')?.text.trim() ?? '',
          prompt,
          types: row
            .querySelectorAll('.hub-part-types')
            .map((t) => t.text.trim())
            .filter((t) => t && !/forecast/i.test(t)),
        })
      }
    }
  }
  return out
}
