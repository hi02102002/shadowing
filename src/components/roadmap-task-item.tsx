import { Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  AudioLines,
  Blocks,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  Circle,
  ExternalLink,
  Headphones,
  Layers,
  Loader2,
  MessagesSquare,
  Mic,
  PenLine,
  Play,
  RefreshCw,
  Sparkles,
  Speech,
  Youtube,
  Zap,
  NotebookPen,
} from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import type { VideoSubRoute } from '#/hooks/use-video-import'
import { TALK_LEVELS } from '#/lib/conversation'
import type { TalkLevel } from '#/lib/conversation'
import { formatDuration } from '#/lib/format'
import { groupLabel } from '#/lib/grammar'
import { LEVELS } from '#/lib/levels'
import type { Level } from '#/lib/levels'
import {
  LISTENING_LEVELS,
  LISTENING_SOURCES,
  LISTENING_SOURCE_INFO,
} from '#/lib/listening'
import type { ListeningLevel, ListeningSource } from '#/lib/listening'
import {
  listeningQuery,
  listeningsQuery,
  readingQuery,
  readingsQuery,
  roadmapQuery,
  roadmapsQuery,
} from '#/lib/queries'
import {
  LIBRARY_SOURCES,
  READING_LEVELS,
  READING_SOURCE_INFO,
} from '#/lib/reading-topics'
import type { LibrarySource, ReadingLevel } from '#/lib/reading-topics'
import { REFLEX_LEVELS, REFLEX_MODES } from '#/lib/reflex'
import type { ReflexLevel, ReflexMode } from '#/lib/reflex'
import { SHADOWING_LEVELS } from '#/lib/shadowing-basics'
import type { ShadowingLevel } from '#/lib/shadowing-basics'
import { activityLabel, isVideoActivity } from '#/lib/roadmap'
import { cn } from '#/lib/utils'
import { TASK1_KINDS } from '#/lib/writing-topics'
import type { Task1Kind } from '#/lib/writing-topics'
import { importListening } from '#/server/fns/listening'
import { generateReading, importReading } from '#/server/fns/reading'
import {
  openTaskDeck,
  swapTaskVideo,
  toggleRoadmapTask,
} from '#/server/fns/roadmap'
import type { RoadmapDetail } from '#/server/fns/roadmap'

/** biểu tượng theo loại hoạt động của lộ trình */
export function activityIcon(type: string) {
  switch (type) {
    case 'shadow':
      return AudioLines
    case 'dictation':
      return PenLine
    case 'pronounce':
      return Mic
    case 'listening':
      return Headphones
    case 'reading':
      return BookOpenText
    case 'grammar':
      return BookOpen
    case 'talk':
    case 'speaking':
      return MessagesSquare
    case 'reflex':
      return Zap
    case 'chunks':
      return Blocks
    case 'ipa':
      return Speech
    case 'flashcards':
      return Layers
    case 'writing':
      return NotebookPen
    default:
      return Sparkles
  }
}

