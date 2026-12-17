/** Ngân hàng đề IELTS lấy từ web lúc chạy (không đóng gói vào app): đề dự đoán Speaking theo quý và đề Writing thật gần đây */
import { DATIO_SPEAKING_URL, parseDatioSpeaking } from './datio.ts'
import type { SpeakingForecast } from './datio.ts'
import { parseYoupass, youpassWritingUrl } from './youpass.ts'
import type { ReportedPrompt } from './youpass.ts'

const CACHE_MS = 12 * 60 * 60 * 1000
/** số trang đề Writing thật lấy về (mỗi trang ~20 đề Task 2, khoảng 2-3 tuần thi) */
const YOUPASS_PAGES = 5

async function getText(url: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok)
    throw new Error(`Không mở được ${new URL(url).host} (HTTP ${res.status})`)
  return res.text()
}

function cached<T>(load: () => Promise<T>) {
  let hit: { at: number; value: T } | null = null
  let pending: Promise<T> | null = null
  return async () => {
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
    pending ??= load()
      .then((value) => {
        hit = { at: Date.now(), value }
        return value
      })
      .finally(() => {
        pending = null
      })
    return pending
  }
}

/** trang forecast mới nhất: tìm trong sitemap (năm sau có thể đổi đường dẫn), không thấy thì dùng đường dẫn đã biết */
async function datioUrl() {
  const maps = await Promise.all(
    [1, 2].map((n) =>
      getText(`https://ieltsdatio.edu.vn/m_preparation-sitemap${n}.xml`).catch(
        () => '',
      ),
    ),
  )
  const urls = [
    ...maps
      .join('\n')
      .matchAll(
        /<loc>(https:\/\/ieltsdatio\.edu\.vn\/[^<]*forecast-ielts-speaking-(\d{4})\/)<\/loc>/g,
      ),
  ]
  urls.sort((a, b) => Number(b[2]) - Number(a[2]))
  return urls[0]?.[1] ?? DATIO_SPEAKING_URL
}

export const speakingForecast = cached<SpeakingForecast>(async () => {
  const data = parseDatioSpeaking(await getText(await datioUrl()))
  if (!data.part1.length && !data.part2.length)
    throw new Error(
      'Không đọc được bộ đề Speaking, có thể trang nguồn đã đổi cấu trúc',
    )
  return data
})

export const reportedWriting = cached<ReportedPrompt[]>(async () => {
  const out: ReportedPrompt[] = []
  // tải lần lượt từng trang để không dồn request vào trang nguồn
  for (let p = 1; p <= YOUPASS_PAGES; p++) {
    const rows = parseYoupass(await getText(youpassWritingUrl(p)))
    if (!rows.length) break
    out.push(...rows)
  }
  if (!out.length)
    throw new Error(
      'Không đọc được đề Writing gần đây, có thể trang nguồn đã đổi cấu trúc',
    )
  return out
})

export type { ForecastPart1, ForecastPart2, SpeakingForecast } from './datio.ts'
export type { ReportedPrompt } from './youpass.ts'
