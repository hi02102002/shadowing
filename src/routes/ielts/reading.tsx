import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenText, Loader2 } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { readingLibraryQuery, readingsQuery } from '#/lib/queries'
import { READING_SOURCE_INFO } from '#/lib/reading-topics'
import { importReading } from '#/server/fns/reading'
import type { ReadingLibraryItem } from '#/server/fns/reading'

export const Route = createFileRoute('/ielts/reading')({
  head: () => ({ meta: [{ title: 'IELTS Reading · Shadowing' }] }),
  component: IeltsReading,
})

const PAGE = 30

/** đề IELTS Academic Reading thật (Cambridge 10–21), câu hỏi và đáp án gốc; bấm để làm ở trang đọc hiểu */
function IeltsReading() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const {
    data = [],
    isLoading,
    error,
  } = useQuery(readingLibraryQuery('cambridge-ielts'))
  const open = useMutation({
    mutationFn: (i: ReadingLibraryItem) =>
      i.readingId
        ? Promise.resolve({ id: i.readingId })
        : importReading({
            data: {
              source: i.source,
              url: i.url,
              level: i.levels[0],
              levelLabel: i.levelLabel,
              format: 'ielts',
            },
          }),
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries({ queryKey: readingsQuery().queryKey })
      void queryClient.invalidateQueries({ queryKey: ['reading-library'] })
      void navigate({ to: '/reading', search: { id } })
    },
  })
  const q = query.trim().toLowerCase()
  const items = data.filter((i) => !q || i.title.toLowerCase().includes(q))
  const done = data.filter((i) => i.score != null).length

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <BookOpenText className="size-6 text-primary" /> Reading
        </h1>
        <p className="text-sm text-muted-foreground">
          {READING_SOURCE_INFO['cambridge-ielts'].detail}. Mỗi bài khoảng 13
          câu, làm trong 20 phút như thi thật. Đã làm {done}/{data.length} bài.
        </p>
      </header>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm theo tên bài, vd. Test 2 hoặc Passage 3"
      />
      {open.error && (
        <p className="text-sm text-destructive">{open.error.message}</p>
      )}
      {isLoading ? (
        <Loader2 className="mx-auto my-6 animate-spin text-muted-foreground" />
      ) : error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {items.slice(0, shown).map((i) => (
            <li key={i.url}>
              <button
                type="button"
                disabled={open.isPending}
                onClick={() => open.mutate(i)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted/50 disabled:opacity-60"
              >
                <span className="min-w-0 flex-1 truncate">{i.title}</span>
                {open.isPending && open.variables.url === i.url && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {i.readingId && (
                  <span className="shrink-0 text-xs text-primary">
                    {i.score != null ? `${i.score} đúng` : 'đã mở'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + PAGE)}>
          Xem thêm ({items.length - shown} bài)
        </Button>
      )}
    </div>
  )
}
