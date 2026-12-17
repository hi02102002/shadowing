/**
 * Đề Cambridge IELTS Academic trên ieltstrainingonline.com (Reading và Listening, kèm đáp án trên cùng trang, Listening có mp3 từng section).
 * Câu hỏi là các đoạn <p> thuần (không có ô trả lời): tách nhóm theo tiêu đề "Questions x–y", nhận dạng dạng câu từ lời hướng dẫn,
 * ghép đáp án ở khung "Answer". Nhóm nào không nhận ra dạng hoặc thiếu đáp án thì bỏ (bài ít câu quá thì AI soạn câu hỏi).
 */
import { parse } from 'node-html-parser'
import type { HTMLElement } from 'node-html-parser'

import type { ReadingQuestion } from '#/db/schema.ts'
import type { ListeningSection } from '#/lib/listening.ts'
import { expandAnswer } from '../reading/essential.ts'

export const ITO_BASE = 'https://ieltstrainingonline.com/'
export const ITO_SITEMAP = `${ITO_BASE}post-sitemap.xml`
/** Cambridge 14–18 đã lấy từ essentialenglish.review (đáp án gắn sẵn vào câu hỏi) nên không lấy lại ở đây */
export const ITO_SKIP_BOOKS = [14, 15, 16, 17, 18]

export interface ItoTest {
  kind: 'reading' | 'listening'
  book: number
  test: number
  url: string
}

/** các trang đề trong sitemap: practice-cam-{sách}-{reading|listening}-test-0{n}-with-answer… */
export function parseItoSitemap(xml: string): ItoTest[] {
  const seen = new Set<string>()
  const out: ItoTest[] = []
  for (const m of xml.matchAll(
    /<loc>(https:\/\/ieltstrainingonline\.com\/practice-cam-(\d+)-(reading|listening)-test-0?(\d)-with-answer[^<]*)<\/loc>/g,
  )) {
    const [, url, book, kind, test] = m
    const key = `${kind}-${book}-${test}`
    if (seen.has(key) || ITO_SKIP_BOOKS.includes(Number(book))) continue
    seen.add(key)
    out.push({
      kind: kind as ItoTest['kind'],
      book: Number(book),
      test: Number(test),
      url,
    })
  }
  return out.sort((a, b) => a.book - b.book || a.test - b.test)
}

const clean = (s: string) =>
  s
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** chữ của một khối, giữ xuống dòng ở <br> */
const linesOf = (el: HTMLElement) =>
  parse(
    el.innerHTML
      .replace(/\s+/g, ' ')
      .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n'),
  )
    .text.split('\n')
    .map(clean)
    .filter(Boolean)

interface Line {
  tag: string
  text: string
  /** dòng thụt lề: phương án A/B/C, danh sách tiêu đề, phương án nối */
  pad: boolean
  /** ô bảng: tên hàng (ô đầu) để biết chỗ trống thuộc mục nào */
  label?: string
  audio?: string
}

/** các khối nội dung theo thứ tự trang; bảng trải thành từng dòng của từng ô */
function contentLines(root: HTMLElement): Line[] {
  const out: Line[] = []
  for (const el of root.querySelectorAll(
    '.et_pb_text_inner > *, h3.et_pb_module_header, audio source, .et_pb_toggle_title, .et_pb_toggle_content > *',
  )) {
    if (el.tagName === 'SOURCE') {
      const src = el.getAttribute('src')
      if (src)
        out.push({
          tag: 'AUDIO',
          text: '',
          pad: false,
          audio: src.replace(/\?_=\d+$/, ''),
        })
      continue
    }
    if (el.tagName === 'TABLE') {
      for (const tr of el.querySelectorAll('tr')) {
        const cells = tr.querySelectorAll('td, th')
        const label = cells[0] ? clean(cells[0].text) : ''
        cells.forEach((td, i) => {
          for (const text of linesOf(td))
            out.push({
              tag: 'TD',
              text,
              pad: false,
              label: i > 0 ? label : undefined,
            })
        })
      }
      continue
    }
    if (el.tagName === 'UL' || el.tagName === 'OL') {
      for (const li of el.querySelectorAll('li'))
        out.push({ tag: 'P', text: clean(li.text), pad: false })
      continue
    }
    const pad = /padding-left/.test(el.getAttribute('style') ?? '')
    const cls = el.classList.contains('et_pb_toggle_title') ? 'KEY' : el.tagName
    for (const text of el.tagName === 'P' ? linesOf(el) : [clean(el.text)])
      for (const t of pad ? splitLettered(text) : [text])
        if (t) out.push({ tag: cls, text: t, pad })
  }
  return out
}

