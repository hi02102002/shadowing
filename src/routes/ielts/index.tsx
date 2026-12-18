import { useEffect, useRef } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpenText,
  CalendarCheck,
  Clock,
  GraduationCap,
  Headphones,
  Layers,
  Lightbulb,
  Loader2,
  MessagesSquare,
  NotebookPen,
  RotateCcw,
} from 'lucide-react'

import { RoadmapTaskItem } from '#/components/roadmap-task-item'
import { Button } from '#/components/ui/button'
import { Progress } from '#/components/ui/progress'
import { useVideoImport } from '#/hooks/use-video-import'
import {
  roadmapQuery,
  roadmapsQuery,
  speakingAttemptsQuery,
  writingAttemptsQuery,
} from '#/lib/queries'
import {
  IELTS_PRESET_ID,
  ROADMAP_GOAL_PRESETS,
  isIeltsGoal,
} from '#/lib/roadmap'
import { createRoadmap, generateRoadmapWeek } from '#/server/fns/roadmap'
import type { RoadmapDetail } from '#/server/fns/roadmap'

export const Route = createFileRoute('/ielts/')({
  head: () => ({ meta: [{ title: 'IELTS · Shadowing' }] }),
  component: IeltsOverview,
})

const PRESET = ROADMAP_GOAL_PRESETS.find((p) => p.id === IELTS_PRESET_ID)!

function IeltsOverview() {
  const { data: roadmaps, isLoading } = useQuery(roadmapsQuery())
  // lộ trình luyện thi IELTS mới nhất
  const ielts = roadmaps?.find((r) => isIeltsGoal(r.goal))

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <GraduationCap className="size-6 text-primary" /> IELTS Academic
        </h1>
        <p className="text-sm text-muted-foreground">
          Mỗi ngày mở trang này, làm hết các việc của "Hôm nay" theo thứ tự rồi
          đánh dấu xong.
        </p>
        <Link
          to="/coach"
          className="flex w-fit items-center gap-1.5 text-sm text-primary"
        >
          <Lightbulb className="size-4" /> Chưa biết ôn thế nào? Hỏi Coach
        </Link>
      </header>

      {isLoading ? (
        <Loader2 className="mx-auto animate-spin text-muted-foreground" />
      ) : ielts ? (
        <Today roadmapId={ielts.id} />
      ) : (
        <CreatePlan />
      )}

      <Skills />
    </div>
  )
}

function CreatePlan() {
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: async () => {
      const { id } = await createRoadmap({
        data: {
          goal: PRESET.goalText,
          currentLevel: 'B1',
          targetLevel: 'B2',
          durationMonths: PRESET.defaultMonths,
          dailyMinutes: PRESET.defaultMinutes,
          focusSkills: PRESET.defaultSkills,
        },
      })
      await generateRoadmapWeek({ data: { roadmapId: id, weekNumber: 1 } })
      return id
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: roadmapsQuery().queryKey }),
  })
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-primary/60 bg-card p-5 ring-1 ring-primary/20">
      <h2 className="font-semibold">{PRESET.label}</h2>
      <p className="text-sm text-muted-foreground">{PRESET.summary}.</p>
      <p className="text-sm text-muted-foreground">
        AI chia 6 tháng thành các giai đoạn, rồi lập việc cụ thể cho từng ngày
        của mỗi tuần: hôm nay nghe đề nào, đọc bài nào, viết đề nào, nói đề nào,
        ôn bộ từ nào, mỗi việc bao nhiêu phút. Tuần sau được lập khi bạn học hết
        tuần này.
      </p>
      <Button
        className="w-fit"
        disabled={create.isPending}
        onClick={() => create.mutate()}
      >
        {create.isPending ? (
          <Loader2 className="animate-spin" />
        ) : (
          <CalendarCheck />
        )}{' '}
        Tạo lộ trình
      </Button>
      {create.isPending && (
        <p className="text-sm text-muted-foreground">
          AI đang lập lộ trình và việc của tuần 1, mất khoảng 1–2 phút…
        </p>
      )}
      {create.error && (
        <p className="text-sm text-destructive">{create.error.message}</p>
      )}
    </section>
  )
}

type Task = RoadmapDetail['tasks'][number]

/** ngày đang học: ngày đầu tiên (theo tuần, ngày) còn việc chưa xong; bỏ lỡ hôm qua thì hôm nay làm tiếp ngày đó */
function currentDay(tasks: Task[]) {
  const first = tasks.find((t) => !t.completedAt)
  if (!first) return null
  return {
    week: first.weekNumber,
    day: first.dayNumber,
    tasks: tasks.filter(
      (t) =>
        t.weekNumber === first.weekNumber && t.dayNumber === first.dayNumber,
    ),
  }
}

