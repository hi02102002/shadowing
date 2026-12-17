import { describe, expect, it } from 'vitest'

import { parseDatioSpeaking } from './datio'
import { parseYoupass } from './youpass'

describe('Datio forecast Speaking', () => {
  const html = `<h1>Forecast IELTS Speaking 2026 Quý 3 (T9–12) – Full Đề &amp; Bài Mẫu</h1>
    <ol><li class="ftwp-item"><a><span>Work or studies</span></a></li></ol>
    <h2>Forecast IELTS Speaking Quý 3/2026 gồm gì?</h2><p>Giới thiệu.</p>
    <h2>Forecast IELTS Speaking Part 1 Quý 3/2026</h2>
    <p>Part 1 tập trung vào các chủ đề quen thuộc.</p>
    <h3><strong>Work or studies</strong></h3>
    <p>What subjects are you studying?</p><p>Do you like your subject?</p><p>Do you like your subject?</p>
    <p>Bài mẫu : <a href="#">link</a></p>
    <h2>Forecast IELTS Speaking Part 2-3 Quý 3/2026</h2>
    <p>Part 2 yêu cầu bạn nói liên tục.</p>
    <h3><strong>Describe a special cake you received from others</strong></h3>
    <p><strong>You should say:</strong></p><p>When it happened</p><p>And explain why it&#8217;s a special cake</p>
    <p><strong>Part 3</strong></p><p>Why do people buy cakes?</p><p>Why do people buy cakes?</p>
    <h2>Cách học Forecast hiệu quả</h2><h3>Mẹo 1</h3><p>Học đều.</p>`

  it('tách Part 1 theo chủ đề, Part 2 kèm gợi ý và Part 3; bỏ mục lục, bài mẫu, câu trùng, phần hướng dẫn', () => {
    expect(parseDatioSpeaking(html)).toEqual({
      title: 'Forecast IELTS Speaking 2026 Quý 3 (T9–12)',
      part1: [
        {
          topic: 'Work or studies',
          questions: [
            'What subjects are you studying?',
            'Do you like your subject?',
          ],
        },
      ],
      part2: [
        {
          title: 'Describe a special cake you received from others',
          bullets: ['When it happened', 'And explain why it’s a special cake'],
          part3: ['Why do people buy cakes?'],
        },
      ],
    })
  })
})

describe('YouPass đề thi thật', () => {
  it('đọc ngày, điểm thi, Task, đề và dạng bài; bỏ ghi chú forecast', () => {
    const html = `<article class="hub-day"><div class="hub-day-date"><time dateTime="2026-12-17"><strong>17/12</strong></time></div>
      <div class="hub-center"><div class="hub-center-head"><h2>IDP Lê Văn Sỹ</h2></div><div class="hub-part-rows">
      <div class="hub-part-row"><span class="hub-part-no">Task 1</span><div class="hub-part-main"><span class="hub-part-title">Diagram về máy lọc nước</span><span class="hub-part-types">Process</span><span class="hub-part-types">Có trong forecast của Ngọc Bách</span></div></div>
      <div class="hub-part-row"><span class="hub-part-no">Task 2</span><div class="hub-part-main"><span class="hub-part-title">Some say   cyclists should pass a test. To what extent do you agree or disagree?</span><span class="hub-part-types">To what extent agree or disagree</span></div></div>
      </div></div></article>`
    expect(parseYoupass(html)).toEqual([
      {
        date: '2026-12-17',
        centre: 'IDP Lê Văn Sỹ',
        part: 'Task 1',
        prompt: 'Diagram về máy lọc nước',
        types: ['Process'],
      },
      {
        date: '2026-12-17',
        centre: 'IDP Lê Văn Sỹ',
        part: 'Task 2',
        prompt:
          'Some say cyclists should pass a test. To what extent do you agree or disagree?',
        types: ['To what extent agree or disagree'],
      },
    ])
  })
})