/** đáp án trong khung "Answer": "1. FALSE", "10. Four sides/ 4 sides", "11&12 A, C" → số câu → đáp án */
export function parseItoAnswers(lines: Line[]) {
  const key = new Map<number, string>()
  const start = lines.findIndex((l) => l.tag === 'KEY')
  if (start < 0) return key
  for (const l of lines.slice(start)) {
    const m =
      /^(\d{1,2})(?:\s*(?:&|and|,|-|–)\s*(\d{1,2}))?\s*[.):]?\s+(.+)$/i.exec(
        l.text,
      )
    if (!m) continue
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    for (let n = a; n <= b; n++) if (!key.has(n)) key.set(n, clean(m[3]))
  }
  return key
}

const base = { evidence: '', explanation: '' }
/** chỗ trống "6……" hoặc "6______", có thể kèm đơn vị tiền trước: "9 £………" */
const BLANK = /(\d{1,2})\s?([£$€]?)\s?(?:[….]{2,}[….]*|_{3,})/g
const ITEM = /^(\d{1,2})[.)]?\s+(.+)$/
const LETTER = /^([A-Z])[.)]?\s+(.+)$/
const ROMAN = /^([ivx]{1,5})[.)]?\s+(.+)$/i
/** "Questions 1–7", "Questions 11 and 12": tiêu đề nhóm, có trang để ở h4, có trang ở p */
const isGroupHead = (l: Line) =>
  !l.pad && /^questions?\s+\d+(\s*(?:[-–]|and|to)\s*\d+)?\s*$/i.test(l.text)

/** danh sách phương án dồn một dòng: "A Markus Heinrichs B Simone Shamay-Tsoory C …" → từng phương án */
function splitLettered(text: string): string[] {
  if (!/^A\s/.test(text)) return [text]
  const out: string[] = []
  let rest = text
  for (let c = 66; c <= 90; c++) {
    const i = rest.search(new RegExp(`\\s${String.fromCharCode(c)}\\s`))
    if (i < 0) break
    out.push(rest.slice(0, i).trim())
    rest = rest.slice(i).trim()
  }
  out.push(rest)
  return out
}

/** cách viết đáp án điền từ: "beach / beaches", "10(th) September", "A OR B" */
const variants = (answer: string) => [
  ...new Set(
    answer
      .split(/\s*\/\s*|\s+OR\s+/)
      .flatMap((a) => expandAnswer(clean(a)))
      .filter(Boolean),
  ),
]

const YNNG = ['Yes', 'No', 'Not Given']
const TFNG = ['True', 'False', 'Not Given']
const judge = (options: string[], ans: string) =>
  options.find(
    (o) => o.toLowerCase() === ans.toLowerCase().replace(/\s+/g, ' '),
  )

