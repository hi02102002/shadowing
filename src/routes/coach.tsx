import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  BookX,
  CheckCircle2,
  Circle,
  Flame,
  Layers,
  Lightbulb,
  Loader2,
  Map,
  RotateCcw,
  Send,
  Square,
} from 'lucide-react'
import type { LinkProps } from '@tanstack/react-router'

import { Button } from '#/components/ui/button'
import { Progress } from '#/components/ui/progress'
import { Textarea } from '#/components/ui/textarea'
import {
  COACH_MAX_QUESTION,
  COACH_STARTERS,
  coachActivityLabel,
  parseCoachText,
  readCoachStream,
} from '#/lib/coach'
import type { CoachInline, CoachMessage } from '#/lib/coach'
import { coachSnapshotQuery } from '#/lib/queries'
import { activityLabel, isIeltsGoal } from '#/lib/roadmap'
import { cn } from '#/lib/utils'
import { mistakeLabel } from '#/server/ai/prompts'
import type { CoachSnapshot } from '#/server/coach'

export const Route = createFileRoute('/coach')({
  head: () => ({ meta: [{ title: 'Coach học tập · Shadowing' }] }),
  component: CoachPage,
})

/** lịch sử chat chỉ lưu trong trình duyệt này */
const STORAGE_KEY = 'coach-chat'

function loadHistory(): CoachMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? (parsed as Array<Partial<CoachMessage> | null>).filter(
          (m): m is CoachMessage =>
            (m?.role === 'user' || m?.role === 'coach') &&
            typeof m.text === 'string' &&
            m.text.trim() !== '',
        )
      : []
  } catch {
    return []
  }
}

function saveHistory(messages: CoachMessage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
  } catch {
    /* private mode */
  }
}

function CoachPage() {
  const [messages, setMessages] = useState<CoachMessage[]>([])
  const [loaded, setLoaded] = useState(false)
  const [draft, setDraft] = useState('')
  /** lời coach đang stream; null = không chờ trả lời */
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  /** lượt người học bấm dừng (khác lượt bị thay bởi lượt mới hay rời trang) */
  const stoppedRef = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const snapshot = useQuery(coachSnapshotQuery())

  const ask = async (history: CoachMessage[]) => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setMessages(history)
    setPending('')
    setError(null)
    let text = ''
    try {
      await readCoachStream(
        history,
        (delta) => {
          text += delta
          setPending(text)
        },
        ctrl.signal,
      )
      setMessages([...history, { role: 'coach', text: text.trim() }])
    } catch (err) {
      if (ctrl.signal.aborted) {
        // bấm dừng giữa chừng thì giữ phần đã viết; bị lượt mới thay thế / rời trang thì bỏ
        if (stoppedRef.current === ctrl && text.trim())
          setMessages([...history, { role: 'coach', text: text.trim() }])
        return
      }
      setError(
        err instanceof Error ? err.message : 'Coach đang bận, thử lại sau',
      )
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null
        setPending(null)
      }
    }
  }

  // lần đầu mở (chưa có lịch sử) thì coach tự xem dữ liệu và đưa lời khuyên
  useEffect(() => {
    const history = loadHistory()
    setMessages(history)
    setLoaded(true)
    if (!history.length) void ask([])
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    if (loaded) saveHistory(messages)
  }, [messages, loaded])

  // cuộn xuống khi có tin mới, không cuộn theo từng chữ đang stream
  const busy = pending !== null
  useEffect(() => {
    if (loaded) endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.length, busy, loaded])

  const send = (text: string) => {
    const q = text.trim().slice(0, COACH_MAX_QUESTION)
    if (!q || busy) return
    setDraft('')
    void ask([...messages, { role: 'user', text: q }])
  }

  const stop = () => {
    const ctrl = abortRef.current
    if (!ctrl) return
    stoppedRef.current = ctrl
    ctrl.abort()
    abortRef.current = null
    setPending(null)
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Lightbulb className="size-6 text-primary" /> Coach học tập
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Coach xem chuỗi ngày, lộ trình, sổ lỗi và điểm của bạn để gợi ý nên
            học gì, theo thứ tự nào và ôn thế nào. Hỏi thêm bất cứ điều gì về
            cách học.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!loaded}
          onClick={() => {
            void snapshot.refetch()
            void ask([])
          }}
        >
          <RotateCcw /> Phân tích lại từ đầu
        </Button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex min-w-0 flex-col gap-4">
          {messages.map((m, i) =>
            m.role === 'user' ? (
              <UserBubble key={i} text={m.text} />
            ) : (
              <CoachBubble key={i} text={m.text} />
            ),
          )}
          {pending !== null &&
            (pending ? (
              <CoachBubble text={pending} streaming />
            ) : (
              <div className="flex items-center gap-2 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Coach đang xem dữ liệu học của bạn…
              </div>
            ))}
          {error && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <span className="text-destructive">{error}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void ask(messages)}
              >
                <RotateCcw /> Thử lại
              </Button>
              {/chưa cấu hình|api key/i.test(error) && (
                <Link to="/settings" className="text-primary">
                  Mở Cài đặt
                </Link>
              )}
            </div>
          )}
          <div ref={endRef} />

          {!busy && loaded && (
            <div className="flex flex-wrap gap-2">
              {COACH_STARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="rounded-full border bg-background px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            className="sticky bottom-3 flex items-end gap-2 rounded-xl border bg-background/95 p-2 shadow-sm backdrop-blur"
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            <Textarea
              value={draft}
              maxLength={COACH_MAX_QUESTION}
              rows={1}
              placeholder="Hỏi coach, vd. mình hay nghe sót âm cuối thì luyện sao?"
              className="max-h-40 min-h-9 resize-none border-0 shadow-none focus-visible:ring-0"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault()
                  send(draft)
                }
              }}
            />
            {busy ? (
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={stop}
                aria-label="Dừng trả lời"
              >
                <Square />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!draft.trim()}
                aria-label="Gửi câu hỏi"
              >
                <Send />
              </Button>
            )}
          </form>
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          {snapshot.data ? (
            <SnapshotPanel data={snapshot.data} />
          ) : snapshot.error ? (
            <p className="text-sm text-destructive">{snapshot.error.message}</p>
          ) : (
            <Loader2 className="mx-auto animate-spin text-muted-foreground" />
          )}
        </aside>
      </div>
    </div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
      {text}
    </div>
  )
}

