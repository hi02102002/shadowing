import { describe, expect, it } from 'vitest'

import {
  COACH_FEATURES,
  coachPath,
  parseCoachText,
  parseInline,
  readCoachStream,
} from './coach'

describe('coachPath', () => {
  it('nhận đường dẫn tính năng, bỏ query / hash / dấu / cuối', () => {
    expect(coachPath('/flashcards')).toBe('/flashcards')
    expect(coachPath('/ielts/writing?task=2')).toBe('/ielts/writing')
    expect(coachPath('/review/#top')).toBe('/review')
    expect(coachPath('/')).toBe('/')
  })

  it('bỏ link ngoài và trang không có trong danh sách', () => {
    expect(coachPath('https://example.com')).toBeNull()
    expect(coachPath('/admin')).toBeNull()
    expect(coachPath('//evil.com')).toBeNull()
  })

  it('mọi tính năng có đường dẫn khác nhau', () => {
    const paths = COACH_FEATURES.map((f) => f.path)
    expect(new Set(paths).size).toBe(paths.length)
  })
})

describe('parseInline', () => {
  it('tách chữ đậm và link tính năng', () => {
    expect(
      parseInline('Ôn **10 phút** ở [Thẻ từ](/flashcards) trước.'),
    ).toEqual([
      { type: 'text', text: 'Ôn ' },
      { type: 'bold', text: '10 phút' },
      { type: 'text', text: ' ở ' },
      { type: 'link', text: 'Thẻ từ', to: '/flashcards' },
      { type: 'text', text: ' trước.' },
    ])
  })

  it('link lạ thành chữ thường', () => {
    expect(parseInline('xem [trang này](https://x.com)')).toEqual([
      { type: 'text', text: 'xem ' },
      { type: 'text', text: 'trang này' },
    ])
  })
})

describe('parseCoachText', () => {
  it('gom tiêu đề, đoạn văn và danh sách', () => {
    const blocks = parseCoachText(
      '## Hôm nay\nBạn đang giữ chuỗi tốt.\nTiếp tục nhé.\n\n1. Ôn thẻ\n2. Nghe\n- mẹo a\n* mẹo b',
    )
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'list',
      'list',
    ])
    expect(blocks[1]).toEqual({
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Bạn đang giữ chuỗi tốt. Tiếp tục nhé.' },
      ],
    })
    expect(blocks[2]).toMatchObject({ ordered: true, items: { length: 2 } })
    expect(blocks[3]).toMatchObject({ ordered: false, items: { length: 2 } })
  })

  it('danh sách số bị đoạn văn chen giữa vẫn giữ số thứ tự', () => {
    const blocks = parseCoachText('1. Nghe\nGiải thích bước 1\n2. Chép\n3. Nói')
    expect(blocks.map((b) => (b.type === 'list' ? b.start : b.type))).toEqual([
      1,
      'paragraph',
      2,
    ])
    expect(blocks[2]).toMatchObject({ items: { length: 2 } })
  })
})

const streamOf = (lines: string[]) =>
  (async () =>
    new Response(
      new ReadableStream({
        start(c) {
          for (const l of lines) c.enqueue(new TextEncoder().encode(l))
          c.close()
        },
      }),
    )) as unknown as typeof fetch

describe('readCoachStream', () => {
  it('ghép các đoạn kể cả khi một dòng bị cắt giữa hai chunk', async () => {
    let text = ''
    await readCoachStream(
      [],
      (d) => (text += d),
      new AbortController().signal,
      streamOf([
        '{"type":"delta","text":"Chào "}\n{"type":"del',
        'ta","text":"bạn"}\n{"type":"done"}\n',
      ]),
    )
    expect(text).toBe('Chào bạn')
  })

  it('báo lỗi từ server và luồng bị ngắt', async () => {
    const signal = new AbortController().signal
    await expect(
      readCoachStream(
        [],
        () => {},
        signal,
        streamOf(['{"type":"error","message":"hết quota"}\n']),
      ),
    ).rejects.toThrow('hết quota')
    await expect(
      readCoachStream(
        [],
        () => {},
        signal,
        streamOf(['{"type":"delta","text":"a"}\n']),
      ),
    ).rejects.toThrow('bị ngắt')
  })
})
