import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  Loader2,
  NotebookPen,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react'
import { z } from 'zod'

import { Task1Chart } from '#/components/task1-chart'
import { Button } from '#/components/ui/button'
import { Textarea } from '#/components/ui/textarea'
import { useIeltsTarget } from '#/hooks/use-ielts-target'
import {
  activityStatsQuery,
  mistakesQueryKey,
  reportedWritingQuery,
  statsQuery,
  writingAttemptQuery,
  writingAttemptsQuery,
} from '#/lib/queries'
import { SPEAKING_TARGETS, SPEAKING_TARGET_LABEL } from '#/lib/speaking-topics'
import { cn } from '#/lib/utils'
import {
  TASK1_KINDS,
  TASK1_KIND_LABEL,
  TASK1_KIND_TIP,
  TASK2_TOPICS,
  TASK2_TYPES,
  TASK2_TYPE_INFO,
  WRITING_ESSAY_MAX,
  WRITING_RULES,
  countWords,
} from '#/lib/writing-topics'
import type { Task1Kind, Task2Type, WritingTask } from '#/lib/writing-topics'
import { mistakeLabel } from '#/server/ai/prompts'
import {
  assessWriting,
  deleteWritingAttempt,
  generateTask1,
  submitWriting,
} from '#/server/fns/writing'
import type { WritingVisual } from '#/db/schema'

const searchSchema = z.object({
  id: z.number().int().optional().catch(undefined),
  /** lộ trình chọn sẵn: id đề Task 2 hoặc dạng biểu đồ Task 1 */
  topic: z.string().optional().catch(undefined),
  kind: z.enum(TASK1_KINDS).optional().catch(undefined),
})

export const Route = createFileRoute('/ielts/writing')({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: 'IELTS Writing · Shadowing' }] }),
  component: WritingPage,
})

/** đề đang viết; lưu cả bài nháp trong trình duyệt để lỡ tải lại trang không mất bài */
interface Draft {
  task: WritingTask
  topicId: string
  promptText: string
  visual: WritingVisual | null
  essay: string
  outline: string
  startedAt: number
}

const DRAFT_KEY = 'ielts-writing-draft'

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

function saveDraft(d: Draft | null) {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* private mode */
  }
}

function WritingPage() {
  const { id } = Route.useSearch()
  const [draft, setDraft] = useState<Draft | null>(null)
  const start = (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => {
    const next = { ...d, essay: '', outline: '', startedAt: Date.now() }
    saveDraft(next)
    setDraft(next)
  }
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      {draft ? (
        <Editor
          key={draft.startedAt}
          draft={draft}
          onCancel={() => {
            saveDraft(null)
            setDraft(null)
          }}
          onDone={() => setDraft(null)}
        />
      ) : id ? (
        <Result key={id} id={id} />
      ) : (
        <Picker onStart={start} onResume={setDraft} />
      )}
    </div>
  )
}

const chip = (on: boolean) =>
  cn(
    'rounded-full border px-3 py-1 text-sm transition-colors',
    on
      ? 'border-primary bg-primary text-primary-foreground'
      : 'text-muted-foreground hover:bg-muted',
  )

function TargetPicker() {
  const [target, setTarget] = useIeltsTarget()
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">Mục tiêu</span>
      {SPEAKING_TARGETS.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={target === t}
          onClick={() => setTarget(t)}
          className={chip(target === t)}
        >
          {SPEAKING_TARGET_LABEL[t]}
        </button>
      ))}
    </div>
  )
}

