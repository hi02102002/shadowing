import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

/** trang Nói theo đề đã dời vào mục IELTS; giữ đường cũ để link và lịch sử cũ vẫn mở được */
export const Route = createFileRoute('/speaking')({
  validateSearch: z.object({
    id: z.number().int().optional().catch(undefined),
  }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/ielts/speaking',
      search: { id: search.id },
      replace: true,
    })
  },
})