/** câu hỏi của một nhóm "Questions x–y" */
function groupQuestions(
  head: Line,
  lines: Line[],
  key: Map<number, string>,
): ReadingQuestion[] {
  const firstQ = lines.findIndex(
    (l) => !l.pad && (ITEM.test(l.text) || l.text.search(BLANK) >= 0),
  )
  const intro = lines.slice(0, firstQ < 0 ? lines.length : firstQ)
  const instructionLines = intro.filter((l) => !l.pad && l.tag === 'P')
  // TRUE / FALSE / NOT GIVEN nằm ở các dòng thụt lề nên nhận dạng trên cả phần đầu nhóm
  const instructionText = intro.map((l) => l.text).join(' ')
  const instruction =
    instructionLines.map((l) => l.text).join('\n') || undefined
  const extra = instruction ? { instruction } : {}
  // bỏ dòng ví dụ ("Example Answer / Paragraph F vii") khỏi các dòng thụt lề
  const pads: Line[] = []
  let skipExample = false
  for (const l of lines) {
    if (/^example/i.test(l.text)) skipExample = true
    else if (!l.pad) skipExample = false
    else if (!skipExample) pads.push(l)
  }

  if (
    /TRUE.*FALSE.*NOT GIVEN/i.test(instructionText) ||
    /YES.*NO.*NOT GIVEN/i.test(instructionText)
  ) {
    const yes = /YES.*NO.*NOT GIVEN/i.test(instructionText)
    const options = yes ? YNNG : TFNG
    return lines.flatMap((l) => {
      const m = !l.pad && ITEM.exec(l.text)
      const right = m ? judge(options, key.get(Number(m[1])) ?? '') : undefined
      return m && right
        ? [
            {
              type: yes ? 'ynng' : 'tfng',
              prompt: m[2],
              options,
              answers: [right],
              ...base,
              ...extra,
            },
          ]
        : []
    })
  }

  if (/list of headings/i.test(instructionText)) {
    const options = pads.filter((l) => ROMAN.test(l.text)).map((l) => l.text)
    return lines.flatMap((l) => {
      const m = !l.pad && ITEM.exec(l.text)
      const ans = m ? (key.get(Number(m[1])) ?? '').toLowerCase() : ''
      const right = options.find(
        (o) => ROMAN.exec(o)?.[1].toLowerCase() === ans,
      )
      return m && right && options.length >= 3
        ? [
            {
              type: 'heading',
              prompt: m[2],
              options,
              answers: [right],
              ...base,
              ...extra,
            },
          ]
        : []
    })
  }

  // chọn hai / ba phương án: một câu, đáp án là các phương án đúng
  if (/choose\s+(two|three)\s+letters/i.test(instructionText)) {
    const options = pads.filter((l) => LETTER.test(l.text))
    const nums = [...head.text.matchAll(/\d+/g)].map((x) => Number(x[0]))
    const letters = new Set(
      nums.flatMap(
        (n) => (key.get(n) ?? '').toUpperCase().match(/\b[A-Z]\b/g) ?? [],
      ),
    )
    const answers = options
      .filter((o) => letters.has(LETTER.exec(o.text)![1]))
      .map((o) => LETTER.exec(o.text)![2])
    const prompt = [
      ...instructionLines,
      ...lines.filter((l) => !l.pad && /\?$/.test(l.text)),
    ]
      .map((l) => l.text)
      .find((t) => /\?$/.test(t) || /which/i.test(t))
    return prompt && answers.length >= 2 && answers.length === letters.size
      ? [
          {
            type: 'multi',
            prompt,
            options: options.map((o) => LETTER.exec(o.text)![2]),
            answers,
            ...base,
            ...extra,
          },
        ]
      : []
  }

  if (
    /correct letter|choose the correct|which paragraph|which section|match each|correct ending|from the list|from the box|choose your answers/i.test(
      instructionText,
    )
  ) {
    const out: ReadingQuestion[] = []
    // phương án chung của cả nhóm (danh sách A–G) hoặc chữ cái đoạn văn ("Which paragraph contains…", A–H)
    const shared = pads
      .filter((l) => LETTER.test(l.text))
      .map((l) => LETTER.exec(l.text)![2])
    const range = /\b([A-Z])\s*[-–]\s*([A-Z])\b/.exec(instructionText)
    const letterRange = range
      ? Array.from(
          { length: range[2].charCodeAt(0) - range[1].charCodeAt(0) + 1 },
          (_, i) => String.fromCharCode(range[1].charCodeAt(0) + i),
        )
      : []
    // phương án riêng của câu: các dòng thụt lề ngay sau câu; chỉ một vài câu "có" thì đó là danh sách chung đặt sau câu cuối
    const ownOf = (i: number) => {
      const own: string[] = []
      for (
        let j = i + 1;
        j < lines.length && lines[j].pad && LETTER.test(lines[j].text);
        j++
      )
        own.push(lines[j].text)
      return own
    }
    const items = lines.flatMap((l, i) =>
      !l.pad && ITEM.test(l.text) ? [i] : [],
    )
    const perItem =
      items.filter((i) => ownOf(i).length >= 2).length * 2 > items.length
    for (const i of items) {
      const l = lines[i]
      const m = ITEM.exec(l.text)
      if (!m) continue
      const own = perItem ? ownOf(i) : []
      const letter = (key.get(Number(m[1])) ?? '')
        .trim()
        .toUpperCase()
        .charAt(0)
      if (!/[A-Z]/.test(letter)) continue
      if (own.length >= 2) {
        const pick = own.find((o) => LETTER.exec(o)![1] === letter)
        if (pick)
          out.push({
            type: 'choice',
            prompt: m[2],
            options: own.map((o) => LETTER.exec(o)![2]),
            answers: [LETTER.exec(pick)![2]],
            ...base,
            ...extra,
          })
      } else if (
        shared.length >= 2 &&
        letter.charCodeAt(0) - 65 < shared.length
      ) {
        const options = shared.map(
          (s, k) => `${String.fromCharCode(65 + k)} ${s}`,
        )
        out.push({
          type: 'choice',
          prompt: m[2],
          options,
          answers: [options[letter.charCodeAt(0) - 65]],
          ...base,
          ...extra,
        })
      } else if (letterRange.includes(letter)) {
        out.push({
          type: 'choice',
          prompt: m[2],
          options: letterRange,
          answers: [letter],
          ...base,
          ...extra,
        })
      }
    }
    // sơ đồ / ghi chú chọn chữ trong khung: chỗ trống "27……" thay cho câu; ngữ cảnh là chính dòng đó hoặc dòng tiêu đề phía trên
    if (shared.length >= 2) {
      const options = shared.map(
        (x, k) => `${String.fromCharCode(65 + k)} ${x}`,
      )
      lines.forEach((l, i) => {
        if (l.pad) return
        for (const b of l.text.matchAll(BLANK)) {
          const letter = (key.get(Number(b[1])) ?? '').trim().toUpperCase()
          const k = letter.length === 1 ? letter.charCodeAt(0) - 65 : -1
          if (k < 0 || k >= options.length) continue
          let prompt = clean(
            l.text
              .replace(b[0], ' \u0000 ')
              .replace(BLANK, ' … ')
              .replace('\u0000', '___')
              .replace(/^●\s*/, ''),
          )
          if (prompt === '___') {
            const above = lines
              .slice(0, i)
              .reverse()
              .find(
                (x) =>
                  !x.pad && !/^[↓→]$/.test(x.text) && x.text.search(BLANK) < 0,
              )
            prompt = above ? `${above.text}: ___` : prompt
          }
          out.push({
            type: 'choice',
            prompt,
            options,
            answers: [options[k]],
            ...base,
            ...extra,
          })
        }
      })
    }
    return out
  }

  // điền từ: chỗ trống "6……" trong câu, ghi chú, bảng; câu hỏi ngắn: "6 Which part…?"
  const out: ReadingQuestion[] = []
  const nums = [...head.text.matchAll(/\d+/g)].map((x) => Number(x[0]))
  const inRange = (n: number) =>
    nums.length < 2 || (n >= Math.min(...nums) && n <= Math.max(...nums))
  const done = new Set<number>()
  for (const l of lines) {
    if (l.pad && !l.text.search(BLANK)) continue
    const blanks = [...l.text.matchAll(BLANK)]
    if (blanks.length) {
      for (const b of blanks) {
        const n = Number(b[1])
        const ans = key.get(n)
        if (!ans || done.has(n)) continue
        done.add(n)
        // chỗ đang hỏi đánh dấu tạm rồi mới đổi thành ___ (BLANK cũng bắt "___")
        let context = l.text
          .replace(b[0], ` ${b[2]}\u0000 `)
          .replace(BLANK, ' … ')
          .replace('\u0000', '___')
        if (context.length > 220)
          context =
            (context.match(/[^.!?]+[.!?]*/g) ?? []).find((s) =>
              s.includes('___'),
            ) ?? context
        context = clean(
          context
            .replace(/^●\s*/, '')
            .replace(/^\d{1,2}\s+(?=\S)/, (x) => (Number(x) === n ? '' : x)),
        )
        out.push({
          type: 'gap',
          prompt: l.label ? `${l.label}: ${context}` : context,
          options: [],
          answers: variants(ans),
          ...base,
          ...extra,
        })
      }
      continue
    }
    // câu hỏi ngắn chỉ ở dòng văn (không phải ô bảng) và đúng khoảng số của nhóm
    const m = !l.pad && l.tag === 'P' && ITEM.exec(l.text)
    if (!m || done.has(Number(m[1])) || !inRange(Number(m[1]))) continue
    const ans = key.get(Number(m[1]))
    if (!ans) continue
    done.add(Number(m[1]))
    out.push({
      type: 'short',
      prompt: m[2],
      options: [],
      answers: variants(ans),
      ...base,
      ...extra,
    })
  }
  return out
}

