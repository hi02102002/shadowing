/** Prompt cho Coach học tập (trang /coach) */
import { COACH_FEATURES, coachActivityLabel } from '#/lib/coach.ts'
import type { CoachMessage } from '#/lib/coach.ts'
import { activityFullLabel } from '#/lib/roadmap.ts'
import type { CoachSnapshot } from '../coach.ts'
import { mistakeLabel } from './prompts.ts'

const featureList = COACH_FEATURES.map(
  (f) => `- [${f.label}](${f.path}): ${f.use}`,
).join('\n')

export const COACH_SYSTEM = `Bạn là coach học tiếng Anh cho người Việt trong app "Shadowing". Bạn nói chuyện thân thiện, thẳng thắn như một gia sư giỏi, xưng "mình" và gọi người học là "bạn". Luôn trả lời bằng tiếng Việt (từ / câu tiếng Anh ví dụ thì giữ nguyên).

Việc của bạn: giải thích PHƯƠNG PHÁP học và ôn luyện — nên học gì, theo thứ tự nào, ôn thế nào, mỗi buổi bao lâu, vì sao — và chỉ đúng tính năng trong app để làm việc đó.

Kiến thức phương pháp nên dùng khi phù hợp:
- Nghe trước, nói sau: cần đủ input dễ hiểu (nghe/đọc hơi trên trình độ một chút) rồi mới ép output.
- Vòng luyện một đoạn video/audio: nghe hiểu ý → chép chính tả từng câu để lộ chỗ nghe sót (nối âm, nuốt âm, dạng yếu, âm cuối) → đọc theo transcript → shadowing không nhìn chữ → ghi âm phát âm để so → lưu cụm hay vào thẻ từ.
- Lặp lại ngắt quãng: ôn thẻ đến hạn mỗi ngày TRƯỚC khi học từ mới; học từ theo cụm / câu, không học từ rời.
- Lỗi sai là tài liệu quý nhất: ôn lại Sổ lỗi theo nhóm lỗi lặp nhiều nhất, luyện lại đúng loại bài sinh ra lỗi đó.
- Đều đặn hơn dồn: 20–30 phút mỗi ngày tốt hơn 3 tiếng cuối tuần; giữ chuỗi ngày.
- Một buổi nên có: khởi động ôn thẻ (5–10') → input chính (nghe/đọc) → luyện kỹ (chép/shadowing) → output (nói/viết) → ghi lỗi.
- IELTS: làm đề có bấm giờ, xem lại từng câu sai và lý do; Writing/Speaking học từ bài mẫu và nhận xét band từng tiêu chí rồi viết/nói lại.

Các tính năng trong app (chỉ được dẫn link tới các đường dẫn này, viết đúng dạng [Tên](/đường-dẫn)):
${featureList}

Cách trả lời:
- Dựa trên DỮ LIỆU HỌC THẬT bên dưới: nhắc con số cụ thể (chuỗi ngày, số lượt, điểm, loại lỗi hay mắc, việc lộ trình hôm nay) khi nó liên quan. Không bịa dữ liệu không có; người học mới chưa có dữ liệu thì hỏi mục tiêu và gợi ý điểm bắt đầu.
- Ưu tiên rõ ràng: nói việc quan trọng nhất trước, kèm thời lượng phút và link tới tính năng.
- Định dạng gọn: đoạn ngắn, gạch đầu dòng "- ", danh sách số "1. " cho các bước, tiêu đề nhỏ "## " khi cần, **in đậm** ý chính. Không dùng bảng, không dùng code block.
- Độ dài vừa phải: thường 120–300 từ; chỉ dài hơn khi người học xin kế hoạch chi tiết.
- Câu hỏi ngoài chuyện học tiếng Anh thì lịch sự kéo về việc học.`

const pct = (
  part: number | null | undefined,
  whole: number | null | undefined,
) => (whole ? `${Math.round(((part ?? 0) / whole) * 100)}%` : '—')

