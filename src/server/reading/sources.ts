/** Thư viện bài đọc chia cấp độ từ các nguồn ngoài: mục lục (cache 6 giờ) và tải một bài */
import type { ReadingQuestion } from '#/db/schema.ts'
import type { LibrarySource, ReadingLevel } from '#/lib/reading-topics.ts'
import { ITO_BASE } from '../ielts-bank/ito.ts'
import { itoReading, itoTests } from '../ielts-bank/ito-fetch.ts'
import { BNE_BASE, bneCatalog, parseBneArticle } from './breaking-news.ts'
import {
  IELTS_BASE,
  IELTS_BOOKS,
  ieltsArticle,
  ieltsCatalog,
  parseIeltsUrl,
} from './cambridge-ielts.ts'
import type { IeltsData } from './cambridge-ielts.ts'
import { loadEssentialApp } from './essential-apps.ts'
import {
  EE_READING_BOOKS,
  EE_SITE,
  parseEssentialBook,
  parseEssentialUnit,
} from './essential.ts'
import {
  LINGUAPRESS_BASE,
  LINGUAPRESS_INDEXES,
  linguapressCatalog,
  parseLinguapressArticle,
  parseLinguapressIndex,
} from './linguapress.ts'
import {
  ONESTOP_RAW,
  ONESTOP_TREE,
  decodeOnestop,
  parseOnestopText,
  parseOnestopTree,
} from './onestop.ts'

export interface LibraryItem {
  source: LibrarySource
  /** trang (hoặc file) gốc của bài, cũng là khoá để biết bài đã mở chưa */
  url: string
  title: string
  /** các cấp CEFR bài thuộc về, để lọc */
  levels: ReadingLevel[]
  /** cấp độ theo cách gọi của nguồn, vd. "Level 4 · B1–B2" */
  levelLabel: string
  /** ngày đăng YYYY-MM-DD nếu nguồn có */
  date?: string
}

export interface LibraryArticle {
  title: string
  paragraphs: string[]
  /** câu hỏi gốc kèm đáp án nếu nguồn có (không có thì AI soạn) */
  questions?: ReadingQuestion[]
}

const BASES: Record<LibrarySource, string> = {
  essential: `${EE_SITE}book/`,
  'cambridge-ielts': IELTS_BASE,
  'breaking-news': BNE_BASE,
  onestop: ONESTOP_RAW,
  linguapress: LINGUAPRESS_BASE,
}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok)
    throw new Error(`Không mở được ${new URL(url).host} (HTTP ${res.status})`)
  return res
}

const getText = async (url: string) => (await get(url)).text()

const CACHE_MS = 6 * 60 * 60 * 1000
const cache = new Map<LibrarySource, { at: number; items: LibraryItem[] }>()

/** data.json dùng chung cache với các parser Listening. */
const ieltsData = (book: number) =>
  loadEssentialApp(`ielts-academic-${book}`) as Promise<IeltsData>

const LOADERS: Record<LibrarySource, () => Promise<LibraryItem[]>> = {
  // Cambridge 14–18 từ essentialenglish.review, các sách còn lại (10–13, 19–21) từ ieltstrainingonline.com
  'cambridge-ielts': async () => {
    const [ee, ito] = await Promise.all([
      Promise.all(
        IELTS_BOOKS.map(async (b) => ieltsCatalog(b, await ieltsData(b))),
      ),
      itoTests().catch(() => []),
    ])
    const order = (label: string) =>
      [...label.matchAll(/\d+/g)].map((m) => Number(m[0]))
    return [
      ...ito
        .filter((t) => t.kind === 'reading')
        .flatMap((t) =>
          [1, 2, 3].map((p) => ({
            source: 'cambridge-ielts' as const,
            url: `${t.url}#p${p}`,
            title: `Cambridge ${t.book} · Test ${t.test} · Passage ${p}`,
            levels: ['B2' as const, 'C1' as const],
            levelLabel: `Cambridge ${t.book} · Test ${t.test} · Passage ${p}`,
          })),
        ),
      ...ee.flat(),
    ].sort((a, b) => {
      const [x, y] = [order(a.levelLabel), order(b.levelLabel)]
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
    })
  },
  essential: async () =>
    (
      await Promise.all(
        EE_READING_BOOKS.map(async (b) =>
          parseEssentialBook(await getText(`${EE_SITE}${b.slug}`), b),
        ),
      )
    ).flat(),
  'breaking-news': () => bneCatalog(getText),
  // API không cần đăng nhập giới hạn 60 lượt/giờ, cache đủ dùng
  onestop: async () =>
    parseOnestopTree(
      (await (await get(ONESTOP_TREE)).json()) as Parameters<
        typeof parseOnestopTree
      >[0],
    ),
  linguapress: async () =>
    linguapressCatalog(
      await Promise.all(
        LINGUAPRESS_INDEXES.map(async (u) =>
          parseLinguapressIndex(await getText(u), u),
        ),
      ),
    ),
}

export async function libraryCatalog(
  source: LibrarySource,
): Promise<LibraryItem[]> {
  const hit = cache.get(source)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items
  const items = await LOADERS[source]()
  if (!items.length)
    throw new Error(
      'Không đọc được mục lục bài đọc, có thể trang nguồn đã đổi cấu trúc',
    )
  cache.set(source, { at: Date.now(), items })
  return items
}

/** chỉ tải link thuộc đúng nguồn (link do client gửi lên) */
export async function fetchLibraryArticle(
  source: LibrarySource,
  url: string,
): Promise<LibraryArticle> {
  if (source === 'cambridge-ielts' && url.startsWith(ITO_BASE)) {
    const m = /#p(\d)$/.exec(url)
    const p = m
      ? (await itoReading(url.slice(0, m.index)))[Number(m[1]) - 1]
      : undefined
    if (!p?.paragraphs.length)
      throw new Error('Không tìm thấy bài đọc trong đề IELTS')
    return {
      title: p.title,
      paragraphs: p.paragraphs,
      questions: p.questions.length >= 3 ? p.questions : undefined,
    }
  }
  if (!url.startsWith(BASES[source]))
    throw new Error('Link bài đọc không thuộc nguồn này')
  if (source === 'cambridge-ielts') {
    const { book, test, passage } = parseIeltsUrl(url)
    return ieltsArticle(await ieltsData(book), test, passage)
  }
  if (source === 'onestop')
    return parseOnestopText(
      decodeOnestop(await (await get(url)).arrayBuffer()),
      url,
    )
  const html = await getText(url)
  if (source === 'essential') return parseEssentialUnit(html)
  return source === 'breaking-news'
    ? parseBneArticle(html)
    : parseLinguapressArticle(html)
}