/** các nhóm câu hỏi trong một đoạn dòng (một passage hoặc một section) */
function questionsIn(lines: Line[], key: Map<number, string>) {
  const out: ReadingQuestion[] = []
  let head: Line | null = null
  let group: Line[] = []
  const flush = () => {
    if (head) out.push(...groupQuestions(head, group, key))
  }
  for (const l of lines) {
    if (isGroupHead(l)) {
      flush()
      head = l
      group = []
    } else if (head) group.push(l)
  }
  flush()
  return out
}

export interface ItoPassage {
  title: string
  paragraphs: string[]
  questions: ReadingQuestion[]
}

export function parseItoReading(html: string): ItoPassage[] {
  const all = contentLines(parse(html))
  const key = parseItoAnswers(all)
  const keyAt = all.findIndex(
    (l) => l.tag === 'KEY' || (l.tag === 'H2' && /^answer/i.test(l.text)),
  )
  const lines = keyAt < 0 ? all : all.slice(0, keyAt)
  const starts = lines.flatMap((l, i) =>
    l.tag === 'H3' && /reading passage\s*\d/i.test(l.text) ? [i] : [],
  )
  return starts.map((s, k) => {
    const part = lines.slice(s + 1, starts[k + 1] ?? lines.length)
    // phần sau passage cuối có thể là link "Reading Test 02…"
    const stop = part.findIndex(
      (l) => /^(h3|h4)$/i.test(l.tag) && /reading test/i.test(l.text),
    )
    const chunk = stop < 0 ? part : part.slice(0, stop)
    const titleAt = chunk.findIndex((l) => l.tag === 'H2')
    const qAt = chunk.findIndex(isGroupHead)
    const bodyEnd = qAt < 0 ? chunk.length : qAt
    // phụ đề (h3) và đoạn văn; bỏ dòng chú thích dưới bài ("* agrarian: …")
    const body = chunk
      .slice(titleAt + 1, bodyEnd)
      .filter(
        (l) =>
          (l.tag === 'P' || l.tag === 'TD' || l.tag === 'H3') &&
          !/^-{5,}|^\*\s/.test(l.text),
      )
    const paragraphs: string[] = []
    for (let i = 0; i < body.length; i++) {
      const t = body[i].text
      if (/^you should spend about/i.test(t)) continue
      // đoạn đánh chữ: dòng "A" riêng rồi mới tới đoạn văn
      if (/^[A-Z]$/.test(t) && body[i + 1]) {
        paragraphs.push(`${t}. ${body[++i].text}`)
        continue
      }
      paragraphs.push(t)
    }
    // dạng nối tiêu đề có thể đặt câu hỏi trước bài: phần văn sau nhóm câu hỏi đầu không tính vào bài
    return {
      title:
        titleAt >= 0 && titleAt < bodyEnd
          ? chunk[titleAt].text
          : `Reading Passage ${k + 1}`,
      paragraphs,
      questions: questionsIn(chunk, key),
    }
  })
}

export function parseItoListening(html: string): ListeningSection[] {
  const all = contentLines(parse(html))
  const key = parseItoAnswers(all)
  const keyAt = all.findIndex(
    (l) => l.tag === 'KEY' || (l.tag === 'H2' && /^answer/i.test(l.text)),
  )
  const lines = keyAt < 0 ? all : all.slice(0, keyAt)
  const starts = lines.flatMap((l, i) =>
    l.tag === 'H3' &&
    /^(section|part)\s*\d/i.test(l.text) &&
    lines[i + 1]?.tag === 'AUDIO'
      ? [i]
      : [],
  )
  return starts.map((s, k) => {
    const part = lines.slice(s + 1, starts[k + 1] ?? lines.length)
    const audio = part.find((l) => l.tag === 'AUDIO')?.audio
    // phần sau section cuối là link sang test khác (H4 "Cam 10 Listening Test 02")
    const end = part.findIndex(
      (l) => l.tag === 'H4' && /listening test/i.test(l.text),
    )
    return {
      title: `Section ${k + 1}`,
      media: audio ? { kind: 'audio' as const, url: audio } : null,
      transcript: null,
      questions: questionsIn(end < 0 ? part : part.slice(0, end), key),
    }
  })
}
