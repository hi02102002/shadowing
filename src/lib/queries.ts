import { keepPreviousData, queryOptions } from '@tanstack/react-query'

import { listCatalog } from '#/server/fns/catalog.ts'
import type { CatalogSource } from '#/server/fns/catalog.ts'
import { dictationHistory } from '#/server/fns/dictation.ts'
import {
  pronunciationEngines,
  pronunciationHistory,
} from '#/server/fns/pronunciation.ts'
import { getEssentialBook, listEssentialBooks } from '#/server/fns/essential.ts'
import { listCards, listDecks, studyQueue } from '#/server/fns/flashcards.ts'
import { listMistakes, practiceStats } from '#/server/fns/review.ts'
import { activityStats, aiUsageStats } from '#/server/fns/stats.ts'
import { getCoachSnapshot } from '#/server/fns/coach.ts'
import {
  getConversation,
  listConversations,
} from '#/server/fns/conversation.ts'
import {
  getReflexSession,
  listReflexSessions,
  listReflexTopics,
} from '#/server/fns/reflex.ts'
import {
  getSpeakingAttempt,
  listSpeakingAttempts,
} from '#/server/fns/speaking.ts'
import { getWritingAttempt, listWritingAttempts } from '#/server/fns/writing.ts'
import { getReportedWriting, getSpeakingForecast } from '#/server/fns/ielts.ts'
import {
  getReading,
  listReadings,
  readingLibrary,
  readingPhrases,
  readingVocab,
} from '#/server/fns/reading.ts'
import {
  getListening,
  listListenings,
  listeningLibrary,
  listeningPhrases,
  listeningVocab,
} from '#/server/fns/listening.ts'
import type { LibrarySource } from './reading-topics.ts'
import type { ListeningSource } from './listening.ts'
import { getGrammarUnit, listGrammarUnits } from '#/server/fns/grammar.ts'
import { getSettings } from '#/server/fns/settings.ts'
import { getVideo, listVideos } from '#/server/fns/videos.ts'
import { videoPhrases, videoVocab, vocabMeanings } from '#/server/fns/vocab.ts'
import {
  listChunks,
  listChunkSources,
  listUserChunkImports,
  listUserChunks,
} from '#/server/fns/chunks.ts'
import { getRoadmap, listRoadmaps } from '#/server/fns/roadmap.ts'
import type { ChunkKind, ChunkLevel, ChunkTopic } from './chunks.ts'
import type { Level } from './levels.ts'

export const videosQuery = () =>
  queryOptions({
    queryKey: ['videos'],
    queryFn: () => listVideos(),
  })

export const chunksQuery = (filters: {
  level?: ChunkLevel
  topic?: ChunkTopic
  kind?: ChunkKind
  q?: string
  page: number
}) =>
  queryOptions({
    queryKey: [
      'chunks',
      filters.level ?? 'all',
      filters.topic ?? 'all',
      filters.kind ?? 'all',
      filters.q ?? '',
      filters.page,
    ],
    queryFn: () => listChunks({ data: filters }),
    staleTime: Infinity,
  })

/** tài liệu chunk người dùng tự nhập; đang xử lý thì hỏi lại mỗi 3 giây */
export const userChunkImportsQuery = () =>
  queryOptions({
    queryKey: ['user-chunk-imports'],
    queryFn: () => listUserChunkImports(),
    refetchInterval: (query) =>
      query.state.data?.some(
        (row) => row.status === 'running' || row.status === 'queued',
      )
        ? 3000
        : false,
  })

export const userChunksQuery = (filters: { importId?: number; q?: string }) =>
  queryOptions({
    queryKey: ['user-chunks', filters.importId ?? 'all', filters.q ?? ''],
    queryFn: () => listUserChunks({ data: filters }),
  })

export const chunkSourcesQuery = () =>
  queryOptions({
    queryKey: ['chunk-sources'],
    queryFn: () => listChunkSources(),
    staleTime: Infinity,
  })

export const videoQuery = (youtubeId: string) =>
  queryOptions({
    queryKey: ['video', youtubeId],
    queryFn: () => getVideo({ data: { youtubeId } }),
    staleTime: 60_000,
  })

export const settingsQuery = () =>
  queryOptions({
    queryKey: ['settings'],
    queryFn: () => getSettings(),
  })

export const statsQuery = () =>
  queryOptions({
    queryKey: ['stats'],
    queryFn: () => practiceStats(),
  })

export const coachSnapshotQuery = () =>
  queryOptions({
    queryKey: ['coach-snapshot'],
    queryFn: () => getCoachSnapshot(),
  })

