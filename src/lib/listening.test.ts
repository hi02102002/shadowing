import { describe, expect, it } from 'vitest'

import { countSpokenItems } from './listening.ts'

describe('countSpokenItems', () => {
  it('đếm mục đọc bằng chữ, bỏ qua số trả lời giữa hội thoại', () => {
    const transcript = [
      'Listening one. One.',
      "Hello. I'd like to have some shirts pressed.",
      'Two. Yes. Can I help you?',
      "Three. I'd like to order a large pot of coffee, please.",
      'Yes. For how many people? Two.',
      "That's all. Four.",
      'Three. Just leave them in the room.',
      'Five. Has anyone left a package for me?',
      'Thanks. Six.',
      'Could you send up a couple of extra towels?',
    ]
    expect(countSpokenItems(transcript)).toBe(6)
  })

  it('mục 1 không được đọc, các mục sau đọc bằng số', () => {
    const transcript = [
      'Good afternoon. Can I help you?',
      'Great. Thanks a lot. 2.',
      'Can I help you?',
      "That's too bad. 3. Can I help you, ma'am?",
    ]
    expect(countSpokenItems(transcript)).toBe(3)
  })

  it('hiểu "Number 3"', () => {
    expect(
      countSpokenItems(['Number 1. Hi.', 'Number 2. Hello.', 'Number 3. Bye.']),
    ).toBe(3)
  })

  it('lời thoại không đánh số', () => {
    expect(
      countSpokenItems([
        "Can I help you yes I can't open the window in my room",
        'I need two towels, please.',
      ]),
    ).toBe(0)
  })
})