function Today({ roadmapId }: { roadmapId: number }) {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery(roadmapQuery(roadmapId))
  const { importUrl, importing, dialog } = useVideoImport()
  const generate = useMutation({
    mutationFn: (weekNumber: number) =>
      generateRoadmapWeek({ data: { roadmapId, weekNumber } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: roadmapQuery(roadmapId).queryKey,
      })
      void queryClient.invalidateQueries({ queryKey: roadmapsQuery().queryKey })
    },
  })

  const today = data ? currentDay(data.tasks) : null
  const lastWeek =
    data?.tasks.reduce((m, t) => Math.max(m, t.weekNumber), 0) ?? 0
  const nextWeek =
    !today && data && lastWeek < data.roadmap.totalWeeks ? lastWeek + 1 : null
  // học hết các tuần đã lập thì tự lập tuần kế tiếp (một lần; lỗi thì để người học bấm thử lại)
  const asked = useRef<number | null>(null)
  useEffect(() => {
    if (nextWeek && asked.current !== nextWeek && !generate.isPending) {
      asked.current = nextWeek
      generate.mutate(nextWeek)
    }
  }, [nextWeek, generate])

  if (isLoading)
    return <Loader2 className="mx-auto animate-spin text-muted-foreground" />
  if (error || !data)
    return (
      <p className="text-sm text-destructive">
        {error?.message ?? 'Không tải được lộ trình'}
      </p>
    )

  const { roadmap, tasks } = data
  const done = tasks.filter((t) => t.completedAt).length
  const week = today ? roadmap.weeks.find((w) => w.week === today.week) : null
  const phase = week
    ? roadmap.phases.find((p) => p.index === week.phaseIndex)
    : null

  return (
    <>
      {dialog}
      <section className="flex flex-col gap-2 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link
            to="/roadmap"
            search={{ id: roadmap.id }}
            className="font-medium text-foreground no-underline hover:underline"
          >
            {roadmap.title}
          </Link>
          <span className="text-muted-foreground">
            {done}/{tasks.length} việc đã xong · {roadmap.totalWeeks} tuần
          </span>
        </div>
        <Progress value={tasks.length ? (done / tasks.length) * 100 : 0} />
        {phase && (
          <p className="text-xs text-muted-foreground">
            Giai đoạn {phase.index}: {phase.title} — {phase.focus}
          </p>
        )}
      </section>

      {today ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-primary">
                Hôm nay · Tuần {today.week}, ngày {today.day}
              </p>
              <h2 className="text-lg font-semibold">
                {today.tasks[0]?.dayTitle}
              </h2>
              {week && (
                <p className="text-sm text-muted-foreground">
                  Chủ đề tuần: {week.title}
                </p>
              )}
            </div>
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Clock className="size-4" />{' '}
              {today.tasks.reduce((n, t) => n + t.durationMinutes, 0)} phút ·{' '}
              {today.tasks.filter((t) => t.completedAt).length}/
              {today.tasks.length} xong
            </span>
          </div>
          <div className="grid gap-3">
            {today.tasks.map((task) => (
              <RoadmapTaskItem
                key={task.id}
                task={task}
                roadmapId={roadmap.id}
                importingUrl={importing}
                onImportVideo={(url, sub) => importUrl(url, sub)}
                ielts
              />
            ))}
          </div>
          <NextDays tasks={tasks} today={today} />
        </section>
      ) : nextWeek ? (
        <section className="flex flex-col items-start gap-3 rounded-xl border bg-card p-5">
          {generate.isPending ? (
            <p className="flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" /> AI đang lập việc cho
              tuần {nextWeek}, mất khoảng 1 phút…
            </p>
          ) : (
            <>
              <p className="text-sm">Chưa lập được việc cho tuần {nextWeek}.</p>
              {generate.error && (
                <p className="text-sm text-destructive">
                  {generate.error.message}
                </p>
              )}
              <Button onClick={() => generate.mutate(nextWeek)}>
                <RotateCcw /> Lập tuần {nextWeek}
              </Button>
            </>
          )}
        </section>
      ) : (
        <section className="rounded-xl border bg-card p-5 text-sm">
          Bạn đã học hết lộ trình. Đặt lịch thi và làm đề thi thử nhé!
        </section>
      )}
    </>
  )
}

/** các ngày tiếp theo trong tuần, gọn một dòng mỗi ngày */
function NextDays({
  tasks,
  today,
}: {
  tasks: Task[]
  today: { week: number; day: number }
}) {
  const rest = new Map<number, Task[]>()
  for (const t of tasks) {
    if (t.weekNumber !== today.week || t.dayNumber <= today.day) continue
    rest.set(t.dayNumber, [...(rest.get(t.dayNumber) ?? []), t])
  }
  if (!rest.size) return null
  return (
    <details className="rounded-xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-medium">
        Các ngày còn lại của tuần {today.week}
      </summary>
      <ul className="mt-3 flex flex-col gap-2">
        {[...rest].map(([day, list]) => (
          <li key={day}>
            <span className="font-medium">Ngày {day}:</span> {list[0].dayTitle}
            <span className="text-muted-foreground">
              {' '}
              · {list.map((t) => t.title).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** lối vào từng kỹ năng kèm kết quả gần nhất */
function Skills() {
  const { data: speaking = [] } = useQuery(speakingAttemptsQuery())
  const { data: writing = [] } = useQuery(writingAttemptsQuery())
  const lastBand = (list: Array<{ overall: number | null }>) =>
    list.find((a) => a.overall != null)?.overall ?? null
  const cards = [
    {
      to: '/ielts/listening',
      label: 'Listening',
      icon: Headphones,
      note: 'Đề Cambridge, 4 section',
    },
    {
      to: '/ielts/reading',
      label: 'Reading',
      icon: BookOpenText,
      note: 'Đề Cambridge 10–21',
    },
    {
      to: '/ielts/writing',
      label: 'Writing',
      icon: NotebookPen,
      note:
        lastBand(writing) != null
          ? `Band gần nhất ${lastBand(writing)}`
          : 'Chưa viết bài nào',
    },
    {
      to: '/ielts/speaking',
      label: 'Speaking',
      icon: MessagesSquare,
      note:
        lastBand(speaking) != null
          ? `Band gần nhất ${lastBand(speaking)}`
          : 'Part 1, 2, 3',
    },
    {
      to: '/ielts/vocab',
      label: 'Từ vựng',
      icon: Layers,
      note: 'Bộ thẻ theo chủ đề thi',
    },
  ] as const
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Luyện thêm từng kỹ năng</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {cards.map(({ to, label, icon: Icon, note }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-foreground no-underline hover:bg-muted/50"
            >
              <Icon className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {note}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
