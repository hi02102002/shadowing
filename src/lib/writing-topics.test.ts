import { describe, expect, it } from 'vitest'

import { TASK2_TOPICS, countWords } from './writing-topics'

describe('countWords', () => {
  it('đếm từ, bỏ dấu câu đứng riêng và khoảng trắng thừa', () => {
    expect(countWords('  In my view,  education - is   key. ')).toBe(6)
    expect(countWords('')).toBe(0)
    expect(countWords('It rose by 25% in 2010.')).toBe(6)
  })
})

describe('TASK2_TOPICS', () => {
  it('id không trùng', () => {
    expect(new Set(TASK2_TOPICS.map((t) => t.id)).size).toBe(TASK2_TOPICS.length)
  })
})