export const mistakesQueryKey = ['mistakes'] as const
export const fetchMistakes = () => listMistakes()

export const dictationHistoryQuery = (segmentId: number) =>
  queryOptions({
    queryKey: ['dictation-history', segmentId],
    queryFn: () => dictationHistory({ data: { segmentId } }),
  })

export const pronunciationHistoryQuery = (segmentId: number) =>
  queryOptions({
    queryKey: ['pronunciation-history', segmentId],
    queryFn: () => pronunciationHistory({ data: { segmentId } }),
  })

export const catalogQuery = (
  source: CatalogSource,
  level: Level,
  page: number,
  q?: string,
) =>
  queryOptions({
    queryKey: ['catalog', source, level, page, q ?? ''],
    queryFn: () => listCatalog({ data: { source, level, page, q } }),
    staleTime: 60 * 60_000,
    // lật trang: giữ trang cũ trên màn hình tới khi trang mới về
    placeholderData: keepPreviousData,
  })

export const pronunciationEnginesQuery = () =>
  queryOptions({
    queryKey: ['pronunciation-engines'],
    queryFn: () => pronunciationEngines(),
  })

export const decksQuery = () =>
  queryOptions({
    queryKey: ['decks'],
    queryFn: () => listDecks(),
  })

export const cardsQuery = (deckId: number) =>
  queryOptions({
    queryKey: ['cards', deckId],
    queryFn: () => listCards({ data: { deckId } }),
  })

export const studyQueueQuery = (deckId?: number, book?: string) =>
  queryOptions({
    queryKey: ['study-queue', deckId ?? book ?? 'all'],
    queryFn: () => studyQueue({ data: { deckId, book } }),
    // hàng đợi chỉ lấy một lần mỗi phiên học, không tự refetch làm nhảy thẻ
    staleTime: Infinity,
    gcTime: 0,
  })

export const essentialBooksQuery = () =>
  queryOptions({
    queryKey: ['essential-books'],
    queryFn: () => listEssentialBooks(),
  })

export const essentialBookQuery = (slug: string) =>
  queryOptions({
    queryKey: ['essential-book', slug],
    queryFn: () => getEssentialBook({ data: { slug } }),
  })

export const grammarUnitsQuery = () =>
  queryOptions({
    queryKey: ['grammar-units'],
    queryFn: () => listGrammarUnits(),
  })

export const grammarUnitQuery = (unitId: string) =>
  queryOptions({
    queryKey: ['grammar-unit', unitId],
    queryFn: () => getGrammarUnit({ data: { unitId } }),
  })

export const videoVocabQuery = (youtubeId: string) =>
  queryOptions({
    queryKey: ['video-vocab', youtubeId],
    queryFn: () => videoVocab({ data: { youtubeId } }),
    staleTime: 60_000,
  })

/** cụm từ do AI chọn đã cache ở server (không tự gọi AI; bấm nút mới tìm) */
export const videoPhrasesQuery = (youtubeId: string) =>
  queryOptions({
    queryKey: ['video-phrases', youtubeId],
    queryFn: () => videoPhrases({ data: { youtubeId, generate: false } }),
    staleTime: Infinity,
    retry: false,
  })

/** nghĩa tiếng Việt ngắn cho các từ của video (từ điển đã cache hoặc Google Dịch cả lô) */
export const vocabMeaningsQuery = (youtubeId: string, words: string[]) =>
  queryOptions({
    queryKey: ['vocab-meanings', youtubeId, words.length],
    queryFn: () => vocabMeanings({ data: { words } }),
    enabled: words.length > 0,
    staleTime: Infinity,
    retry: false,
  })

/** trang Thống kê: chuỗi ngày, lịch hoạt động, xu hướng điểm */
export const activityStatsQuery = () =>
  queryOptions({
    queryKey: ['activity-stats'],
    queryFn: () => activityStats(),
  })

/** trang Thống kê: lượng token AI đã dùng */
export const aiUsageQuery = () =>
  queryOptions({
    queryKey: ['ai-usage'],
    queryFn: () => aiUsageStats(),
  })

export const conversationsQuery = () =>
  queryOptions({
    queryKey: ['conversations'],
    queryFn: () => listConversations(),
  })

export const conversationQuery = (id: number) =>
  queryOptions({
    queryKey: ['conversation', id],
    queryFn: () => getConversation({ data: { id } }),
  })

export const speakingAttemptsQuery = () =>
  queryOptions({
    queryKey: ['speaking-attempts'],
    queryFn: () => listSpeakingAttempts(),
  })

