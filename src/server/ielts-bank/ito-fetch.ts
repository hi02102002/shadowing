/** tải trang đề ieltstrainingonline.com: danh sách đề (sitemap) và từng đề đã tách, giữ trong bộ nhớ vì mỗi trang ~400KB */
import {
  ITO_BASE,
  ITO_SITEMAP,
  parseItoListening,
  parseItoReading,
  parseItoSitemap,
} from './ito.ts'
import type { ItoPassage, ItoTest } from './ito.ts'
import type { ListeningSection } from '#/lib/listening.ts'

const CACHE_MS = 6 * 60 * 60 * 1000
const MAX_PAGES = 30

async function getText(url: string) {
  if (!url.startsWith(ITO_BASE))
    throw new Error('Link đề không thuộc ieltstrainingonline.com')
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok)
    throw new Error(
      `Không mở được ieltstrainingonline.com (HTTP ${res.status})`,
    )
  return res.text()
}

let sitemap: { at: number; tests: ItoTest[] } | null = null

export async function itoTests() {
  if (sitemap && Date.now() - sitemap.at < CACHE_MS) return sitemap.tests
  const tests = parseItoSitemap(await getText(ITO_SITEMAP))
  sitemap = { at: Date.now(), tests }
  return tests
}

/** đề đã tách theo địa chỉ trang; giữ tối đa MAX_PAGES đề, bỏ đề cũ nhất */
const pages = new Map<string, { at: number; value: unknown }>()

async function cachedPage<T>(
  url: string,
  parse: (html: string) => T,
): Promise<T> {
  const hit = pages.get(url)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as T
  const value = parse(await getText(url))
  pages.set(url, { at: Date.now(), value })
  if (pages.size > MAX_PAGES) pages.delete(pages.keys().next().value!)
  return value
}

export const itoReading = (url: string): Promise<ItoPassage[]> =>
  cachedPage(url, parseItoReading)

export async function itoListening(url: string): Promise<ListeningSection[]> {
  return cachedPage(url, parseItoListening)
}
