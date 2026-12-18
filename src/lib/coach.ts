/** Coach học tập (trang /coach): danh sách tính năng coach được phép dẫn tới, định dạng lời khuyên và luồng trả lời */

export interface CoachFeature {
  path: string
  label: string
  /** dùng để làm gì, đưa vào prompt cho coach chọn đúng chỗ */
  use: string
}

/** mọi trang coach được phép gợi ý; link ngoài danh sách này hiển thị thành chữ thường */
export const COACH_FEATURES: CoachFeature[] = [
  {
    path: '/',
    label: 'Thư viện video',
    use: 'mở một video để shadowing (nhại theo), chép chính tả từng câu và luyện phát âm từng câu có AI chấm',
  },
  {
    path: '/explore',
    label: 'Khám phá',
    use: 'tìm video YouTube / ELLLO theo cấp độ để thêm vào thư viện',
  },
  {
    path: '/roadmap',
    label: 'Lộ trình',
    use: 'tạo lộ trình học theo mục tiêu và làm danh sách việc mỗi ngày',
  },
  {
    path: '/ielts',
    label: 'IELTS',
    use: 'lộ trình luyện thi IELTS mỗi ngày, mở các phần thi',
  },
  {
    path: '/ielts/listening',
    label: 'IELTS Listening',
    use: 'làm đề Cambridge IELTS Listening có chấm điểm',
  },
  {
    path: '/ielts/reading',
    label: 'IELTS Reading',
    use: 'làm đề Cambridge IELTS Reading có chấm điểm',
  },
  {
    path: '/ielts/writing',
    label: 'IELTS Writing',
    use: 'viết Task 1 / Task 2 có bấm giờ, AI chấm band và viết bài mẫu',
  },
  {
    path: '/ielts/speaking',
    label: 'IELTS Speaking',
    use: 'nói Part 1-2-3 theo đề, AI chấm band 4 tiêu chí',
  },
  {
    path: '/ielts/vocab',
    label: 'IELTS từ vựng',
    use: 'từ vựng học thuật theo chủ đề thi',
  },
  {
    path: '/listening',
    label: 'Luyện nghe',
    use: 'nghe hội thoại / bản tin (Tactics, ELLLO, Breaking News) và trả lời câu hỏi',
  },
  {
    path: '/reading',
    label: 'Đọc hiểu',
    use: 'đọc bài theo cấp độ, làm câu hỏi và lưu từ mới',
  },
  {
    path: '/talk',
    label: 'Nói với AI',
    use: 'hội thoại nhập vai với AI, cuối buổi được sửa lỗi câu nói',
  },
  {
    path: '/reflex',
    label: 'Phản xạ',
    use: 'dịch nói Việt → Anh và trả lời nhanh dưới áp lực thời gian',
  },
  {
    path: '/ipa',
    label: 'Luyện IPA',
    use: 'luyện từng âm IPA hay nhầm và 4 trụ cột: âm, trọng âm, ngữ điệu, nhịp điệu',
  },
  {
    path: '/ipa/shadowing',
    label: 'Shadowing là gì?',
    use: 'hướng dẫn cách shadowing đúng cho người mới',
  },
  {
    path: '/pronounce',
    label: 'Nghe từ',
    use: 'nghe một từ / cụm từ được nói trong nhiều video thật',
  },
  {
    path: '/grammar',
    label: 'Ngữ pháp',
    use: 'học lý thuyết và làm bài tập 145 bài English Grammar in Use',
  },
  {
    path: '/chunks',
    label: 'Chunks',
    use: 'học cụm từ, collocation, khung câu thông dụng kèm nghe và đọc theo',
  },
  {
    path: '/flashcards',
    label: 'Thẻ từ',
    use: 'ôn thẻ từ vựng đến hạn theo lặp lại ngắt quãng (FSRS)',
  },
  {
    path: '/review',
    label: 'Sổ lỗi',
    use: 'xem lại các lỗi sai đã ghi từ mọi chế độ luyện và luyện lại',
  },
  {
    path: '/stats',
    label: 'Thống kê',
    use: 'chuỗi ngày học, lịch hoạt động, xu hướng điểm',
  },
]

const FEATURE_PATHS = new Set(COACH_FEATURES.map((f) => f.path))

export type CoachInline =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'link'; text: string; to: string }

export type CoachBlock =
  | { type: 'heading'; content: CoachInline[] }
  | { type: 'paragraph'; content: CoachInline[] }
  | {
      type: 'list'
      ordered: boolean
      /** số của mục đầu (danh sách số bị đoạn văn chen giữa vẫn đánh số tiếp) */
      start: number
      items: CoachInline[][]
    }