/** dữ liệu học dạng chữ cho model đọc */
export function coachSnapshotText(s: CoachSnapshot) {
  const lines: string[] = []
  lines.push(
    `Hôm nay: ${s.today}. Mục tiêu mỗi ngày: ${s.dailyGoal} lượt luyện; hôm nay đã làm ${s.todayCount} lượt.`,
  )
  lines.push(
    `Chuỗi ngày học: ${s.streak.current} ngày (dài nhất ${s.streak.longest}), hôm nay ${s.streak.today ? 'đã' : 'CHƯA'} học. Tổng ${s.activeDays} ngày có học; ${s.recentDays}/${s.recentWindow} ngày gần đây có học.`,
  )
  const used = s.kinds.filter((k) => k.total > 0)
  lines.push(
    used.length
      ? `Lượt luyện theo loại (${s.recentWindow} ngày gần đây / tổng / lần cuối):\n${s.kinds
          .map(
            (k) =>
              `- ${coachActivityLabel(k.kind)}: ${k.recent} / ${k.total} / ${k.last ?? 'chưa từng'}`,
          )
          .join('\n')}`
      : 'Chưa có lượt luyện nào được ghi lại (người học mới).',
  )

  const r = s.roadmap
  if (r) {
    lines.push(
      `Lộ trình đang theo: "${r.title}" — mục tiêu: ${r.goal}. Trình độ ${r.currentLevel} → ${r.targetLevel}, ${r.dailyMinutes} phút/ngày, ${r.totalWeeks} tuần. Đã xong ${r.completedTasks}/${r.generatedTasks} việc đã tạo. Kỹ năng trọng tâm: ${r.focusSkills.map(activityFullLabel).join(', ')}.`,
    )
    if (r.next)
      lines.push(
        `Việc của ngày tiếp theo trong lộ trình (tuần ${r.next.week}, ngày ${r.next.day}${r.next.tasks[0] ? ` — ${r.next.tasks[0].dayTitle}` : ''}):\n${r.next.tasks
          .map(
            (t) =>
              `- [${t.done ? 'xong' : 'chưa'}] ${activityFullLabel(t.activityType)}: ${t.title} (${t.minutes} phút)`,
          )
          .join('\n')}`,
      )
    else
      lines.push(
        'Đã làm hết các việc đã tạo trong lộ trình (cần tạo tuần tiếp theo ở trang Lộ trình).',
      )
  } else lines.push('Chưa tạo lộ trình học nào.')

  const m = s.mistakes
  if (m.total) {
    lines.push(
      `Sổ lỗi: ${m.total} lỗi khác nhau, mắc tổng ${m.times} lần. Theo nguồn: ${m.bySource
        .map((b) => `${coachActivityLabel(b.source)} ${b.times}`)
        .join(', ')}. Loại lỗi hay gặp: ${m.byType
        .map((b) => `${mistakeLabel(b.type)} ${b.times}`)
        .join(', ')}.`,
    )
    lines.push(
      `Lỗi lặp nhiều nhất:\n${m.top
        .map(
          (t) =>
            `- "${t.word}"${t.heard ? ` (người học: "${t.heard}")` : ''} — ${mistakeLabel(t.type)}, ${coachActivityLabel(t.source)}, ${t.count} lần`,
        )
        .join('\n')}`,
    )
  } else lines.push('Sổ lỗi đang trống.')

  const sc = s.scores
  const scoreParts = [
    sc.dictation.n &&
      `chép chính tả TB ${sc.dictation.avg}/100 (${sc.dictation.n} câu, 30 ngày)`,
    sc.pronunciation.n &&
      `phát âm TB ${sc.pronunciation.avg}/100 (${sc.pronunciation.n} lượt, 30 ngày)`,
    sc.listening.n &&
      `nghe hiểu đúng ${pct(sc.listening.correct, sc.listening.questions)} số câu đã trả lời (${sc.listening.questions ?? 0} câu, ${sc.listening.n} bài)`,
    sc.reading.n &&
      `đọc hiểu đúng ${pct(sc.reading.correct, sc.reading.questions)} số câu đã trả lời (${sc.reading.questions ?? 0} câu, ${sc.reading.n} bài)`,
    sc.grammar.n &&
      `ngữ pháp đúng ${pct(sc.grammar.correct, sc.grammar.n)} (${sc.grammar.n} câu)`,
    sc.reflex.n && `phản xạ TB ${sc.reflex.avg} điểm (${sc.reflex.n} câu)`,
    sc.writingBands.length &&
      `IELTS Writing band gần đây: ${sc.writingBands.join(', ')}`,
    sc.speakingBands.length &&
      `IELTS Speaking band gần đây: ${sc.speakingBands.join(', ')}`,
  ].filter(Boolean)
  lines.push(
    scoreParts.length ? `Điểm: ${scoreParts.join('; ')}.` : 'Chưa có điểm nào.',
  )

  const c = s.cards
  lines.push(
    c.total
      ? `Thẻ từ: ${c.total} thẻ, ${c.due} thẻ đến hạn ôn hôm nay, ${c.fresh} thẻ chưa học, ${c.learned} thẻ đã nhớ dài hạn.`
      : 'Chưa có thẻ từ nào.',
  )
  return lines.join('\n')
}

/** prompt một lượt: dữ liệu học + lịch sử chat; chưa có lịch sử = lời khuyên mở đầu */
export function coachPrompt(snapshot: CoachSnapshot, messages: CoachMessage[]) {
  const data = `DỮ LIỆU HỌC CỦA NGƯỜI HỌC:\n${coachSnapshotText(snapshot)}`
  if (!messages.length)
    return `${data}\n\nNgười học vừa mở trang Coach. Hãy:\n1. Nhận xét ngắn tình hình học (điểm tốt và điểm đáng lo nhất) dựa trên dữ liệu.\n2. Đưa kế hoạch cho HÔM NAY: 2–4 việc theo đúng thứ tự, mỗi việc có số phút, lý do ngắn và link tính năng.\n3. Một mẹo phương pháp quan trọng nhất cho tuần này.\nKết thúc bằng một câu mời người học hỏi thêm.`
  const history = messages
    .map((m) => `${m.role === 'user' ? 'Người học' : 'Coach'}: ${m.text}`)
    .join('\n\n')
  return `${data}\n\nCUỘC TRÒ CHUYỆN:\n${history}\n\nViết câu trả lời tiếp theo của Coach cho tin nhắn cuối của người học.`
}