describe('ieltstrainingonline.com', () => {
  it('lấy đề trong sitemap, bỏ Cambridge 14–18 và trang trùng', async () => {
    const { parseItoSitemap } = await import('./ito')
    const xml = [
      'practice-cam-10-reading-test-01-with-answer/',
      'practice-cam-10-reading-test-01-with-answer-2/',
      'practice-cam-14-listening-test-01-with-answer-and-transcript/',
      'practice-cam-21-listening-test-03-with-answer/',
    ]
      .map((p) => `<url><loc>https://ieltstrainingonline.com/${p}</loc></url>`)
      .join('')
    expect(parseItoSitemap(xml)).toEqual([
      {
        kind: 'reading',
        book: 10,
        test: 1,
        url: 'https://ieltstrainingonline.com/practice-cam-10-reading-test-01-with-answer/',
      },
      {
        kind: 'listening',
        book: 21,
        test: 3,
        url: 'https://ieltstrainingonline.com/practice-cam-21-listening-test-03-with-answer/',
      },
    ])
  })

  it('tách bài đọc và nhận dạng TFNG, nối tiêu đề, trắc nghiệm, điền từ trong bảng; ghép đáp án', async () => {
    const { parseItoReading } = await import('./ito')
    const pad = (t: string) => `<p style="padding-left: 30px;">${t}</p>`
    const html = `<div class="et_pb_text_inner">
      <h3>READING PASSAGE 1</h3><p>You should spend about 20 minutes on Questions 1-6.</p>
      <h2>Stepwells</h2><p>A</p><p>Stepwells were fundamental to life.</p><p>B</p><p>Many have been restored.</p>
      <h4>Questions 1–2</h4><p>Do the following statements agree with the information given in Reading Passage 1?</p>
      ${pad('<strong>TRUE</strong> if the statement agrees')}${pad('FALSE if it contradicts')}${pad('NOT GIVEN if there is no information')}
      <p><strong>1</strong> Stepwells exist all over the world.</p><p><strong>2</strong> Stepwells had many functions.</p>
      <h4>Questions 3-4</h4><p>Choose the correct heading for paragraphs A-B from the list of headings below.</p><p>List of Headings</p>
      ${pad('i A fresh goal')}${pad('ii Rising costs')}${pad('iii Restoration work')}
      <p>3 Paragraph A</p><p>4 Paragraph B</p>
      <p>Questions 5-7</p><p>Complete the table below.</p>
      <table><tr><td>Rani Ki Vav</td><td><p>Survived the 5………… of 2001</p><p>Costs 6 £________</p><p>Address: 24 7………. Road</p></td></tr></table>
      </div>
      <div class="et_pb_text_inner"><h2>Answer Cam 10 Reading Test 01</h2></div>
      <div class="et_pb_toggle"><h5 class="et_pb_toggle_title">Passage 1</h5><div class="et_pb_toggle_content">
      <p>1. FALSE</p><p>2. TRUE</p><p>3. i</p><p>4. iii</p><p>5. earthquake/ quake</p><p>6. 20(0)</p><p>7. Ardleigh</p></div></div>`
    const [p] = parseItoReading(html)
    expect(p.title).toBe('Stepwells')
    expect(p.paragraphs).toEqual([
      'A. Stepwells were fundamental to life.',
      'B. Many have been restored.',
    ])
    expect(p.questions.map((q) => [q.type, q.prompt, q.answers])).toEqual([
      ['tfng', 'Stepwells exist all over the world.', ['False']],
      ['tfng', 'Stepwells had many functions.', ['True']],
      ['heading', 'Paragraph A', ['i A fresh goal']],
      ['heading', 'Paragraph B', ['iii Restoration work']],
      ['gap', 'Rani Ki Vav: Survived the ___ of 2001', ['earthquake', 'quake']],
      ['gap', 'Rani Ki Vav: Costs £___', ['200', '20']],
      ['gap', 'Rani Ki Vav: Address: 24 ___ Road', ['Ardleigh']],
    ])
  })

  it('Listening: audio từng section, chọn hai đáp án, chọn chữ trong khung cho sơ đồ', async () => {
    const { parseItoListening } = await import('./ito')
    const pad = (t: string) => `<p style="padding-left: 30px;">${t}</p>`
    const html = `<h3 class="et_pb_module_header">SECTION 1</h3><audio><source src="https://x.test/s1.mp3?_=1"></audio>
      <div class="et_pb_text_inner"><h4>Questions 1 and 2</h4><p>Choose TWO letters A-C.</p><p>Which TWO facilities were improved?</p>
      ${pad('A the gym')}${pad('B the pool')}${pad('C the track')}
      <p>Questions 3–4</p><p>Choose TWO answers from the box and write the correct letter, A–C, next to Questions 3–4.</p>
      ${pad('A This was easy.')}${pad('B This was hard.')}${pad('C This was new.')}
      <p>Initial aim</p><p>3...............</p><p>↓</p><p>● The review was 4……… .</p></div>
      <div class="et_pb_toggle"><h5 class="et_pb_toggle_title">Part 1</h5><div class="et_pb_toggle_content"><p>1&amp;2 A, C</p><p>3 B</p><p>4 C</p></div></div>`
    const [s] = parseItoListening(html)
    expect(s.media).toEqual({ kind: 'audio', url: 'https://x.test/s1.mp3' })
    expect(s.questions.map((q) => [q.type, q.prompt, q.answers])).toEqual([
      [
        'multi',
        'Which TWO facilities were improved?',
        ['the gym', 'the track'],
      ],
      ['choice', 'Initial aim: ___', ['B This was hard.']],
      ['choice', 'The review was ___ .', ['C This was new.']],
    ])
  })
})