function CoachBubble({
  text,
  streaming,
}: {
  text: string
  streaming?: boolean
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Lightbulb className="size-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border bg-card px-4 py-3">
        <CoachText text={text} />
        {streaming && (
          <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-muted-foreground/60 align-middle" />
        )}
      </div>
    </div>
  )
}

/** markdown rút gọn của coach: tiêu đề, danh sách, in đậm, link tới tính năng trong app */
function CoachText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2.5 text-sm leading-relaxed">
      {parseCoachText(text).map((block, i) =>
        block.type === 'heading' ? (
          <h3 key={i} className="mt-1 font-semibold">
            <Inline parts={block.content} />
          </h3>
        ) : block.type === 'list' ? (
          (() => {
            const ListTag = block.ordered ? 'ol' : 'ul'
            return (
              <ListTag
                key={i}
                start={block.ordered ? block.start : undefined}
                className={cn(
                  'flex flex-col gap-1.5 pl-5',
                  block.ordered ? 'list-decimal' : 'list-disc',
                )}
              >
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Inline parts={item} />
                  </li>
                ))}
              </ListTag>
            )
          })()
        ) : (
          <p key={i}>
            <Inline parts={block.content} />
          </p>
        ),
      )}
    </div>
  )
}

function Inline({ parts }: { parts: CoachInline[] }) {
  return parts.map((p, i) =>
    p.type === 'bold' ? (
      <strong key={i} className="font-semibold">
        {p.text}
      </strong>
    ) : p.type === 'link' ? (
      <Link
        key={i}
        to={p.to as LinkProps['to']}
        className="font-medium text-primary underline-offset-2 hover:underline"
      >
        {p.text}
      </Link>
    ) : (
      <Fragment key={i}>{p.text}</Fragment>
    ),
  )
}

function PanelCard({
  title,
  icon: Icon,
  to,
  children,
}: {
  title: string
  icon: typeof Flame
  to?: LinkProps['to']
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <h2 className="flex items-center justify-between gap-2 text-sm font-semibold">
        <span className="flex items-center gap-1.5">
          <Icon className="size-4 text-muted-foreground" /> {title}
        </span>
        {to && (
          <Link to={to} className="text-xs font-normal text-primary">
            Mở
          </Link>
        )}
      </h2>
      {children}
    </section>
  )
}