function Picker({
  onStart,
  onResume,
}: {
  onStart: (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => void
  onResume: (d: Draft) => void
}) {
  const { topic: plannedId, kind: plannedKind } = Route.useSearch()
  const [task, setTask] = useState<WritingTask>(plannedKind ? '1' : '2')
  const [saved, setSaved] = useState<Draft | null>(null)
  useEffect(() => setSaved(loadDraft()), [])
  const planned = TASK2_TOPICS.find((t) => t.id === plannedId)

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <NotebookPen className="size-6 text-primary" /> Writing
        </h1>
        <p className="text-sm text-muted-foreground">
          Viết như thi thật (Task 1: 20 phút, tối thiểu 150 từ; Task 2: 40 phút,
          tối thiểu 250 từ). AI chấm band theo 4 tiêu chí, chỉ ra câu sai và
          viết bài mẫu từ ý của bạn.
        </p>
      </header>

      <TargetPicker />

      {saved && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/60 bg-card p-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-primary">
              Bài đang viết dở · Task {saved.task}
            </p>
            <p className="truncate text-sm">{saved.promptText}</p>
            <p className="text-xs text-muted-foreground">
              {countWords(saved.essay)} từ
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => onResume(saved)}>
              Viết tiếp
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                saveDraft(null)
                setSaved(null)
              }}
            >
              Bỏ
            </Button>
          </div>
        </section>
      )}

      {planned && (
        <section className="flex flex-col gap-3 rounded-xl border border-primary/60 bg-card p-5 ring-1 ring-primary/20">
          <p className="text-xs font-medium text-primary">
            Đề Task 2 của lộ trình hôm nay ·{' '}
            {TASK2_TYPE_INFO[planned.type].label}
          </p>
          <p>{planned.prompt}</p>
          <Button
            className="w-fit"
            onClick={() =>
              onStart({
                task: '2',
                topicId: planned.id,
                promptText: planned.prompt,
                visual: null,
              })
            }
          >
            Viết đề này
          </Button>
        </section>
      )}

      <nav className="flex w-fit gap-1 rounded-lg bg-muted p-1">
        {(['1', '2'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTask(t)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm transition-colors',
              task === t
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {WRITING_RULES[t].label}
          </button>
        ))}
      </nav>

      {task === '1' ? (
        <Task1Picker planned={plannedKind} onStart={onStart} />
      ) : (
        <Task2Picker onStart={onStart} />
      )}

      <Reported task={task} onStart={onStart} />

      <CustomPrompt task={task} onStart={onStart} />

      <History />
    </>
  )
}