/** đường dẫn nội bộ có trong COACH_FEATURES (bỏ query / hash, dấu / cuối); không có thì null */
export function coachPath(to: string): string | null {
  if (!to.startsWith('/')) return null
  const path = to.split(/[?#]/)[0].replace(/(.)\/+$/, '$1')
  return FEATURE_PATHS.has(path) ? path : null
}

/** tách **đậm** và [chữ](/đường-dẫn) trong một dòng */
export function parseInline(line: string): CoachInline[] {
  const out: CoachInline[] = []
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const m of line.matchAll(re)) {
    if (m.index > last)
      out.push({ type: 'text', text: line.slice(last, m.index) })
    if (m[1]) out.push({ type: 'bold', text: m[1] })
    else {
      const to = coachPath(m[3])
      out.push(
        to ? { type: 'link', text: m[2], to } : { type: 'text', text: m[2] },
      )
    }
    last = m.index + m[0].length
  }
  if (last < line.length) out.push({ type: 'text', text: line.slice(last) })
  return out
}

/** markdown rút gọn mà coach được dặn dùng: tiêu đề ##, gạch đầu dòng, danh sách số, đoạn văn */
export function parseCoachText(text: string): CoachBlock[] {
  const blocks: CoachBlock[] = []
  let paragraph: string[] = []
  const flush = () => {
    if (paragraph.length)
      blocks.push({
        type: 'paragraph',
        content: parseInline(paragraph.join(' ')),
      })
    paragraph = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    const bullet = /^[-*•]\s+(.*)$/.exec(line)
    const numbered = /^(\d+)[.)]\s+(.*)$/.exec(line)
    if (!line) flush()
    else if (heading) {
      flush()
      blocks.push({ type: 'heading', content: parseInline(heading[1]) })
    } else if (bullet || numbered) {
      flush()
      const ordered = !!numbered
      const item = parseInline(bullet ? bullet[1] : numbered![2])
      const prev = blocks.at(-1)
      if (prev?.type === 'list' && prev.ordered === ordered)
        prev.items.push(item)
      else
        blocks.push({
          type: 'list',
          ordered,
          start: numbered ? Number(numbered[1]) : 1,
          items: [item],
        })
    } else paragraph.push(line)
  }
  flush()
  return blocks
}

export interface CoachMessage {
  role: 'user' | 'coach'
  text: string
}

/** giới hạn lịch sử gửi lên server: đủ ngữ cảnh mà không phình prompt */
export const COACH_MAX_MESSAGES = 20
export const COACH_MAX_QUESTION = 1000

export const COACH_STARTERS = [
  'Mình nên ôn thế nào trong tuần này?',
  'Mình yếu nghe, nên luyện theo thứ tự nào?',
  'Một buổi 30 phút nên chia thời gian ra sao?',
  'Làm sao nhớ từ vựng lâu mà không ngán?',
  'Ôn lại lỗi sai thế nào cho hiệu quả?',
  'Luyện IELTS Speaking và Writing thế nào?',
]

export type CoachStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string }

/** gửi lịch sử chat, nhận lời coach theo từng đoạn (NDJSON) */
export async function readCoachStream(
  messages: CoachMessage[],
  onDelta: (text: string) => void,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
) {
  const response = await fetcher('/api/coach-stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
    signal,
  })
  if (!response.ok)
    throw new Error((await response.text()) || `HTTP ${response.status}`)
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let done = false
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      buffer += decoder.decode(chunk.value, { stream: true })
      let newline: number
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline)
        buffer = buffer.slice(newline + 1)
        if (!line.trim()) continue
        const event = JSON.parse(line) as CoachStreamEvent
        if (event.type === 'error') throw new Error(event.message)
        if (event.type === 'delta') onDelta(event.text)
        else done = true
      }
    }
    if (!done) throw new Error('Luồng trả lời bị ngắt. Bạn có thể thử lại.')
  } finally {
    reader.releaseLock()
  }
}

/** nhãn các loại lượt luyện (ACTIVITY_KINDS trong src/server/activity.ts) */
export const COACH_ACTIVITY_LABEL: Record<string, string | undefined> = {
  dictation: 'Chép chính tả',
  pronunciation: 'Phát âm',
  review: 'Ôn thẻ từ',
  grammar: 'Ngữ pháp',
  conversation: 'Nói với AI',
  speaking: 'Nói theo đề',
  reading: 'Đọc hiểu',
  listening: 'Luyện nghe',
  reflex: 'Phản xạ',
  writing: 'Writing',
}

export const coachActivityLabel = (kind: string) =>
  COACH_ACTIVITY_LABEL[kind] ?? kind