/** một việc trong ngày của lộ trình: nút mở đúng bài/tính năng và đánh dấu xong; dùng ở /roadmap và tab Tổng quan IELTS */
export function RoadmapTaskItem({
  task,
  roadmapId,
  importingUrl,
  onImportVideo,
  ielts = false,
}: {
  task: RoadmapDetail['tasks'][number]
  roadmapId: number
  /** lộ trình luyện thi IELTS: bài đọc AI soạn theo dạng đề IELTS */
  ielts?: boolean
  importingUrl: string | null
  onImportVideo: (url: string, subRoute?: VideoSubRoute) => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const Icon = activityIcon(task.activityType)
  const completed = Boolean(task.completedAt)

  const toggle = useMutation({
    mutationFn: () =>
      toggleRoadmapTask({
        data: { taskId: task.id, completed: !completed },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: roadmapQuery(roadmapId).queryKey,
      })
      void queryClient.invalidateQueries({
        queryKey: roadmapsQuery().queryKey,
      })
    },
  })

  const swapVideo = useMutation({
    mutationFn: (preferSource?: 'elllo' | 'youtube') =>
      swapTaskVideo({ data: { taskId: task.id, preferSource } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: roadmapQuery(roadmapId).queryKey,
      })
    },
  })

  const openListening = useMutation({
    mutationFn: async () => {
      const res = task.resource
      if (
        res?.url &&
        res.source &&
        LISTENING_SOURCES.includes(res.source as ListeningSource)
      ) {
        const level: ListeningLevel = LISTENING_LEVELS.includes(
          task.level as ListeningLevel,
        )
          ? (task.level as ListeningLevel)
          : 'B1'
        return importListening({
          data: {
            source: res.source as ListeningSource,
            url: res.url,
            level,
          },
        })
      }
      return null
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({
        queryKey: listeningsQuery().queryKey,
      })
      if (result?.id) {
        void queryClient.invalidateQueries({
          queryKey: listeningQuery(result.id).queryKey,
        })
        void navigate({ to: '/listening', search: { id: result.id } })
      } else {
        void navigate({ to: '/listening', search: {} })
      }
    },
  })

  const openReading = useMutation({
    mutationFn: async () => {
      const res = task.resource
      const level: ReadingLevel = READING_LEVELS.includes(
        task.level as ReadingLevel,
      )
        ? (task.level as ReadingLevel)
        : 'B1'
      if (
        res?.url &&
        res.source &&
        LIBRARY_SOURCES.includes(res.source as LibrarySource)
      ) {
        return importReading({
          data: {
            source: res.source as LibrarySource,
            url: res.url,
            level,
            levelLabel: level,
            format: res.source === 'cambridge-ielts' ? 'ielts' : 'standard',
          },
        })
      }
      return generateReading({
        data: {
          topic: task.topic || task.searchQuery || task.title,
          level,
          format: ielts ? 'ielts' : 'standard',
          count: 6,
        },
      })
    },
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries({ queryKey: readingsQuery().queryKey })
      void queryClient.invalidateQueries({
        queryKey: readingQuery(id).queryKey,
      })
      void navigate({ to: '/reading', search: { id } })
    },
  })

  const openDeck = useMutation({
    mutationFn: () => openTaskDeck({ data: { taskId: task.id } }),
    onSuccess: ({ deckId }) => {
      void queryClient.invalidateQueries({
        queryKey: roadmapQuery(task.roadmapId).queryKey,
      })
      void navigate({ to: '/flashcards/study', search: { deck: deckId } })
    },
  })

  const handleStartNonVideo = () => {
    const res = task.resource
    switch (task.activityType) {
      case 'grammar':
        if (res?.unitId) {
          void navigate({
            to: '/grammar/$unitId',
            params: { unitId: res.unitId },
          })
        } else {
          void navigate({ to: '/grammar' })
        }
        return
      case 'listening':
        openListening.mutate()
        return
      case 'reading':
        openReading.mutate()
        return
      case 'talk': {
        const talkLv: TalkLevel = TALK_LEVELS.includes(task.level as TalkLevel)
          ? (task.level as TalkLevel)
          : 'B1'
        void navigate({
          to: '/talk',
          search: {
            scenario: res?.scenario,
            topic: task.topic ?? task.title,
            level: talkLv,
          },
        })
        return
      }
      case 'reflex': {
        const reflexLv: ReflexLevel = REFLEX_LEVELS.includes(
          task.level as ReflexLevel,
        )
          ? (task.level as ReflexLevel)
          : 'B1'
        const reflexMode: ReflexMode = REFLEX_MODES.includes(
          res?.reflexMode as ReflexMode,
        )
          ? (res?.reflexMode as ReflexMode)
          : 'translate'
        void navigate({
          to: '/reflex',
          search: {
            mode: reflexMode,
            level: reflexLv,
            topic: task.topic ?? undefined,
          },
        })
        return
      }
      case 'speaking':
        void navigate({ to: '/ielts/speaking', search: { topic: res?.unitId } })
        return
      case 'writing': {
        const kind = res?.unitId?.startsWith('task1:')
          ? res.unitId.slice(6)
          : undefined
        void navigate({
          to: '/ielts/writing',
          search: kind
            ? {
                kind: TASK1_KINDS.includes(kind as Task1Kind)
                  ? (kind as Task1Kind)
                  : 'bar',
              }
            : { topic: res?.unitId },
        })
        return
      }
      case 'chunks': {
        const chunkTopic = task.topic || task.searchQuery || task.title
        void navigate({
          to: '/chunks',
          search: {
            level: LEVELS.includes(task.level as Level)
              ? (task.level as Level)
              : undefined,
            q: chunkTopic || undefined,
            page: 1,
            autoGen: '1',
          },
        })
        return
      }
      case 'ipa':
        if (res?.soundId === 'shadowing') {
          void navigate({
            to: '/ipa/shadowing',
            search: {
              topic: task.topic || task.title,
              level: SHADOWING_LEVELS.includes(task.level as ShadowingLevel)
                ? (task.level as ShadowingLevel)
                : undefined,
            },
          })
        } else if (res?.soundId) {
          void navigate({
            to: '/ipa/$soundId',
            params: { soundId: res.soundId },
          })
        } else {
          void navigate({ to: '/ipa' })
        }
        return
      case 'flashcards':
        openDeck.mutate()
        return
      default:
        void navigate({ to: '/' })
    }
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:p-4',
        completed ? 'bg-muted/30 opacity-75' : 'bg-background',
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => toggle.mutate()}
          disabled={toggle.isPending}
          className="mt-0.5 text-muted-foreground transition-colors hover:text-primary"
          aria-label={
            completed ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu đã hoàn thành'
          }
        >
          {completed ? (
            <CheckCircle2 className="size-5 text-emerald-500" />
          ) : (
            <Circle className="size-5" />
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Icon className="size-3" />
              {activityLabel(task.activityType)}
            </Badge>
            <Badge variant="outline">{task.level}</Badge>
            <span className="text-xs text-muted-foreground">
              {task.durationMinutes} phút
            </span>
          </div>

          <h4
            className={cn('text-sm font-semibold', completed && 'line-through')}
          >
            {task.title}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {task.description}
          </p>

          {/* Nếu là nhiệm vụ Video (Shadowing / Dictation / Pronounce) */}
          {isVideoActivity(task.activityType) && task.video && (
            <div className="mt-1 flex flex-col gap-3 rounded-xl border bg-muted/25 p-3 sm:flex-row sm:items-center">
              {task.video.thumbnail ? (
                <img
                  src={task.video.thumbnail}
                  alt={task.video.title}
                  className="aspect-video w-full shrink-0 rounded-lg object-cover sm:w-36"
                />
              ) : (
                <div className="grid aspect-video w-full shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground sm:w-36">
                  <AudioLines className="size-6" />
                </div>
              )}

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={task.videoImported ? 'default' : 'outline'}
                    className="text-[10px]"
                  >
                    {task.video.source === 'elllo'
                      ? 'ELLLO'
                      : task.video.source === 'library' || task.videoImported
                        ? 'Thư viện'
                        : 'YouTube'}
                  </Badge>
                  {task.video.channel && (
                    <span className="truncate text-xs text-muted-foreground">
                      {task.video.channel}
                    </span>
                  )}
                  {task.video.durationSec && (
                    <span className="text-xs text-muted-foreground">
                      · {formatDuration(task.video.durationSec)}
                    </span>
                  )}
                </div>
                <span className="line-clamp-2 text-sm font-medium">
                  {task.video.title}
                </span>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {task.videoImported && task.video.youtubeId ? (
                    <Button size="sm" asChild>
                      <Link
                        to={
                          task.activityType === 'dictation'
                            ? '/videos/$videoId/dictation'
                            : task.activityType === 'pronounce'
                              ? '/videos/$videoId/pronounce'
                              : '/videos/$videoId/shadow'
                        }
                        params={{ videoId: task.video.youtubeId }}
                      >
                        <Play className="size-3.5" />
                        Vào {activityLabel(task.activityType)}
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={importingUrl !== null}
                      onClick={() =>
                        task.video &&
                        onImportVideo(
                          task.video.url,
                          task.activityType as VideoSubRoute,
                        )
                      }
                    >
                      {importingUrl === task.video.url ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          Đang tải phụ đề…
                        </>
                      ) : (
                        <>
                          <Play className="size-3.5" />
                          Tải & vào {activityLabel(task.activityType)}
                        </>
                      )}
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={swapVideo.isPending}
                    onClick={() => swapVideo.mutate(undefined)}
                    title="Tìm một video khác trên YouTube / ELLLO cho bài này"
                  >
                    {swapVideo.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                    Đổi video khác
                  </Button>

                  <a
                    href={task.video.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="size-3" />
                    Nguồn
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Nếu là nhiệm vụ Video nhưng chưa tìm được video tự động (cho phép bấm tìm hoặc sang Khám phá) */}
          {isVideoActivity(task.activityType) && !task.video && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3">
              <span className="text-xs text-muted-foreground">
                Từ khoá gợi ý: <b>{task.searchQuery || task.topic}</b>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={swapVideo.isPending}
                  onClick={() => swapVideo.mutate('youtube')}
                >
                  {swapVideo.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Youtube className="size-3.5" />
                  )}
                  Tìm trên YouTube
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link
                    to="/explore"
                    search={{
                      level: LEVELS.includes(task.level as Level)
                        ? (task.level as Level)
                        : 'B1',
                      source: 'youtube',
                      q: task.searchQuery || task.topic || undefined,
                    }}
                  >
                    Mở trang Khám phá
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Nếu là nhiệm vụ Đọc / Nghe / Ngữ pháp / Hội thoại / Phản xạ / Chunks / IPA / Thẻ từ */}
          {!isVideoActivity(task.activityType) && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/25 px-3.5 py-2.5">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {task.activityType === 'grammar' && task.resource?.unitId ? (
                  <>
                    <span className="text-xs font-semibold text-primary">
                      English Grammar in Use · Unit {task.resource.unitId}
                    </span>
                    <span className="truncate text-xs text-foreground">
                      {task.resource.unitTitle} (
                      {groupLabel(task.resource.unitGroup ?? '')})
                    </span>
                  </>
                ) : task.activityType === 'listening' && task.resource ? (
                  <>
                    <span className="text-xs font-semibold text-primary">
                      Bài nghe:{' '}
                      {(
                        LISTENING_SOURCE_INFO as Partial<
                          Record<string, { label: string }>
                        >
                      )[task.resource.source ?? '']?.label ??
                        task.resource.source}
                    </span>
                    <span className="truncate text-xs text-foreground">
                      {task.resource.itemTitle}
                    </span>
                  </>
                ) : task.activityType === 'reading' && task.resource ? (
                  <>
                    <span className="text-xs font-semibold text-primary">
                      Bài đọc:{' '}
                      {(
                        READING_SOURCE_INFO as Partial<
                          Record<string, { label: string }>
                        >
                      )[task.resource.source ?? '']?.label ?? 'AI biên soạn'}
                    </span>
                    <span className="truncate text-xs text-foreground">
                      {task.resource.itemTitle}
                    </span>
                  </>
                ) : task.activityType === 'chunks' ? (
                  <>
                    <span className="text-xs font-semibold text-primary">
                      Kho Chunks · AI theo chủ đề
                    </span>
                    <span className="truncate text-xs text-foreground">
                      {task.resource?.itemTitle ||
                        task.topic ||
                        task.searchQuery}
                    </span>
                  </>
                ) : (
                  <span className="truncate text-xs text-muted-foreground">
                    {task.resource?.itemTitle ||
                      task.topic ||
                      task.searchQuery ||
                      activityLabel(task.activityType)}
                  </span>
                )}
              </div>

              <Button
                size="sm"
                onClick={handleStartNonVideo}
                disabled={
                  openListening.isPending ||
                  openReading.isPending ||
                  openDeck.isPending
                }
              >
                {openListening.isPending ||
                openReading.isPending ||
                openDeck.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Đang chuẩn bị bài…
                  </>
                ) : (
                  <>
                    Vào {activityLabel(task.activityType)}
                    <ArrowRight className="size-3.5" />
                  </>
                )}
              </Button>
            </div>
          )}
          {openDeck.error && (
            <p className="text-xs text-destructive">{openDeck.error.message}</p>
          )}
        </div>
      </div>
    </div>
  )
}
