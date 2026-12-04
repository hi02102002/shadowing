import { AlertCircle, Clapperboard, Lightbulb, Loader2, Snail, Sparkles, Volume2 } from 'lucide-react'
import { useId } from 'react'
import { Link } from '@tanstack/react-router'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { useAccent, useAiAnalysis } from '#/hooks/use-app-settings'
import { splitDrill } from '#/lib/drill-phrases'
import { speak, speakLong } from '#/lib/speech'
import { cn } from '#/lib/utils'
import { mistakeLabel } from '#/server/ai/prompts'
import type { DictationAnalysis, PronunciationFeedback } from '#/server/ai/prompts'

type Mistake = DictationAnalysis['mistakes'][number]

interface Props {
  status: 'pending' | 'error' | 'success'
  error?: unknown
  summary?: string
  mistakes?: Mistake[]
  connectedSpeech?: DictationAnalysis['connectedSpeech']
  drills?: PronunciationFeedback['drills']
  /** câu gốc: có thì mỗi lỗi có nút nghe cả câu, vì nối âm chỉ xảy ra khi đọc liền trong câu */
  sentence?: string
  onRetry?: () => void
}

/** Khối phân tích AI dùng chung cho dictation và phát âm */
export function AiFeedback({ status, error, summary, mistakes, connectedSpeech, drills, sentence, onRetry }: Props) {
  if (status === 'pending') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        AI đang phân tích lỗi…
      </div>
    )
  }

  if (status === 'error') {
    const msg = error instanceof Error ? error.message : String(error)
    const needsConfig = /API key|Cài đặt|Base URL|401|403/i.test(msg)
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
        <div className="flex items-center gap-2 font-medium text-destructive">
          <AlertCircle className="size-4" />
          Không phân tích được bằng AI
        </div>
        <p className="text-muted-foreground">{msg}</p>
        <div className="flex gap-2">
          {onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry}>
              Thử lại
            </Button>
          )}
          {needsConfig && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/settings">Mở Cài đặt</Link>
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <header className="flex items-start gap-2">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-sm leading-relaxed">{summary}</p>
      </header>

      {!!mistakes?.length && (
        <ul className="flex flex-col gap-3">
          {mistakes.map((m, i) => (
            <li key={i} className="rounded-lg bg-muted/60 p-3">
              <div className="mb-1.5 flex flex-wrap items-baseline gap-2">
                <span className="font-semibold">{m.word}</span>
                <VideoLink phrase={m.word} />
                {m.ipa && <span className="ipa text-sm text-muted-foreground">{m.ipa}</span>}
                {m.heard && (
                  <span className="text-sm text-bad">
                    ← bạn: <span className="line-through">{m.heard}</span>
                  </span>
                )}
                <Badge variant="secondary" className="ml-auto">
                  {mistakeLabel(m.type)}
                </Badge>
              </div>
              <p className="text-sm leading-relaxed">{m.explanation}</p>
              {m.tip && (
                <p className="mt-1.5 flex gap-1.5 text-sm text-muted-foreground">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-miss" />
                  {m.tip}
                </p>
              )}
              {sentence && <SentencePlay sentence={sentence} className="mt-2" />}
            </li>
          ))}
        </ul>
      )}

      {!!connectedSpeech?.length && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Nối âm & nuốt âm trong câu
          </h4>
          <ul className="flex flex-col gap-1.5 text-sm">
            {connectedSpeech.map((c, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{c.phrase}</span>
                <span className="text-muted-foreground">→</span>
                <span className="ipa rounded bg-accent px-1.5 text-accent-foreground">{c.sounds_like}</span>
                <span className="text-muted-foreground">{c.note}</span>
                {sentence && <SentencePlay sentence={sentence} compact />}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!!drills?.length && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bài tập luyện lại</h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {drills.map((d, i) => (
              <li key={i} className="leading-relaxed">
                <DrillText text={d} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}

/** Bài tập luyện lại: cụm tiếng Anh trong nháy ('fresh fish') thành nút bấm nghe phát âm mẫu */
function DrillText({ text }: { text: string }) {
  const [accent] = useAccent()
  return splitDrill(text).map((p, i) =>
    p.speak ? (
      <span key={i} className="inline-flex items-baseline">
      <button
        type="button"
        onClick={() => speak(p.speak!, { accent })}
        title={`Nghe mẫu: ${p.speak}`}
        className="mx-0.5 inline-flex items-baseline gap-1 rounded bg-primary/10 px-1.5 font-medium text-primary hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Volume2 className="size-3.5 self-center" />
        {p.speak}
      </button>
      <VideoLink phrase={p.speak} />
      </span>
    ) : (
      <span key={i}>{p.text}</span>
    ),
  )
}

/**
 * Nghe cả câu gốc bằng giọng mẫu: /api/tts nhận chữ chứ không nhận IPA, đọc riêng cụm ('to a') thì máy đọc tách từ,
 * còn đọc liền cả câu thì giọng mẫu tự nối âm như người bản xứ.
 */
function SentencePlay({ sentence, compact, className }: { sentence: string; compact?: boolean; className?: string }) {
  const [accent] = useAccent()
  const btn =
    'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary'
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <button
        type="button"
        onClick={() => speakLong(sentence, { accent })}
        title={`Nghe cả câu: ${sentence}`}
        aria-label="Nghe cả câu với tốc độ thường"
        className={btn}
      >
        <Volume2 className="size-3.5" />
        {!compact && 'Nghe nối âm trong câu'}
      </button>
      <button
        type="button"
        onClick={() => speakLong(sentence, { accent, rate: 0.7 })}
        title={`Nghe chậm: ${sentence}`}
        aria-label="Nghe cả câu chậm lại"
        className={btn}
      >
        <Snail className="size-3.5" />
        {!compact && 'Chậm'}
      </button>
    </span>
  )
}

/** mở trang "Nghe từ trong video" để nghe người thật nói từ / cụm này */
function VideoLink({ phrase }: { phrase: string }) {
  return (
    <Link
      to="/pronounce"
      search={{ q: phrase }}
      title={`Nghe "${phrase}" trong video`}
      aria-label={`Nghe "${phrase}" trong video`}
      className="inline-flex self-center rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-primary"
    >
      <Clapperboard className="size-3.5" />
    </Link>
  )
}

/** Công tắc "AI tự phân tích lỗi" đặt ngay trong khung luyện tập, đồng bộ với Cài đặt */
export function AiAnalysisToggle({ className }: { className?: string }) {
  const [on, setOn] = useAiAnalysis()
  const id = useId()
  return (
    <div
      className={cn('flex items-center gap-2', className)}
      title="Tắt: chỉ gọi AI khi bạn bấm “Nhờ AI phân tích lỗi”"
    >
      <Switch id={id} checked={on} onCheckedChange={setOn} />
      <Label htmlFor={id} className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
        <Sparkles className="size-3.5" />
        AI tự phân tích
      </Label>
    </div>
  )
}
