import { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Headphones, Loader2 } from 'lucide-react'

import { Input } from '#/components/ui/input'
import { listeningLibraryQuery } from '#/lib/queries'
import { LISTENING_SOURCE_INFO } from '#/lib/listening'
import { importListening } from '#/server/fns/listening'
import type { ListeningLibraryRow } from '#/server/fns/listening'

export const Route = createFileRoute('/ielts/listening')({
  head: () => ({ meta: [{ title: 'IELTS Listening · Shadowing' }] }),
  component: IeltsListening,
})

/** đề IELTS Listening Cambridge (4 section, đáp án gốc); bấm để làm ở trang luyện nghe */
function IeltsListening() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const {
    data = [],
    isLoading,
    error,
  } = useQuery(listeningLibraryQuery('cambridge-listening'))
  const open = useMutation({
    mutationFn: (i: ListeningLibraryRow) =>
      i.listeningId
        ? Promise.resolve({ id: i.listeningId })
        : importListening({
            data: {
              source: 'cambridge-listening',
              url: i.url,
              level: i.levels[0],
            },
          }),
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries({ queryKey: ['listenings'] })
      void queryClient.invalidateQueries({
        queryKey: ['listening-library', 'cambridge-listening'],
      })
      void navigate({ to: '/listening', search: { id } })
    },
  })
  const q = query.trim().toLowerCase()
  const items = data.filter((i) => !q || i.title.toLowerCase().includes(q))
  const done = data.filter((i) => i.score != null).length

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Headphones className="size-6 text-primary" /> Listening
        </h1>
        <p className="text-sm text-muted-foreground">
          {LISTENING_SOURCE_INFO['cambridge-listening'].detail}. Khi luyện thi,
          nghe mỗi section một lần, ghi đáp án trong lúc nghe rồi mới xem lời
          thoại. Đã làm {done}/{data.length} đề.
        </p>
      </header>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm theo tên đề"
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
          {items.map((i) => (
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
                {i.listeningId && (
                  <span className="shrink-0 text-xs text-primary">
                    {i.score != null ? `${i.score} đúng` : 'đã mở'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
