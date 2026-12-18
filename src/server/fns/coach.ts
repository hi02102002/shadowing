import { createServerFn } from '@tanstack/react-start'

import { coachSnapshot } from '../coach.ts'

/** dữ liệu học hiện tại cho bảng tóm tắt ở trang Coach */
export const getCoachSnapshot = createServerFn({ method: 'GET' }).handler(
  async () => coachSnapshot(),
)
