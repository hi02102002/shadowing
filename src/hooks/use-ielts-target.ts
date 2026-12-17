import { useEffect, useState } from 'react'

import { SPEAKING_TARGETS } from '#/lib/speaking-topics'
import type { SpeakingTarget } from '#/lib/speaking-topics'

const TARGET_KEY = 'speaking-target'

/** band mục tiêu (5 | 6 | 7) chọn lần trước, dùng chung cho IELTS Speaking và Writing, nhớ trong trình duyệt */
export function useIeltsTarget() {
  const [target, setTarget] = useState<SpeakingTarget>('6')
  useEffect(() => {
    try {
      const v = localStorage.getItem(TARGET_KEY)
      if (SPEAKING_TARGETS.includes(v as SpeakingTarget))
        setTarget(v as SpeakingTarget)
    } catch {
      /* private mode */
    }
  }, [])
  const change = (v: SpeakingTarget) => {
    setTarget(v)
    try {
      localStorage.setItem(TARGET_KEY, v)
    } catch {
      /* private mode */
    }
  }
  return [target, change] as const
}
