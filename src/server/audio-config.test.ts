import { describe, expect, it } from 'vitest'

import { audioLlmConfig, hasAudioLlm, lowestReasoningEffort } from './config.ts'
import type { AppConfig } from './config.ts'

const deepseek = {
  llmProvider: 'openai-compatible',
  llmModel: 'deepseek-chat',
  llmApiKey: 'k',
  llmBaseUrl: 'https://api.deepseek.com/v1',
  audioProvider: '',
  audioModel: '',
  audioApiKey: '',
  audioBaseUrl: '',
} as AppConfig

describe('cấu hình nghe audio', () => {
  it('DeepSeek làm mô hình chính thì không coi là nghe được audio', () => {
    expect(hasAudioLlm(deepseek)).toBe(false)
  })

  it('Gemini riêng cho audio: các lần gọi audio dùng Gemini, mô hình chính vẫn là DeepSeek', () => {
    const cfg = {
      ...deepseek,
      audioProvider: 'gemini',
      audioModel: 'gemini-2.5-flash',
      audioApiKey: 'g',
    } as AppConfig
    expect(hasAudioLlm(cfg)).toBe(true)
    expect(audioLlmConfig(cfg)).toMatchObject({
      llmProvider: 'gemini',
      llmModel: 'gemini-2.5-flash',
      llmApiKey: 'g',
      llmBaseUrl: '',
    })
    expect(cfg.llmModel).toBe('deepseek-chat')
  })

  it('chọn provider audio nhưng thiếu key thì chưa dùng được', () => {
    expect(
      hasAudioLlm({
        ...deepseek,
        audioProvider: 'gemini',
        audioModel: 'gemini-2.5-flash',
      }),
    ).toBe(false)
  })

  it('Claude không nghe audio; để "Dùng chung" với Gemini chính thì nghe được', () => {
    expect(
      hasAudioLlm({
        ...deepseek,
        llmProvider: 'anthropic',
        llmModel: 'claude-sonnet-5-5',
        llmBaseUrl: '',
      }),
    ).toBe(false)
    expect(
      hasAudioLlm({
        ...deepseek,
        llmProvider: 'gemini',
        llmModel: 'gemini-2.5-flash',
        llmBaseUrl: '',
      }),
    ).toBe(true)
  })
})

describe('không cho model suy nghĩ', () => {
  it('Gemini 2.5 Flash tắt hẳn, Gemini khác mức thấp nhất; model khác không gửi tham số', () => {
    expect(lowestReasoningEffort('gemini-2.5-flash')).toBe('none')
    expect(lowestReasoningEffort('google/gemini-2.5-flash-lite')).toBe('none')
    expect(lowestReasoningEffort('chib/gemini-3.8-flash')).toBe('low')
    expect(lowestReasoningEffort('deepseek-chat')).toBeUndefined()
    expect(lowestReasoningEffort('openai/gpt-5-mini')).toBeUndefined()
  })
})