export const speakingAttemptQuery = (id: number) =>
  queryOptions({
    queryKey: ['speaking-attempt', id],
    queryFn: () => getSpeakingAttempt({ data: { id } }),
  })

export const speakingForecastQuery = () =>
  queryOptions({
    queryKey: ['speaking-forecast'],
    queryFn: () => getSpeakingForecast(),
    staleTime: 60 * 60 * 1000,
  })

export const reportedWritingQuery = () =>
  queryOptions({
    queryKey: ['reported-writing'],
    queryFn: () => getReportedWriting(),
    staleTime: 60 * 60 * 1000,
  })

export const writingAttemptsQuery = () =>
  queryOptions({
    queryKey: ['writing-attempts'],
    queryFn: () => listWritingAttempts(),
  })

export const writingAttemptQuery = (id: number) =>
  queryOptions({
    queryKey: ['writing-attempt', id],
    queryFn: () => getWritingAttempt({ data: { id } }),
  })

export const readingsQuery = () =>
  queryOptions({ queryKey: ['readings'], queryFn: () => listReadings() })

export const readingQuery = (id: number) =>
  queryOptions({
    queryKey: ['reading', id],
    queryFn: () => getReading({ data: { id } }),
  })

/** mục lục nguồn bài đọc: server cache 6 giờ */
export const readingLibraryQuery = (source: LibrarySource) =>
  queryOptions({
    queryKey: ['reading-library', source],
    queryFn: () => readingLibrary({ data: { source } }),
    staleTime: 10 * 60 * 1000,
  })

export const readingVocabQuery = (id: number) =>
  queryOptions({
    queryKey: ['reading-vocab', id],
    queryFn: () => readingVocab({ data: { id } }),
  })

/** cụm từ AI đã tìm trong bài đọc (chỉ đọc cache, không gọi AI) */
export const readingPhrasesQuery = (id: number) =>
  queryOptions({
    queryKey: ['reading-phrases', id],
    queryFn: () => readingPhrases({ data: { id, generate: false } }),
    staleTime: Infinity,
    retry: false,
  })

/** nghĩa ngắn cho danh sách từ của bài đọc */
export const readingMeaningsQuery = (id: number, words: string[]) =>
  queryOptions({
    queryKey: ['reading-meanings', id, words.length],
    queryFn: () => vocabMeanings({ data: { words } }),
    enabled: words.length > 0,
    staleTime: Infinity,
    retry: false,
  })

export const listeningsQuery = () =>
  queryOptions({ queryKey: ['listenings'], queryFn: () => listListenings() })

export const listeningQuery = (id: number) =>
  queryOptions({
    queryKey: ['listening', id],
    queryFn: () => getListening({ data: { id } }),
  })

export const listeningLibraryQuery = (source: ListeningSource) =>
  queryOptions({
    queryKey: ['listening-library', source],
    queryFn: () => listeningLibrary({ data: { source } }),
    staleTime: 10 * 60 * 1000,
  })

export const listeningVocabQuery = (id: number) =>
  queryOptions({
    queryKey: ['listening-vocab', id],
    queryFn: () => listeningVocab({ data: { id } }),
  })

export const listeningPhrasesQuery = (id: number) =>
  queryOptions({
    queryKey: ['listening-phrases', id],
    queryFn: () => listeningPhrases({ data: { id, generate: false } }),
    staleTime: Infinity,
    retry: false,
  })

export const listeningMeaningsQuery = (id: number, words: string[]) =>
  queryOptions({
    queryKey: ['listening-meanings', id, words.length],
    queryFn: () => vocabMeanings({ data: { words } }),
    enabled: words.length > 0,
    staleTime: Infinity,
    retry: false,
  })

export const reflexSessionsQuery = () =>
  queryOptions({
    queryKey: ['reflex-sessions'],
    queryFn: () => listReflexSessions(),
  })

export const reflexSessionQuery = (id: number) =>
  queryOptions({
    queryKey: ['reflex-session', id],
    queryFn: () => getReflexSession({ data: { id } }),
  })

/** chủ đề iTESLj: ít đổi nên giữ lâu */
export const reflexTopicsQuery = () =>
  queryOptions({
    queryKey: ['reflex-topics'],
    queryFn: () => listReflexTopics(),
    staleTime: 6 * 60 * 60 * 1000,
  })

export const roadmapsQuery = () =>
  queryOptions({
    queryKey: ['roadmaps'],
    queryFn: () => listRoadmaps(),
  })

export const roadmapQuery = (id: number) =>
  queryOptions({
    queryKey: ['roadmap', id],
    queryFn: () => getRoadmap({ data: { id } }),
  })

