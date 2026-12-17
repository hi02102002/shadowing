import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Layers, Loader2 } from 'lucide-react'

import { IELTS_TOPICS, ieltsDeckRef } from '#/lib/ielts'
import { decksQuery } from '#/lib/queries'
import { cn } from '#/lib/utils'
import { openIeltsDeck } from '#/server/fns/ielts'

export const Route = createFileRoute('/ielts/vocab')({
  head: () => ({ meta: [{ title: 'IELTS từ vựng · Shadowing' }] }),
  component: IeltsVocab,
})

/** bộ thẻ theo chủ đề thi; bấm để mở (lần đầu AI soạn) và ôn bằng lặp lại ngắt quãng */
function IeltsVocab() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: decks = [] } = useQuery(decksQuery())
  const byRef = new Map(decks.map((d) => [d.ref, d]))
  const open = useMutation({
    mutationFn: (topicId: string) => openIeltsDeck({ data: { topicId } }),
    onSuccess: ({ deckId }) => {
      void queryClient.invalidateQueries({ queryKey: decksQuery().queryKey })
      void navigate({ to: '/flashcards/study', search: { deck: deckId } })
    },
  })

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Layers className="size-6 text-primary" /> Từ vựng IELTS
        </h1>
        <p className="text-sm text-muted-foreground">
          Mỗi chủ đề thi là một bộ thẻ từ và collocation trình độ B2, có câu ví
          dụ theo văn phong Writing / Speaking. Lần đầu mở AI soạn bộ thẻ, sau
          đó ôn mỗi ngày theo lịch lặp lại ngắt quãng.
        </p>
      </header>
      {open.error && (
        <p className="text-sm text-destructive">{open.error.message}</p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {IELTS_TOPICS.map((t) => {
          const deck = byRef.get(ieltsDeckRef(t.id))
          const pending = open.isPending && open.variables === t.id
          return (
            <li key={t.id}>
              <button
                type="button"
                disabled={open.isPending}
                onClick={() => open.mutate(t.id)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/50 disabled:opacity-60',
                  deck && deck.dueCount > 0 && 'border-primary/60',
                )}
              >
                <span className="font-medium">{t.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {pending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : deck ? (
                    deck.dueCount > 0 ? (
                      <span className="font-medium text-primary">
                        {deck.dueCount} thẻ đến hạn
                      </span>
                    ) : (
                      `${deck.total} thẻ · ${deck.newCount} mới`
                    )
                  ) : (
                    'Chưa mở'
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