function Task1Picker({
  planned,
  onStart,
}: {
  planned?: Task1Kind
  onStart: (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => void
}) {
  const [kind, setKind] = useState<Task1Kind>(planned ?? 'bar')
  const [topic, setTopic] = useState('')
  const gen = useMutation({
    mutationFn: () =>
      generateTask1({ data: { kind, topic: topic.trim() || undefined } }),
    onSuccess: ({ prompt, visual }) =>
      onStart({ task: '1', topicId: 'ai', promptText: prompt, visual }),
  })
  return (
    <section
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-card p-5',
        planned && 'border-primary/60 ring-1 ring-primary/20',
      )}
    >
      {planned && (
        <p className="text-xs font-medium text-primary">
          Task 1 của lộ trình hôm nay: {TASK1_KIND_LABEL[planned]}
        </p>
      )}
      <h2 className="font-semibold">AI soạn đề Task 1 kèm số liệu</h2>
      <div className="flex flex-wrap gap-1.5">
        {TASK1_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={chip(kind === k)}
          >
            {TASK1_KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{TASK1_KIND_TIP[kind]}</p>
      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        maxLength={100}
        placeholder="Chủ đề (tuỳ chọn), vd. energy, tourism, coffee production"
        className="h-9 rounded-md border bg-background px-3 text-sm"
      />
      <Button
        className="w-fit"
        disabled={gen.isPending}
        onClick={() => gen.mutate()}
      >
        {gen.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}{' '}
        Tạo đề và bắt đầu viết
      </Button>
      {gen.error && (
        <p className="text-sm text-destructive">{gen.error.message}</p>
      )}
    </section>
  )
}

function Task2Picker({
  onStart,
}: {
  onStart: (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => void
}) {
  const [type, setType] = useState<Task2Type | null>(null)
  const topics = type
    ? TASK2_TOPICS.filter((t) => t.type === type)
    : TASK2_TOPICS
  const pick = (t: (typeof TASK2_TOPICS)[number]) =>
    onStart({ task: '2', topicId: t.id, promptText: t.prompt, visual: null })
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          onClick={() =>
            pick(topics[Math.floor(Math.random() * topics.length)])
          }
        >
          <Shuffle /> Đề ngẫu nhiên
        </Button>
        {[null, ...TASK2_TYPES].map((t) => (
          <button
            key={t ?? 'all'}
            type="button"
            aria-pressed={type === t}
            onClick={() => setType(t)}
            className={chip(type === t)}
          >
            {t ? TASK2_TYPE_INFO[t].label : 'Tất cả'}
          </button>
        ))}
      </div>
      {type && (
        <p className="text-sm text-muted-foreground">
          {TASK2_TYPE_INFO[type].tip}
        </p>
      )}
      <ul className="divide-y rounded-xl border bg-card">
        {topics.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => pick(t)}
              className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-muted/50"
            >
              <span className="text-xs text-muted-foreground">
                {TASK2_TYPE_INFO[t.type].label} · {t.topic}
              </span>
              <span className="text-sm">{t.prompt}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CustomPrompt({
  task,
  onStart,
}: {
  task: WritingTask
  onStart: (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => void
}) {
  const [text, setText] = useState('')
  const ok = text.trim().length >= 10
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Dán đề của bạn</h2>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={2000}
        placeholder={
          task === '1'
            ? 'Dán đề Task 1 và mô tả số liệu bằng chữ (vd. "Năm 2000: A 20%, B 35%…") để AI đối chiếu khi chấm.'
            : 'Dán đề Task 2, vd. "Some people believe that… To what extent do you agree or disagree?"'
        }
      />
      <Button
        className="w-fit"
        variant="outline"
        disabled={!ok}
        onClick={() =>
          onStart({
            task,
            topicId: 'custom',
            promptText: text.trim(),
            visual: null,
          })
        }
      >
        Viết đề này
      </Button>
    </section>
  )
}

function History() {
  const queryClient = useQueryClient()
  const { data = [] } = useQuery(writingAttemptsQuery())
  const remove = useMutation({
    mutationFn: (id: number) => deleteWritingAttempt({ data: { id } }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: writingAttemptsQuery().queryKey,
      }),
  })
  if (!data.length) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Bài đã viết</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {data.map((a) => (
          <li
            key={a.id}
            className="flex items-center gap-3 px-4 py-2.5 text-sm"
          >
            <span className="w-14 shrink-0 text-xs text-muted-foreground">
              Task {a.task}
            </span>
            <Link
              to="/ielts/writing"
              search={{ id: a.id }}
              className="min-w-0 flex-1 truncate text-foreground no-underline hover:underline"
            >
              {a.promptText}
            </Link>
            <span className="shrink-0 text-xs text-muted-foreground">
              {a.wordCount} từ
            </span>
            <span className="w-10 shrink-0 text-right font-semibold tabular-nums">
              {a.overall ?? '—'}
            </span>
            <button
              type="button"
              aria-label="Xoá bài"
              onClick={() => remove.mutate(a.id)}
              className="shrink-0 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const mmss = (sec: number) =>
  `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`

function Editor({
  draft,
  onCancel,
  onDone,
}: {
  draft: Draft
  onCancel: () => void
  onDone: () => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [target] = useIeltsTarget()
  const [essay, setEssay] = useState(draft.essay)
  const [outline, setOutline] = useState(draft.outline)
  const [timed, setTimed] = useState(true)
  const [now, setNow] = useState(Date.now())
  const rule = WRITING_RULES[draft.task]
  const words = countWords(essay)
  const elapsed = Math.floor((now - draft.startedAt) / 1000)
  const left = rule.minutes * 60 - elapsed

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  // lưu nháp sau mỗi lần gõ (gộp 0.5s)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(
      () => saveDraft({ ...draft, essay, outline }),
      500,
    )
    return () => clearTimeout(saveTimer.current)
  }, [draft, essay, outline])

  const submit = useMutation({
    mutationFn: async () => {
      const { id } = await submitWriting({
        data: {
          task: draft.task,
          topicId: draft.topicId,
          promptText: draft.promptText,
          visual: draft.visual,
          essay,
          durationSec: Math.min(elapsed, 4 * 3600),
          target,
        },
      })
      saveDraft(null)
      // chấm ngay; lỗi thì trang kết quả có nút chấm lại
      await assessWriting({ data: { id } }).catch(() => null)
      return id
    },
    onSuccess: (id) => {
      void queryClient.invalidateQueries({
        queryKey: writingAttemptsQuery().queryKey,
      })
      void queryClient.invalidateQueries({ queryKey: statsQuery().queryKey })
      void queryClient.invalidateQueries({
        queryKey: activityStatsQuery().queryKey,
      })
      void queryClient.invalidateQueries({ queryKey: mistakesQueryKey })
      onDone()
      void navigate({ to: '/ielts/writing', search: { id } })
    },
  })

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Chọn đề khác
        </button>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={timed}
            onChange={(e) => setTimed(e.target.checked)}
          />{' '}
          Bấm giờ {rule.minutes} phút
        </label>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
        <p className="text-xs font-medium text-muted-foreground">
          {rule.label}
        </p>
        <p className="whitespace-pre-line">{draft.promptText}</p>
        {draft.task === '2' && (
          <p className="text-sm text-muted-foreground">
            Write at least 250 words.
          </p>
        )}
      </section>
      {draft.visual && <Task1Chart visual={draft.visual} />}

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          Dàn ý (không chấm, chỉ để bạn lên ý trước khi viết)
        </summary>
        <Textarea
          className="mt-2"
          rows={4}
          value={outline}
          onChange={(e) => setOutline(e.target.value)}
          placeholder={'Mở bài: …\nThân bài 1: …\nThân bài 2: …\nKết bài: …'}
        />
      </details>

      <div className="sticky top-14 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/95 px-3 py-2 text-sm backdrop-blur">
        <span
          className={cn(
            'font-medium tabular-nums',
            words >= rule.minWords
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-muted-foreground',
          )}
        >
          {words} / {rule.minWords} từ
        </span>
        {timed && (
          <span
            className={cn(
              'flex items-center gap-1 tabular-nums',
              left <= 0
                ? 'font-semibold text-destructive'
                : left < 300
                  ? 'text-orange-600'
                  : 'text-muted-foreground',
            )}
          >
            <Timer className="size-4" />{' '}
            {left > 0 ? `còn ${mmss(left)}` : `hết giờ (quá ${mmss(-left)})`}
          </span>
        )}
      </div>

      <Textarea
        value={essay}
        onChange={(e) => setEssay(e.target.value)}
        maxLength={WRITING_ESSAY_MAX}
        rows={18}
        spellCheck={false}
        autoFocus
        placeholder="Viết bài ở đây. Xuống dòng hai lần để tách đoạn."
        className="min-h-96 font-serif text-base leading-relaxed"
      />
      <p className="-mt-4 text-xs text-muted-foreground">
        Kiểm tra chính tả của trình duyệt đã tắt, giống phòng thi. Bài nháp tự
        lưu trong trình duyệt.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={submit.isPending || words < 30}
          onClick={() => submit.mutate()}
        >
          {submit.isPending ? <Loader2 className="animate-spin" /> : <Check />}{' '}
          Nộp bài và chấm
        </Button>
        {words < rule.minWords && words >= 30 && (
          <span className="text-sm text-muted-foreground">
            Chưa đủ {rule.minWords} từ: vẫn chấm được nhưng sẽ bị trừ điểm.
          </span>
        )}
        {submit.isPending && (
          <span className="text-sm text-muted-foreground">
            AI đang chấm, mất khoảng 20–40 giây…
          </span>
        )}
      </div>
      {submit.error && (
        <p className="text-sm text-destructive">{submit.error.message}</p>
      )}
    </>
  )
}

function Result({ id }: { id: number }) {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery(writingAttemptQuery(id))
  const assess = useMutation({
    mutationFn: () => assessWriting({ data: { id } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: writingAttemptQuery(id).queryKey,
      })
      void queryClient.invalidateQueries({
        queryKey: writingAttemptsQuery().queryKey,
      })
    },
  })

  if (isLoading)
    return <Loader2 className="mx-auto animate-spin text-muted-foreground" />
  if (error || !data)
    return (
      <p className="text-destructive">
        {error?.message ?? 'Không tìm thấy bài viết'}
      </p>
    )
  const fb = data.feedback

  return (
    <>
      <Link
        to="/ielts/writing"
        search={{}}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Bài khác
      </Link>

      <section className="flex flex-col gap-2 rounded-xl border bg-card p-5">
        <p className="text-xs font-medium text-muted-foreground">
          Task {data.task} · {data.wordCount} từ ·{' '}
          {Math.round(data.durationSec / 60)} phút
        </p>
        <p className="whitespace-pre-line">{data.promptText}</p>
      </section>
      {data.visual && <Task1Chart visual={data.visual} />}

      {!fb ? (
        <section className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5">
          <p className="text-sm">
            Bài chưa được chấm (AI lỗi hoặc đang chấm dở).
          </p>
          <Button disabled={assess.isPending} onClick={() => assess.mutate()}>
            {assess.isPending ? (
              <Loader2 className="animate-spin" />
            ) : (
              <RotateCcw />
            )}{' '}
            Chấm lại
          </Button>
          {assess.error && (
            <p className="text-sm text-destructive">{assess.error.message}</p>
          )}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-4 rounded-xl border bg-card p-5">
            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-bold tabular-nums text-primary">
                {fb.overall}
              </span>
              <span className="text-sm text-muted-foreground">
                band ước lượng
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fb.criteria.map((c) => (
                <div key={c.name} className="rounded-lg border p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{c.name}</span>
                    <span className="font-semibold tabular-nums">{c.band}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {c.comment}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-sm">{fb.summary}</p>
          </section>

          {fb.corrections.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="font-semibold">Câu nên sửa</h2>
              <ul className="flex flex-col gap-2">
                {fb.corrections.map((c, i) => (
                  <li key={i} className="rounded-lg border bg-card p-3 text-sm">
                    <p className="text-muted-foreground line-through decoration-destructive/60">
                      {c.said}
                    </p>
                    <p className="font-medium">{c.better}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {mistakeLabel(c.type)} · {c.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {fb.vocabulary.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="font-semibold">Từ vựng nâng band</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {fb.vocabulary.map((v) => (
                  <li
                    key={v.en}
                    className="rounded-lg border bg-card px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{v.en}</span>{' '}
                    <span className="text-muted-foreground">· {v.vi}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">Bài mẫu</h2>
            <div className="whitespace-pre-line rounded-xl border bg-card p-5 font-serif leading-relaxed">
              {fb.sample}
            </div>
          </section>
        </>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Bài của bạn</h2>
        <div className="whitespace-pre-line rounded-xl border bg-card p-5 font-serif leading-relaxed">
          {data.essay}
        </div>
      </section>
    </>
  )
}

/** dạng hình Task 1 từ nhãn của YouPass; Map chưa vẽ được */
function kindOf(types: string[]): Task1Kind | null {
  const t = types.join(' ').toLowerCase()
  if (/map/.test(t)) return null
  if (/process|diagram/.test(t)) return 'process'
  if (/table/.test(t)) return 'table'
  if (/pie/.test(t)) return 'pie'
  if (/line/.test(t)) return 'line'
  return 'bar'
}

const ddmm = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7)

/** đề thí sinh gặp ở các buổi thi gần đây tại Việt Nam (YouPass); Task 1 chỉ có mô tả nên AI dựng số liệu theo đề */
function Reported({
  task,
  onStart,
}: {
  task: WritingTask
  onStart: (d: Omit<Draft, 'essay' | 'outline' | 'startedAt'>) => void
}) {
  const { data, isLoading, error } = useQuery(reportedWritingQuery())
  const [shown, setShown] = useState(15)
  const gen = useMutation({
    mutationFn: (r: { kind: Task1Kind; prompt: string }) =>
      generateTask1({ data: { kind: r.kind, topic: r.prompt } }),
    onSuccess: ({ prompt, visual }) =>
      onStart({ task: '1', topicId: 'reported', promptText: prompt, visual }),
  })
  // cùng một đề có thể ra ở nhiều điểm thi: chỉ giữ lần gần nhất
  const seen = new Set<string>()
  const rows = (data ?? []).filter((r) => {
    if (r.part !== `Task ${task}` || seen.has(r.prompt)) return false
    seen.add(r.prompt)
    return true
  })

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <div>
        <h2 className="font-semibold">Đề thi thật gần đây</h2>
        <p className="text-sm text-muted-foreground">
          Thí sinh báo lại sau mỗi buổi thi ở Việt Nam (nguồn YouPass).{' '}
          {task === '1'
            ? 'Đề Task 1 không kèm hình: bấm để AI dựng số liệu theo đúng đề rồi viết.'
            : 'Bấm để viết đề này.'}
        </p>
      </div>
      {gen.error && (
        <p className="text-sm text-destructive">{gen.error.message}</p>
      )}
      {isLoading ? (
        <Loader2 className="animate-spin text-muted-foreground" />
      ) : error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {rows.slice(0, shown).map((r) => {
            const kind = task === '1' ? kindOf(r.types) : null
            const disabled = task === '1' && (!kind || gen.isPending)
            return (
              <li key={r.date + r.centre + r.prompt}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    task === '2'
                      ? onStart({
                          task: '2',
                          topicId: 'reported',
                          promptText: r.prompt,
                          visual: null,
                        })
                      : kind && gen.mutate({ kind, prompt: r.prompt })
                  }
                  className="flex w-full flex-col gap-0.5 px-3 py-2 text-left text-sm hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {ddmm(r.date)} · {r.centre}
                    {r.types.length > 0 && ` · ${r.types.join(', ')}`}
                    {task === '1' && !kind && ' · chưa hỗ trợ bản đồ'}
                    {gen.isPending && gen.variables.prompt === r.prompt && (
                      <Loader2 className="size-3 animate-spin" />
                    )}
                  </span>
                  <span>{r.prompt}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {rows.length > shown && (
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => setShown(shown + 15)}
        >
          Xem thêm ({rows.length - shown} đề)
        </Button>
      )}
    </section>
  )
}