function SnapshotPanel({ data }: { data: CoachSnapshot }) {
  const goalPct = Math.min(
    100,
    Math.round((data.todayCount / Math.max(1, data.dailyGoal)) * 100),
  )
  const recent = data.kinds
    .filter((k) => k.recent > 0)
    .sort((a, b) => b.recent - a.recent)
  const maxRecent = Math.max(1, ...recent.map((k) => k.recent))
  const untried = data.kinds.filter((k) => k.total === 0)
  const r = data.roadmap

  return (
    <>
      <PanelCard title="Nhịp học" icon={Flame} to="/stats">
        <p className="text-sm">
          Chuỗi <strong>{data.streak.current}</strong> ngày
          {data.streak.today ? ' · hôm nay đã học' : ' · hôm nay chưa học'}
        </p>
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Hôm nay</span>
            <span className="tabular-nums">
              {data.todayCount}/{data.dailyGoal} lượt
            </span>
          </div>
          <Progress value={goalPct} />
        </div>
        <p className="text-xs text-muted-foreground">
          {data.recentDays}/{data.recentWindow} ngày gần đây có học
        </p>
        {recent.length > 0 && (
          <ul className="flex flex-col gap-1 pt-1">
            {recent.map((k) => (
              <li key={k.kind} className="flex items-center gap-2 text-xs">
                <span className="w-24 shrink-0 truncate">
                  {coachActivityLabel(k.kind)}
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/70"
                    style={{ width: `${(k.recent / maxRecent) * 100}%` }}
                  />
                </span>
                <span className="w-8 text-right tabular-nums text-muted-foreground">
                  {k.recent}
                </span>
              </li>
            ))}
          </ul>
        )}
        {untried.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Chưa thử:{' '}
            {untried.map((k) => coachActivityLabel(k.kind)).join(', ')}
          </p>
        )}
      </PanelCard>

      <PanelCard
        title="Lộ trình"
        icon={Map}
        to={r && isIeltsGoal(r.goal) ? '/ielts' : '/roadmap'}
      >
        {r ? (
          <>
            <p className="line-clamp-2 text-sm">{r.title}</p>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {r.currentLevel} → {r.targetLevel}
                </span>
                <span className="tabular-nums">
                  {r.completedTasks}/{r.generatedTasks} việc
                </span>
              </div>
              <Progress
                value={
                  r.generatedTasks
                    ? (r.completedTasks / r.generatedTasks) * 100
                    : 0
                }
              />
            </div>
            {r.next ? (
              <>
                <p className="pt-1 text-xs font-medium text-muted-foreground">
                  Tuần {r.next.week} · ngày {r.next.day}
                </p>
                <ul className="flex flex-col gap-1">
                  {r.next.tasks.map((t, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs">
                      {t.done ? (
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      ) : (
                        <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={cn(
                          t.done && 'text-muted-foreground line-through',
                        )}
                      >
                        {activityLabel(t.activityType)}: {t.title}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Đã xong các việc hiện có, mở Lộ trình để tạo tuần tiếp theo.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Chưa có lộ trình. Tạo một lộ trình để coach theo sát từng ngày.
          </p>
        )}
      </PanelCard>

      <PanelCard title="Thẻ từ" icon={Layers} to="/flashcards">
        {data.cards.total ? (
          <p className="text-sm">
            <strong>{data.cards.due}</strong> thẻ đến hạn ôn ·{' '}
            {data.cards.fresh} thẻ mới
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có thẻ từ nào.</p>
        )}
      </PanelCard>

      <PanelCard title="Lỗi hay gặp" icon={BookX} to="/review">
        {data.mistakes.total ? (
          <ul className="flex flex-col gap-1 text-sm">
            {data.mistakes.byType.slice(0, 4).map((t) => (
              <li key={t.type} className="flex justify-between gap-2">
                <span>{mistakeLabel(t.type)}</span>
                <span className="tabular-nums text-muted-foreground">
                  {t.times} lần
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Sổ lỗi đang trống.</p>
        )}
      </PanelCard>
    </>
  )
}
