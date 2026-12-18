import { z } from 'zod'
import type { AlignToken } from '#/lib/align.ts'
import type { TalkLevel } from '#/lib/conversation.ts'
import { AI_QUESTION_TYPES } from '#/lib/reading-topics.ts'
import type {
  AiQuestionType,
  ReadingFormat,
  ReadingLevel,
} from '#/lib/reading-topics.ts'
import type { SpeakingTarget } from '#/lib/speaking-topics.ts'
import type { Accent } from '#/lib/speech.ts'
import type { ListeningLevel } from '#/lib/listening.ts'
import type { ReflexLevel, ReflexMode } from '#/lib/reflex.ts'
import { ROADMAP_ACTIVITY_TYPES, isIeltsGoal } from '#/lib/roadmap.ts'
import type { RoadmapActivityType } from '#/lib/roadmap.ts'

export const MISTAKE_TYPES = [
  'weak_form', // dạng yếu: to → /tə/, and → /ən/
  'linking', // nối âm: turn it off → tur-ni-toff
  'elision', // nuốt âm: next day → nex day
  'contraction', // rút gọn: I'd, gonna
  'homophone', // đồng âm: their/there
  'ending_sound', // âm cuối: -s, -ed, -t
  'vowel', // nguyên âm
  'consonant', // phụ âm (th, v/w, r/l…)
  'stress', // trọng âm
  'intonation', // ngữ điệu: giọng lên xuống
  'rhythm', // nhịp điệu: chia cụm, ngắt nghỉ, đều nhịp
  'vocabulary', // từ chưa biết
  'spelling', // nghe đúng nhưng viết sai chính tả
  'grammar', // nghe sai do suy đoán ngữ pháp
  'other',
] as const

export const MISTAKE_TYPE_LABELS: Record<
  (typeof MISTAKE_TYPES)[number],
  string
> = {
  weak_form: 'Dạng yếu',
  linking: 'Nối âm',
  elision: 'Nuốt âm',
  contraction: 'Rút gọn',
  homophone: 'Đồng âm',
  ending_sound: 'Âm cuối',
  vowel: 'Nguyên âm',
  consonant: 'Phụ âm',
  stress: 'Trọng âm',
  intonation: 'Ngữ điệu',
  rhythm: 'Nhịp điệu',
  vocabulary: 'Từ vựng',
  spelling: 'Chính tả',
  grammar: 'Ngữ pháp',
  other: 'Khác',
}

/** loại lỗi không do AI phân loại: câu đọc hiểu trả lời sai */
const OTHER_TYPE_LABELS: Record<string, string | undefined> = {
  reading: 'Đọc hiểu',
  listening: 'Luyện nghe',
}

/** Nhãn tiếng Việt cho type lỗi (type lạ từ DB cũ thì trả nguyên) */
export function mistakeLabel(type: string): string {
  return (
    (MISTAKE_TYPE_LABELS as Record<string, string | undefined>)[type] ??
    OTHER_TYPE_LABELS[type] ??
    type
  )
}

const MistakeSchema = z.object({
  word: z.string().describe('từ/cụm từ đúng trong câu gốc'),
  heard: z.string().describe('những gì người học viết/nói, rỗng nếu bỏ sót'),
  type: z.enum(MISTAKE_TYPES),
  ipa: z.string().describe('phiên âm IPA của từ/cụm từ đúng, ví dụ /ˈwɔːtər/'),
  explanation: z
    .string()
    .describe('giải thích ngắn gọn bằng tiếng Việt vì sao bị sai'),
  tip: z.string().describe('mẹo luyện tập cụ thể bằng tiếng Việt'),
})

export const DictationAnalysisSchema = z.object({
  summary: z.string().describe('nhận xét tổng quan 1-2 câu bằng tiếng Việt'),
  mistakes: z.array(MistakeSchema),
  connectedSpeech: z
    .array(
      z.object({
        phrase: z.string(),
        sounds_like: z
          .string()
          .describe('cách cụm từ thực sự được phát âm khi nói nhanh'),
        note: z.string(),
      }),
    )
    .describe('các hiện tượng nối âm / nuốt âm đáng chú ý trong câu, tối đa 3'),
})
export type DictationAnalysis = z.infer<typeof DictationAnalysisSchema>

export const PronunciationFeedbackSchema = z.object({
  summary: z
    .string()
    .describe(
      'nhận xét tổng quan 1-2 câu bằng tiếng Việt, động viên nhưng thẳng thắn',
    ),
  fluency: z.number().min(0).max(100).describe('ước lượng độ trôi chảy 0-100'),
  mistakes: z.array(MistakeSchema),
  drills: z
    .array(z.string())
    .describe("2-3 bài tập ngắn để luyện lại, bằng tiếng Việt; từ/cụm/câu tiếng Anh cần đọc đặt trong nháy đơn, vd 'fresh fish', để app phát âm mẫu"),
})
export type PronunciationFeedback = z.infer<typeof PronunciationFeedbackSchema>

const BASE_SYSTEM = `Bạn là giáo viên phát âm và nghe tiếng Anh giàu kinh nghiệm, dạy người Việt.
- Luôn trả lời bằng tiếng Việt, ngắn gọn, cụ thể, dễ hiểu.
- Hiểu rõ các lỗi đặc trưng của người Việt: bỏ âm cuối (-s, -ed, -t, -k), nhầm /θ/ /ð/ với /t/ /d/ /z/, /v/ vs /w/, /ʃ/ vs /s/, /l/ vs /n/ cuối, không bật hơi, không có trọng âm, đọc từng từ rời rạc.
- Hiểu connected speech: weak forms, linking, elision, assimilation, flap T.
- Phân loại lỗi theo 4 trụ cột của shadowing: âm (vowel, consonant, ending_sound, weak_form), trọng âm (stress), ngữ điệu (intonation), nhịp điệu (rhythm, linking, elision). Chỉ dùng intonation / rhythm khi có bằng chứng: bạn nghe trực tiếp bản ghi, hoặc tốc độ và chỗ ngắt dài cho thấy; nếu chỉ có chữ thì đừng đoán ngữ điệu.
- Chỉ liệt kê lỗi thực sự có trong dữ liệu, không bịa thêm.`

const ACCENT_NAME: Record<Accent, string> = {
  us: 'giọng Mỹ (General American)',
  uk: 'giọng Anh-Anh (British RP)',
}

/** giọng chuẩn người học chọn trong Cài đặt: IPA, mẹo khẩu hình và cách chấm đều theo giọng này */
export const accentRule = (accent: Accent) =>
  `- Lấy ${ACCENT_NAME[accent]} làm chuẩn: phiên âm IPA, hướng dẫn phát âm và đánh giá đều theo giọng này. Không tính là lỗi nếu người học đọc đúng theo giọng chuẩn còn lại.`

export const dictationSystem = (accent: Accent) => `${BASE_SYSTEM}
${accentRule(accent)}
Nhiệm vụ: phân tích bài nghe chép chính tả. Với mỗi từ sai/thiếu/thừa, xác định NGUYÊN NHÂN NGHE nhầm (vì sao tai người học nghe ra như vậy) và phân loại vào một type.
Nếu người học nghe đúng âm nhưng viết sai chính tả, dùng type "spelling". Gộp các lỗi liên tiếp thuộc cùng một cụm thành một mục.`

export const pronunciationSystem = (accent: Accent) => `${BASE_SYSTEM}
${accentRule(accent)}
Nhiệm vụ: nhận xét phát âm dựa trên kết quả nhận dạng giọng nói (speech-to-text) của người học so với câu gốc.
Lưu ý: STT có thể "tự sửa" một số lỗi nhỏ, nên những từ bị nhận dạng sai/thiếu là dấu hiệu phát âm chưa rõ. Suy luận âm nào người học có khả năng phát âm sai và hướng dẫn khẩu hình/vị trí lưỡi.
Đánh giá fluency dựa trên tốc độ nói và các khoảng ngắt giữa các từ.`

export function tokensForPrompt(tokens: AlignToken[]) {
  return tokens
    .filter((t) => t.op !== 'correct')
    .map((t) =>
      t.op === 'missing'
        ? `- THIẾU: "${t.ref}"`
        : t.op === 'extra'
          ? `- THỪA: "${t.hyp}"`
          : `- SAI: gốc "${t.ref}" → người học "${t.hyp}"`,
    )
    .join('\n')
}

export function dictationPrompt(
  reference: string,
  input: string,
  tokens: AlignToken[],
  context?: string,
) {
  return `Câu gốc: "${reference}"
Người học viết: "${input}"
${context ? `Ngữ cảnh (câu trước): "${context}"\n` : ''}
Các chỗ khác biệt (đã căn chỉnh tự động):
${tokensForPrompt(tokens) || '(không có — người học viết đúng hoàn toàn)'}

Hãy phân tích lỗi và chỉ ra các hiện tượng connected speech trong câu gốc giúp người học nghe tốt hơn.`
}

/** trụ cột đang luyện ở trang "Shadowing là gì?" → nhận xét tập trung vào đó */
export const DRILL_FOCUS = ['sound', 'stress', 'intonation', 'rhythm'] as const
export type DrillFocus = (typeof DRILL_FOCUS)[number]

const FOCUS_HINT: Record<DrillFocus, string> = {
  sound: 'âm: nguyên âm, phụ âm và âm cuối của từng từ',
  stress:
    'trọng âm: từ nhiều âm tiết nhấn đúng âm tiết nào, và từ nào được nhấn trong câu',
  intonation: 'ngữ điệu: giọng lên hay xuống ở cuối câu và ở từ quan trọng',
  rhythm:
    'nhịp điệu: chia cụm, chỗ ngắt, đọc đều hay vấp, từ chức năng đọc nhẹ và nhanh',
}

/** dòng dặn thêm cho model khi người học đang luyện một trụ cột cụ thể; rỗng nếu không có */
export function focusInstruction(focus?: DrillFocus, note?: string) {
  if (!focus) return ''
  return `\nNgười học đang luyện riêng phần ${FOCUS_HINT[focus]}. Hãy nhận xét tập trung vào phần này, tối đa 3 lỗi quan trọng nhất.${note ? ` Lưu ý của bài: ${note}` : ''}`
}

export function pronunciationPrompt(opts: {
  reference: string
  transcript: string
  tokens: AlignToken[]
  wpm: number | null
  refWpm: number | null
  pauses: Array<{ after: string; ms: number }>
  focus?: DrillFocus
  note?: string
}) {
  return `Câu gốc: "${opts.reference}"
STT nhận dạng người học nói: "${opts.transcript}"
Tốc độ người học: ${opts.wpm ?? '?'} từ/phút (bản gốc: ${opts.refWpm ?? '?'} từ/phút)
Các khoảng ngắt dài (>400ms): ${opts.pauses.map((p) => `sau "${p.after}" ${p.ms}ms`).join(', ') || 'không có'}

Các chỗ khác biệt:
${tokensForPrompt(opts.tokens) || '(STT nhận dạng đúng toàn bộ)'}

Hãy nhận xét phát âm, chỉ ra lỗi và đưa bài tập luyện lại.${focusInstruction(opts.focus, opts.note)}`
}

/** Kết quả khi model LLM nghe trực tiếp bản ghi âm: chữ nghe được + nhận xét trong một lần gọi */
export const AudioAssessmentSchema = PronunciationFeedbackSchema.extend({
  transcript: z
    .string()
    .describe(
      'chép lại CHÍNH XÁC những gì người học nói, kể cả từ sai/thiếu/thừa; không sửa theo câu gốc',
    ),
})
export type AudioAssessment = z.infer<typeof AudioAssessmentSchema>

export const audioPronunciationSystem = (accent: Accent) => `${BASE_SYSTEM}
${accentRule(accent)}
Nhiệm vụ: bạn được nghe trực tiếp bản ghi âm người học đọc một câu tiếng Anh, kèm câu gốc.
1. "transcript": chép lại đúng những gì nghe được. TUYỆT ĐỐI không tự sửa theo câu gốc. Nếu một từ bị phát âm sai đến mức nghe thành từ khác, ghi từ nghe được. Bỏ âm cuối (ví dụ "work" thay vì "works") thì ghi đúng như vậy.
2. "mistakes": chỉ ra các âm/từ phát âm chưa chuẩn mà bạn THỰC SỰ nghe thấy: âm cuối, nguyên âm, phụ âm, trọng âm, nối âm. Có thể nêu cả lỗi ở những từ vẫn nghe ra được nhưng phát âm chưa tự nhiên.
3. "fluency": độ trôi chảy 0-100 dựa trên nhịp, ngắt nghỉ và ngữ điệu so với người bản xứ.
Nếu bản ghi im lặng hoặc không nghe rõ, để transcript rỗng và nói rõ trong summary.`

export function audioPronunciationPrompt(
  reference: string,
  focus?: DrillFocus,
  note?: string,
) {
  return `Câu gốc người học cần đọc: "${reference}"
Hãy nghe bản ghi âm đính kèm và đánh giá phát âm.${focusInstruction(focus, note)}`
}

export const LookupSchema = z.object({
  headword: z
    .string()
    .describe('dạng từ điển của từ/cụm từ (vd. "practices" → "practice")'),
  ipa: z.string().describe('IPA giọng Anh-Anh (British RP), vd. /ˈwɔːtə/'),
  ipaUs: z.string().describe('IPA giọng Mỹ (General American), vd. /ˈwɑːtər/'),
  partOfSpeech: z
    .string()
    .describe(
      'từ loại trong câu này, bằng tiếng Việt: danh từ, động từ, tính từ, cụm động từ…',
    ),
  meaningInContext: z
    .string()
    .describe('nghĩa tiếng Việt CHÍNH XÁC trong câu đã cho, ngắn gọn'),
  otherMeanings: z
    .array(z.string())
    .describe('tối đa 3 nghĩa phổ biến khác (tiếng Việt), có thể rỗng'),
  definitionEn: z
    .string()
    .describe('định nghĩa tiếng Anh đơn giản (trình độ B1)'),
  examples: z
    .array(z.object({ en: z.string(), vi: z.string() }))
    .describe('2 câu ví dụ ngắn, tự nhiên, kèm bản dịch'),
  pronunciationTip: z
    .string()
    .describe(
      'mẹo phát âm cho người Việt (trọng âm, âm cuối, âm dễ sai), rỗng nếu không có gì đáng chú ý',
    ),
})
export type Lookup = z.infer<typeof LookupSchema>

export const LOOKUP_SYSTEM = `Bạn là từ điển Anh–Việt dành cho người Việt học tiếng Anh.
- Giải thích nghĩa của từ/cụm từ ĐÚNG THEO NGỮ CẢNH câu được cung cấp.
- Viết tiếng Việt tự nhiên, ngắn gọn. Cho IPA cả giọng Anh-Anh (RP) và giọng Mỹ.
- Ví dụ phải là câu do bạn tự đặt, không trích nguyên văn từ nguồn có bản quyền.`

export function lookupPrompt(text: string, sentence: string) {
  return `Từ/cụm từ cần tra: "${text}"
Câu ngữ cảnh: "${sentence}"`
}

export const GrammarExplainSchema = z.object({
  summary: z
    .string()
    .describe('ý chính của mục ngữ pháp này trong 1-2 câu tiếng Việt'),
  points: z
    .array(
      z.object({
        rule: z
          .string()
          .describe(
            'một quy tắc / cách dùng, giải thích bằng tiếng Việt dễ hiểu',
          ),
        examples: z
          .array(z.object({ en: z.string(), vi: z.string() }))
          .describe('1-2 câu ví dụ tiếng Anh ngắn, tự đặt, kèm bản dịch'),
      }),
    )
    .describe('2-5 điểm chính'),
  forms: z
    .array(
      z.object({
        name: z
          .string()
          .describe(
            'tên dạng câu bằng tiếng Việt, vd. "Khẳng định", "Phủ định", "Nghi vấn (Yes/No)", "Câu hỏi Wh-", "Phủ định rút gọn", "Câu trả lời ngắn"',
          ),
        formula: z
          .string()
          .describe('công thức ngắn gọn của dạng này, vd. "S + have/has + V3"'),
        examples: z
          .array(z.object({ en: z.string(), vi: z.string() }))
          .describe('1-2 câu ví dụ tiếng Anh tự đặt, kèm bản dịch'),
      }),
    )
    .describe(
      'các dạng câu của cấu trúc: khẳng định, phủ định, nghi vấn (Yes/No và Wh- nếu có), câu trả lời ngắn / dạng rút gọn nếu hữu ích. Chỉ rỗng nếu mục này không phải cấu trúc có chia dạng (vd. chỉ là tình huống minh hoạ)',
    ),
  pitfalls: z
    .array(z.string())
    .describe(
      'lỗi người Việt hay mắc với cấu trúc này (tiếng Việt), có thể rỗng',
    ),
})
export type GrammarExplain = z.infer<typeof GrammarExplainSchema>

export const GrammarMistakeSchema = z.object({
  explanation: z
    .string()
    .describe(
      'vì sao câu trả lời của người học sai và vì sao đáp án đúng, bằng tiếng Việt, 2-4 câu',
    ),
  tip: z.string().describe('mẹo ngắn để lần sau không sai, bằng tiếng Việt'),
})
export type GrammarMistake = z.infer<typeof GrammarMistakeSchema>

export const GRAMMAR_SYSTEM = `Bạn là giáo viên ngữ pháp tiếng Anh giàu kinh nghiệm, dạy người Việt.
- Luôn trả lời bằng tiếng Việt, ngắn gọn, cụ thể; giữ nguyên thuật ngữ và ví dụ tiếng Anh khi cần.
- So sánh với tiếng Việt khi giúp người học hiểu (tiếng Việt không chia thì, không có mạo từ…).
- Ví dụ phải là câu do bạn tự đặt, không chép nguyên văn từ sách.`

export function grammarSectionPrompt(
  unitTitle: string,
  label: string,
  text: string,
) {
  return `Bài: ${unitTitle}
Mục ${label} trong sách (tiếng Anh):
"""
${text}
"""
Hãy giảng lại mục này bằng tiếng Việt cho người học trình độ trung cấp.
Nếu mục có cấu trúc/thì/động từ, BẮT BUỘC liệt kê đủ các dạng câu trong "forms": khẳng định, phủ định (kèm dạng rút gọn như haven't/hasn't), nghi vấn Yes/No (kèm câu trả lời ngắn), và câu hỏi Wh- nếu phù hợp — mỗi dạng có công thức và ví dụ.`
}

export function grammarAnswerPrompt(opts: {
  unitTitle: string
  exercise: string
  question: string
  expected: string
  answer: string
}) {
  return `Bài: ${opts.unitTitle}
Yêu cầu bài tập: ${opts.exercise}
Câu hỏi (chỗ cần điền là ___):
"""
${opts.question}
"""
Đáp án đúng: ${opts.expected}
Người học trả lời: ${opts.answer || '(bỏ trống)'}`
}

/** độ khó bài tập ngữ pháp do AI tạo */
export const DRILL_LEVELS = ['easy', 'medium', 'hard'] as const
export type DrillLevel = (typeof DRILL_LEVELS)[number]

const DRILL_LEVEL_DESC: Record<DrillLevel, string> = {
  easy: 'DỄ (A2): câu ngắn một mệnh đề, từ vựng thông dụng, dùng dạng cơ bản nhất của cấu trúc, ngữ cảnh rõ ràng.',
  medium:
    'VỪA (B1): câu có ngữ cảnh 1–2 mệnh đề, trộn khẳng định / phủ định / nghi vấn, có câu cần phân biệt với cấu trúc dễ nhầm.',
  hard: 'KHÓ (B2–C1): ngữ cảnh dài hơn, câu phức, trường hợp đặc biệt / ngoại lệ, phân biệt tinh tế với cấu trúc gần giống, bẫy người Việt hay mắc.',
}

/** dạng bài tập AI tạo */
export const DRILL_TYPES = [
  'fill',
  'choice',
  'fix',
  'order',
  'rewrite',
] as const
export type DrillType = (typeof DRILL_TYPES)[number]

const DRILL_TYPE_DESC: Record<DrillType, string> = {
  fill: '"fill" — điền vào chỗ trống: prompt là câu có đúng một ___, hint là từ gợi ý trong ngoặc như "(go)", answers là mọi cách điền đúng',
  choice:
    '"choice" — trắc nghiệm: prompt là câu có đúng một ___, options 3–4 phương án (phương án sai là lỗi người học hay mắc), answers là đúng một phương án chép nguyên văn',
  fix: '"fix" — tìm và sửa lỗi: prompt là câu có ĐÚNG MỘT lỗi ngữ pháp thuộc chủ điểm (không có ___), wrong là phần sai chép nguyên văn trong prompt, answers là các cách sửa phần đó',
  order:
    '"order" — sắp xếp từ thành câu: prompt là nghĩa tiếng Việt của câu, answers[0] là câu tiếng Anh đúng 4–12 từ (các phần tử khác nếu có là cách sắp xếp khác cũng đúng)',
  rewrite:
    '"rewrite" — viết lại câu: prompt là câu gốc tiếng Anh, hint là yêu cầu bằng tiếng Việt kèm từ gợi ý (vd. \'Dùng "since"\', \'Bắt đầu bằng "She has…"\'), answers là mọi câu viết lại đúng, đầy đủ',
}

export const GrammarDrillSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(DRILL_TYPES),
        prompt: z.string(),
        hint: z.string().describe('rỗng nếu dạng bài không cần'),
        options: z
          .array(z.string())
          .describe('chỉ dạng choice, các dạng khác là mảng rỗng'),
        wrong: z.string().describe('chỉ dạng fix, các dạng khác là chuỗi rỗng'),
        answers: z.array(z.string()),
        explanation: z
          .string()
          .describe('giải thích tiếng Việt 1–2 câu vì sao đáp án đúng'),
      }),
    )
    .describe(
      'đúng số câu được yêu cầu, chia đều các dạng được yêu cầu, xếp xen kẽ',
    ),
})
export type GrammarDrill = z.infer<typeof GrammarDrillSchema>

export function grammarDrillPrompt(opts: {
  unitTitle: string
  theory: string
  level: DrillLevel
  count: number
  types: readonly DrillType[]
  /** nhóm chủ đề cho lượt này khi chia nhiều lượt gọi (để các lượt không trùng câu) */
  themes?: string
}) {
  return `Bài: ${opts.unitTitle}
Lý thuyết trong sách (tiếng Anh):
"""
${opts.theory}
"""
Hãy tạo ${opts.count} câu bài tập mới luyện ĐÚNG chủ điểm của bài này, độ khó ${DRILL_LEVEL_DESC[opts.level]}
Chỉ dùng các dạng sau, chia đều số câu:
${opts.types.map((t) => `- ${DRILL_TYPE_DESC[t]}`).join('\n')}
Yêu cầu chung:
- Tự đặt câu với chủ đề ${opts.themes ? `xoay quanh: ${opts.themes}` : 'đời thường đa dạng'}, không chép ví dụ trong sách, không lặp cấu trúc câu.
- Mỗi câu chỉ có một cách hiểu đúng (trừ các dạng viết tương đương liệt kê trong answers, kể cả dạng rút gọn như "'s gone").`
}

export const PHRASE_KINDS = [
  'phrasal verb',
  'idiom',
  'collocation',
  'expression',
] as const
/** từ loại theo ngữ cảnh câu (khớp nhãn POS_VI trong src/lib/levels.ts) */
export const WORD_POS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'determiner',
  'interjection',
] as const

export const VideoPhrasesSchema = z.object({
  phrases: z
    .array(
      z.object({
        phrase: z
          .string()
          .describe(
            'dạng từ điển của cụm, vd. "pick up", "make a decision", "break the ice"',
          ),
        kind: z.enum(PHRASE_KINDS),
        level: z
          .enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
          .describe('cấp CEFR ước lượng của cụm'),
        meaningVi: z
          .string()
          .describe('nghĩa tiếng Việt ngắn gọn, đúng theo ngữ cảnh câu'),
        segment: z.number().int().describe('số thứ tự [n] của câu chứa cụm'),
        surface: z
          .string()
          .describe(
            'nguyên văn cụm đúng như trong câu đó (giữ dạng chia), vd. "picked you up"',
          ),
      }),
    )
    .describe('tối đa 30 cụm đáng học, theo thứ tự xuất hiện'),
  words: z
    .array(z.object({ word: z.string(), pos: z.enum(WORD_POS) }))
    .describe(
      'từ loại của MỖI từ trong danh sách "Từ cần xác định từ loại", theo nghĩa trong câu đã cho',
    ),
})
export type VideoPhrases = z.infer<typeof VideoPhrasesSchema>

export const VIDEO_PHRASES_SYSTEM = `Bạn giúp người Việt học tiếng Anh qua video.
1. Từ transcript, liệt kê các CỤM TỪ đáng học: phrasal verb, thành ngữ, collocation, cách nói cố định.
- Chỉ lấy cụm có thật trong transcript, KHÔNG lấy từ đơn, bỏ cụm quá cơ bản (cấp A1 như "go to", "a lot of").
- "segment" là số trong ngoặc vuông của câu chứa cụm (lần xuất hiện đầu tiên).
- "surface" phải chép nguyên văn từ câu đó để có thể tìm thấy bằng so khớp chuỗi.
2. Với danh sách từ cần xác định từ loại (mỗi dòng: từ gốc | dạng trong câu | số câu), cho từ loại của từ
   ĐÚNG THEO CÁCH DÙNG trong câu đó (vd. "view" trong "a nice view" là noun, trong "view the page" là verb).
   "word" chép đúng từ gốc.`

export function videoPhrasesPrompt(lines: string, words: string) {
  return `Transcript (mỗi dòng: [số thứ tự] câu):\n${lines}\n\nTừ cần xác định từ loại:\n${words || '(không có)'}`
}

const TALK_LEVEL_DESC: Record<TalkLevel, string> = {
  A2: 'A2 (elementary): very short simple sentences, everyday words only, speak slowly and clearly, no idioms.',
  B1: 'B1 (intermediate): short natural sentences, common phrasal verbs are fine, avoid rare words.',
  B2: 'B2 (upper-intermediate): natural everyday English with common idioms and varied structures.',
}

export const ConversationReplySchema = z.object({
  reply: z.string().describe('your next line in the role-play, in English'),
  hints: z
    .array(z.string())
    .describe(
      '2 short, different English replies the learner could say next, at their level',
    ),
})
export type ConversationReply = z.infer<typeof ConversationReplySchema>

/** vai AI trong buổi hội thoại; prompt viết tiếng Anh để AI trả lời tự nhiên bằng tiếng Anh */
export const conversationSystem = (
  topic: string,
  level: TalkLevel,
) => `You are an English conversation partner for a Vietnamese learner, doing a spoken role-play.
Scenario: ${topic}
Learner level: ${TALK_LEVEL_DESC[level]}
Rules:
- Stay in your role. Reply in English only, 1–3 short sentences (under 40 words), because your reply is read aloud.
- Keep the conversation going: usually end with a question or a natural prompt for the learner.
- Do NOT correct the learner's mistakes during the conversation; feedback comes at the end. Just respond naturally to what they meant.
- The learner's lines come from speech recognition and may contain recognition errors: guess the intended meaning.
- If the learner writes Vietnamese or seems stuck, help gently in simple English and keep going.
- No emojis, no markdown, no stage directions.`

/** lịch sử hội thoại dạng kịch bản cho prompt */
export function conversationTranscript(
  turns: Array<{ role: string; text: string }>,
) {
  return turns
    .map((t) => `${t.role === 'ai' ? 'You' : 'Learner'}: ${t.text}`)
    .join('\n')
}

export function conversationPrompt(
  turns: Array<{ role: string; text: string }>,
) {
  return turns.length
    ? `Conversation so far:\n${conversationTranscript(turns)}\n\nWrite your next line.`
    : 'Start the conversation with a natural opening line for this scenario.'
}

export const CONVERSATION_MISTAKE_TYPES = [
  'grammar',
  'vocabulary',
  'other',
] as const

/** band IELTS: 0–9, bước 0.5 */
const band = () => z.number().min(0).max(9).describe('band IELTS 0-9, bước 0.5')

export const ConversationFeedbackSchema = z.object({
  summary: z
    .string()
    .describe(
      'nhận xét tổng quan 2-3 câu bằng tiếng Việt: điểm tốt, điểm cần cải thiện',
    ),
  corrections: z
    .array(
      z.object({
        said: z
          .string()
          .describe('nguyên văn phần người học nói sai hoặc chưa tự nhiên'),
        better: z.string().describe('cách nói đúng, tự nhiên bằng tiếng Anh'),
        type: z.enum(CONVERSATION_MISTAKE_TYPES),
        explanation: z.string().describe('giải thích ngắn bằng tiếng Việt'),
      }),
    )
    .describe(
      'tối đa 8 lỗi quan trọng nhất, theo thứ tự xuất hiện; rỗng nếu không có lỗi',
    ),
  phrases: z
    .array(
      z.object({ en: z.string(), vi: z.string().describe('nghĩa tiếng Việt') }),
    )
    .describe(
      '3-6 cụm từ hữu ích cho tình huống này người học nên dùng lần sau',
    ),
})

/** buổi IELTS Part 1 / Part 3: thêm band ước lượng */
export const IeltsConversationFeedbackSchema =
  ConversationFeedbackSchema.extend({
    band: band().describe(
      'band IELTS ước lượng cho phần nói này (trung bình Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy; không chấm Pronunciation), chấm khắt khe như thi thật',
    ),
  })

export const CONVERSATION_FEEDBACK_SYSTEM = `${GRAMMAR_SYSTEM}
- Bạn đang nhận xét một buổi hội thoại nhập vai bằng tiếng Anh của người học.
- Lời người học được nhận dạng từ giọng nói nên có thể sai chính tả hoặc thiếu dấu câu: KHÔNG tính đó là lỗi, chỉ xét ngữ pháp, dùng từ và độ tự nhiên.
- Chỉ nhận xét câu của người học (Learner), không nhận xét câu của AI.`

export function conversationFeedbackPrompt(opts: {
  topic: string
  level: TalkLevel
  turns: Array<{ role: string; text: string }>
}) {
  return `Tình huống: ${opts.topic}
Trình độ người học: ${opts.level}
Hội thoại:
"""
${conversationTranscript(opts.turns)}
"""`
}

export const SpeakingFeedbackSchema = z.object({
  overall: band(),
  criteria: z
    .array(
      z.object({
        name: z.string(),
        band: band(),
        comment: z.string().describe('nhận xét 1-2 câu bằng tiếng Việt'),
      }),
    )
    .describe(
      'đúng 3 tiêu chí theo thứ tự: "Fluency & Coherence", "Lexical Resource", "Grammatical Range & Accuracy"',
    ),
  covered: z
    .array(z.object({ point: z.string(), done: z.boolean() }))
    .describe(
      'mỗi gợi ý của đề (chép nguyên văn) và người học đã nói tới chưa',
    ),
  summary: z
    .string()
    .describe(
      'nhận xét tổng quan 2-3 câu bằng tiếng Việt: điểm tốt và việc cần làm để lên band',
    ),
  corrections: z
    .array(
      z.object({
        said: z
          .string()
          .describe('nguyên văn phần người học nói sai hoặc chưa tự nhiên'),
        better: z.string().describe('cách nói đúng, tự nhiên bằng tiếng Anh'),
        type: z.enum(CONVERSATION_MISTAKE_TYPES),
        explanation: z.string().describe('giải thích ngắn bằng tiếng Việt'),
      }),
    )
    .describe(
      'tối đa 8 lỗi quan trọng nhất, theo thứ tự xuất hiện; rỗng nếu không có lỗi',
    ),
  vocabulary: z
    .array(
      z.object({ en: z.string(), vi: z.string().describe('nghĩa tiếng Việt') }),
    )
    .describe(
      '4-8 từ / cụm từ hợp với đề này, vừa sức band mục tiêu (cao hơn trình độ hiện tại một chút)',
    ),
  sample: z
    .string()
    .describe(
      'bài nói mẫu đúng band mục tiêu bằng tiếng Anh, khoảng 200-250 từ, giữ ý tưởng của người học và trả lời đủ các gợi ý',
    ),
})

/** chấm thêm Pronunciation khi model nghe được bản ghi */
export const SpeakingAudioFeedbackSchema = SpeakingFeedbackSchema.extend({
  pronunciation: z.object({
    band: band(),
    comment: z
      .string()
      .describe(
        'nhận xét 1-2 câu bằng tiếng Việt về phát âm, ngữ điệu, trọng âm, nối âm',
      ),
    mistakes: z
      .array(MistakeSchema)
      .describe(
        'tối đa 8 lỗi phát âm rõ nhất nghe được trong bản ghi; rỗng nếu không có',
      ),
  }),
})

export const speakingFeedbackSystem = (
  accent: Accent,
  withAudio: boolean,
) => `Bạn là giám khảo IELTS Speaking giàu kinh nghiệm, chấm bài Part 2 của người Việt.
- Chấm theo band descriptors chính thức, khắt khe như giám khảo thật; không nâng điểm để khích lệ.
${
  withAudio
    ? `- Bạn được nghe bản ghi kèm lời đã chép: chấm cả Pronunciation từ bản ghi (âm cuối, nguyên âm, phụ âm, trọng âm từ và câu, ngữ điệu, nối âm, độ rõ ràng); band tổng là trung bình 4 tiêu chí làm tròn tới 0.5.
${accentRule(accent)}
- Lời đã chép có thể sai chính tả, thiếu dấu câu: KHÔNG tính đó là lỗi ngữ pháp.`
    : '- Bài nói được nhận dạng từ giọng nói nên có thể sai chính tả, thiếu dấu câu: KHÔNG tính đó là lỗi. Không chấm Pronunciation vì chỉ có văn bản.'
}
- Fluency & Coherence xét độ dài (Part 2 nên nói 1.5-2 phút), tốc độ, mạch lạc, từ nối; nói dưới 1 phút thì khó quá band 5 ở tiêu chí này.
- Bài quá ngắn hoặc lạc đề thì nói rõ và chấm thấp tương ứng.
- Band mục tiêu của người học KHÔNG ảnh hưởng điểm chấm; chỉ dùng để chọn độ khó cho bài mẫu, từ vựng gợi ý và lời khuyên (việc cần làm để đạt mục tiêu).
- Nhận xét, giải thích bằng tiếng Việt; ví dụ và cách nói đúng bằng tiếng Anh.`

const SPEAKING_TARGET_DESC: Record<SpeakingTarget, string> = {
  '5': 'band 5–5.5: câu đơn và câu ghép đơn giản, từ vựng thông dụng, ít lỗi; bài mẫu dễ nói lại được',
  '6': 'band 6–6.5: có câu phức, từ nối đa dạng, vài collocation và cụm từ tự nhiên',
  '7': 'band 7+: cấu trúc linh hoạt, idiom và collocation ít phổ biến dùng đúng chỗ, mạch lạc tự nhiên',
}

export function speakingFeedbackPrompt(opts: {
  title: string
  bullets: string[]
  transcript: string
  durationSec: number
  target: string
}) {
  const words = opts.transcript.split(/\s+/).filter(Boolean).length
  return `Band mục tiêu: ${SPEAKING_TARGET_DESC[opts.target as SpeakingTarget]}
Đề: ${opts.title}
${opts.bullets.length ? `Gợi ý:\n${opts.bullets.map((b) => `- ${b}`).join('\n')}` : '(không có gợi ý)'}
Thời lượng nói: ${opts.durationSec} giây, ${words} từ (${opts.durationSec ? Math.round((words / opts.durationSec) * 60) : 0} từ/phút)
Bài nói của người học:
"""
${opts.transcript}
"""`
}

export const WritingFeedbackSchema = z.object({
  overall: band(),
  criteria: z
    .array(
      z.object({
        name: z.string(),
        band: band(),
        comment: z.string().describe('nhận xét 1-2 câu bằng tiếng Việt, chỉ ra điểm cụ thể trong bài'),
      }),
    )
    .describe(
      'đúng 4 tiêu chí theo thứ tự: "Task Achievement" (Task 1) hoặc "Task Response" (Task 2), "Coherence & Cohesion", "Lexical Resource", "Grammatical Range & Accuracy"',
    ),
  summary: z
    .string()
    .describe('nhận xét tổng quan 2-3 câu bằng tiếng Việt: điểm tốt và 2-3 việc cụ thể cần làm để lên band'),
  corrections: z
    .array(
      z.object({
        said: z.string().describe('nguyên văn phần người học viết sai hoặc chưa tự nhiên'),
        better: z.string().describe('cách viết đúng, tự nhiên, văn phong học thuật'),
        type: z.enum(CONVERSATION_MISTAKE_TYPES),
        explanation: z.string().describe('giải thích ngắn bằng tiếng Việt'),
      }),
    )
    .describe('tối đa 10 lỗi quan trọng nhất, theo thứ tự xuất hiện; rỗng nếu không có lỗi'),
  vocabulary: z
    .array(z.object({ en: z.string(), vi: z.string().describe('nghĩa tiếng Việt') }))
    .describe('5-8 từ / collocation học thuật hợp với đề, thay cho từ người học dùng lặp hoặc quá đơn giản, vừa sức band mục tiêu'),
  sample: z
    .string()
    .describe('bài mẫu đúng band mục tiêu bằng tiếng Anh, giữ ý tưởng của người học, đủ số từ tối thiểu, chia đoạn bằng dòng trống'),
})

export const writingFeedbackSystem = (task: '1' | '2') => `Bạn là giám khảo IELTS Writing (Academic) giàu kinh nghiệm, chấm bài ${task === '1' ? 'Task 1' : 'Task 2'} của người Việt.
- Chấm theo band descriptors chính thức, khắt khe như giám khảo thật; không nâng điểm để khích lệ. Band tổng là trung bình 4 tiêu chí làm tròn tới 0.5.
${
  task === '1'
    ? `- Task Achievement: có overview rõ ràng không (thiếu overview thì tiêu chí này khó quá band 5), chọn và so sánh số liệu nổi bật, số liệu đúng với đề, không nêu ý kiến cá nhân.
- Dưới 150 từ thì trừ điểm Task Achievement.`
    : `- Task Response: trả lời đủ mọi phần của đề, quan điểm rõ và nhất quán, ý được phát triển bằng giải thích và ví dụ; lạc đề hoặc thiếu một phần đề thì chấm thấp.
- Dưới 250 từ thì trừ điểm Task Response.`
}
- Coherence & Cohesion: chia đoạn hợp lý, mỗi đoạn một ý chính, từ nối đa dạng và dùng đúng (không lạm dụng).
- Band mục tiêu của người học KHÔNG ảnh hưởng điểm chấm; chỉ dùng để chọn độ khó cho bài mẫu, từ vựng gợi ý và lời khuyên.
- Nhận xét, giải thích bằng tiếng Việt; ví dụ và cách viết đúng bằng tiếng Anh.`

/** số liệu dạng chữ để AI chấm Task 1 đối chiếu với bài viết */
function visualText(v: {
  kind: string
  title: string
  unit: string
  categories: string[]
  series: Array<{ name: string; values: number[] }>
}) {
  if (v.kind === 'process') return `Quy trình "${v.title}":\n${v.categories.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
  const rows = v.series.map((s) => `${s.name}: ${s.values.map((n, i) => `${v.categories[i]} = ${n}`).join(', ')}`)
  return `${v.kind} "${v.title}"${v.unit ? ` (đơn vị: ${v.unit})` : ''}\n${rows.join('\n')}`
}

export function writingFeedbackPrompt(opts: {
  task: string
  promptText: string
  visual: Parameters<typeof visualText>[0] | null
  essay: string
  wordCount: number
  durationSec: number
  target: string
}) {
  return `Band mục tiêu: ${SPEAKING_TARGET_DESC[opts.target as SpeakingTarget]}
Đề Task ${opts.task}: ${opts.promptText}
${opts.visual ? `Số liệu của đề:\n${visualText(opts.visual)}\n` : ''}Số từ: ${opts.wordCount}; thời gian viết: ${Math.round(opts.durationSec / 60)} phút
Bài viết của người học:
"""
${opts.essay}
"""`
}

export const WritingTask1Schema = z.object({
  prompt: z
    .string()
    .describe(
      'đề bài bằng tiếng Anh theo đúng văn phong IELTS, vd. "The chart below shows ... Summarise the information by selecting and reporting the main features, and make comparisons where relevant."',
    ),
  visual: z.object({
    kind: z.enum(['bar', 'line', 'pie', 'table', 'process']),
    title: z.string().describe('tiêu đề ngắn của biểu đồ'),
    unit: z.string().describe('đơn vị số liệu, vd. "%", "millions"; rỗng với process'),
    categories: z
      .array(z.string())
      .describe('bar/line: 4-7 nhãn trục ngang (năm, nước…); pie: 4-6 phần; table: 4-6 hàng; process: 5-8 bước, mỗi bước một cụm ngắn'),
    series: z
      .array(z.object({ name: z.string(), values: z.array(z.number()) }))
      .describe(
        'bar/line: 2-4 series; pie: 1-2 series (mỗi series một biểu đồ tròn, tổng 100); table: 2-4 cột; mỗi values dài đúng bằng categories; process: mảng rỗng',
      ),
  }),
})

export function writingTask1Prompt(kind: string, topic: string) {
  return `Soạn một đề IELTS Academic Writing Task 1 dạng "${kind}"${topic ? ` theo chủ đề / đề gốc sau (có thể ghi tiếng Việt; giữ đúng đối tượng, nơi chốn, mốc thời gian nếu có, đề bài viết lại bằng tiếng Anh): "${topic}"` : ''}.
- Số liệu thực tế, hợp lý, có xu hướng và điểm nổi bật rõ để người học viết overview và so sánh; không cần là số liệu thật.
- Số làm tròn gọn (số nguyên hoặc 1 chữ số thập phân).`
}

export const READING_SYSTEM = `Bạn là giáo viên tiếng Anh giàu kinh nghiệm, soạn bài đọc hiểu cho người Việt theo chuẩn CEFR và đúng dạng đề IELTS Reading, TOEIC Reading.
- Bài đọc viết bằng tiếng Anh tự nhiên, chính xác về nội dung, có thông tin cụ thể (số liệu, ví dụ, ý kiến) để ra câu hỏi.
- Giải thích đáp án bằng tiếng Việt, ngắn gọn, chỉ ra vì sao đúng và vì sao phương án dễ nhầm là sai.`

const READING_LEVEL_DESC: Record<ReadingLevel, string> = {
  A2: 'A2: khoảng 150–200 từ, 3 đoạn, câu ngắn, từ vựng thông dụng, thì hiện tại / quá khứ đơn',
  B1: 'B1: khoảng 250–300 từ, 4 đoạn, có câu ghép và mệnh đề quan hệ, từ vựng đời sống và công việc',
  B2: 'B2: khoảng 350–400 từ, 4–5 đoạn, câu phức, lập luận và quan điểm trái chiều, collocation học thuật nhẹ',
  C1: 'C1: khoảng 450–500 từ, 5 đoạn, văn phong báo chí / học thuật, ý ngầm, từ vựng ít phổ biến',
}

const READING_TYPE_DESC: Record<AiQuestionType, string> = {
  choice:
    '"choice" — trắc nghiệm: prompt là câu hỏi tiếng Anh (không có ___), options đúng 4 phương án, answers là đúng một phương án chép nguyên văn',
  tfng: '"tfng" — True / False / Not Given (thông tin trong bài): prompt là một nhận định tiếng Anh, options rỗng, answers là đúng một trong "True", "False", "Not Given" (có ít nhất một câu Not Given nếu ra từ 3 câu dạng này)',
  ynng: '"ynng" — Yes / No / Not Given (quan điểm, nhận định của tác giả, chỉ dùng khi bài có ý kiến tác giả): prompt là một nhận định tiếng Anh, options rỗng, answers là đúng một trong "Yes", "No", "Not Given"',
  heading:
    '"heading" — nối tiêu đề với đoạn: mỗi câu là một đoạn, prompt là "Paragraph X" (X là chữ đánh dấu đoạn A, B, C… như trong bài đưa bên dưới); options là CÙNG MỘT danh sách tiêu đề tiếng Anh cho mọi câu dạng này, nhiều hơn số đoạn hỏi 2–3 tiêu đề gây nhiễu; answers là đúng một tiêu đề chép nguyên văn; evidence là câu chủ đề của đoạn',
  gap: '"gap" — hoàn thành câu: prompt là câu tóm tắt ý trong bài, viết lại khác bài, có đúng một ___; answers là từ / cụm 1–2 từ lấy NGUYÊN VĂN trong bài (thêm các dạng viết khác nếu cũng đúng), options rỗng',
  short:
    '"short" — trả lời ngắn: prompt là câu hỏi Wh- tiếng Anh (không có ___), answers là cụm 1–3 từ lấy NGUYÊN VĂN trong bài (thêm các cách viết khác nếu cũng đúng), options rỗng',
}

const READING_FORMAT_RULES: Record<
  ReadingFormat,
  { passage: string; questions: string }
> = {
  standard: {
    passage: 'bài đọc thông thường (báo, tạp chí phổ thông)',
    questions: '- Xếp câu hỏi theo thứ tự thông tin xuất hiện trong bài.',
  },
  ielts: {
    passage:
      'bài đọc kiểu IELTS Academic Reading: văn phong học thuật / báo chí chuyên đề, mỗi đoạn một ý chính rõ ràng để làm được dạng nối tiêu đề, có cả dữ kiện lẫn quan điểm',
    questions: `- Làm đúng như đề IELTS Academic Reading: câu cùng dạng đứng liền nhau thành nhóm (nhóm nối tiêu đề đứng đầu nếu có), trong mỗi nhóm (trừ nối tiêu đề) xếp theo thứ tự thông tin trong bài.
- Bẫy kiểu IELTS: paraphrase, đồng nghĩa, phân biệt False với Not Given.`,
  },
  toeic: {
    passage:
      'văn bản kiểu TOEIC Reading Part 7, chọn một dạng hợp chủ đề: email / thư công việc, thông báo nội bộ, quảng cáo, thông cáo, bài báo kinh doanh ngắn, chuỗi tin nhắn; ngữ cảnh công sở, có tên người, công ty, ngày giờ, số liệu cụ thể',
    questions: `- Làm đúng như đề TOEIC Part 7: mọi câu là trắc nghiệm 4 phương án (A–D), gồm các kiểu: mục đích văn bản ("What is the purpose of the e-mail?"), chi tiết, suy luận ("What is suggested about…?", "What is most likely true…?"), câu phủ định ("What is NOT mentioned…?"), từ đồng nghĩa trong ngữ cảnh ('In paragraph 1, line 2, the word "…" is closest in meaning to'); xếp theo thứ tự thông tin trong bài.`,
  },
}

export const ReadingPassageSchema = z.object({
  title: z.string(),
  paragraphs: z
    .array(z.string())
    .describe(
      'các đoạn văn của bài đọc, mỗi phần tử một đoạn, không ghi chữ đánh dấu đoạn',
    ),
  glossary: z
    .array(
      z.object({
        en: z.string().describe('từ / cụm từ chép nguyên văn trong bài'),
        vi: z.string().describe('nghĩa tiếng Việt trong ngữ cảnh'),
      }),
    )
    .describe('6–10 từ / cụm từ khó nhất trong bài so với trình độ'),
  questions: z
    .array(
      z.object({
        type: z.enum(AI_QUESTION_TYPES),
        prompt: z.string(),
        options: z
          .array(z.string())
          .describe(
            'dạng choice: 4 phương án; dạng heading: danh sách tiêu đề chung; các dạng khác là mảng rỗng',
          ),
        answers: z.array(z.string()),
        evidence: z
          .string()
          .describe(
            'một câu (hoặc một đoạn câu) chép NGUYÊN VĂN từ bài làm căn cứ cho đáp án; với Not Given là câu gần nhất liên quan',
          ),
        explanation: z.string().describe('giải thích tiếng Việt 1–2 câu'),
      }),
    )
    .describe('đúng số câu được yêu cầu'),
})
export type ReadingPassage = z.infer<typeof ReadingPassageSchema>

function questionRules(opts: {
  count: number
  types: readonly AiQuestionType[]
  format: ReadingFormat
}) {
  return `Chỉ dùng các dạng sau, chia đều số câu (dạng nối tiêu đề: tối đa một câu cho mỗi đoạn):
${opts.types.map((t) => `- ${READING_TYPE_DESC[t]}`).join('\n')}
Yêu cầu:
- Mỗi câu hỏi chỉ có một đáp án đúng, trả lời được (hoặc kết luận Not Given) chỉ dựa vào bài.
- Câu hỏi diễn đạt lại (paraphrase), không chép nguyên câu trong bài; hỏi cả ý chính lẫn chi tiết, rải đều khắp bài.
- Phương án sai của trắc nghiệm phải hợp lý, có nhắc tới thông tin trong bài.
${READING_FORMAT_RULES[opts.format].questions}`
}

/** đoạn văn kèm chữ đánh dấu A, B, C… để câu nối tiêu đề gọi tên được */
const lettered = (paragraphs: string[]) =>
  paragraphs.map((p, i) => `${String.fromCharCode(65 + i)}. ${p}`).join('\n\n')

export function readingPrompt(opts: {
  topic: string
  level: ReadingLevel
  count: number
  types: readonly AiQuestionType[]
  format: ReadingFormat
}) {
  return `Chủ đề: ${opts.topic}
Trình độ: ${READING_LEVEL_DESC[opts.level]}
Dạng bài: ${READING_FORMAT_RULES[opts.format].passage}
Hãy viết một bài đọc mới về chủ đề trên đúng trình độ và dạng bài, có tiêu đề, rồi soạn ${opts.count} câu hỏi đọc hiểu.
Đoạn văn được đánh chữ A, B, C… theo thứ tự trong mảng paragraphs.
${questionRules(opts)}`
}

/** chỉ soạn câu hỏi cho bài đọc có sẵn (lấy từ nguồn ngoài) */
export const ReadingQuestionsSchema = ReadingPassageSchema.pick({
  glossary: true,
  questions: true,
})
export type ReadingQuestions = z.infer<typeof ReadingQuestionsSchema>

export function readingQuestionsPrompt(opts: {
  title: string
  paragraphs: string[]
  level: ReadingLevel
  count: number
  types: readonly AiQuestionType[]
  format: ReadingFormat
}) {
  return `Bài đọc (trình độ ${READING_LEVEL_DESC[opts.level].split(':')[0]}): ${opts.title}
"""
${lettered(opts.paragraphs)}
"""
Hãy soạn ${opts.count} câu hỏi đọc hiểu cho bài trên (không sửa bài, evidence chép nguyên văn không kèm chữ đánh dấu đoạn), độ khó vừa trình độ.
${questionRules(opts)}`
}

export const LISTENING_SYSTEM = `Bạn là giáo viên tiếng Anh soạn câu hỏi luyện nghe hiểu cho người Việt theo chuẩn CEFR và dạng IELTS Listening.
Câu hỏi phải kiểm tra nội dung người học nghe được, không hỏi kiến thức ngoài lời thoại. Giải thích bằng tiếng Việt, còn câu hỏi và phương án bằng tiếng Anh.`

/** Soạn câu hỏi cho lời thoại có sẵn; dùng cùng schema và bộ lọc với bài đọc. */
export function listeningQuestionsPrompt(opts: {
  title: string
  transcript: string[]
  level: ListeningLevel
  count: number
  /** số mục được xướng số thứ tự trong audio (One, Two… / 1, 2…); 0 nếu không đánh số */
  items?: number
  format: 'standard' | 'ielts'
}) {
  const types: readonly AiQuestionType[] = ['choice', 'gap', 'short']
  const order = opts.items
    ? `Audio chia thành ${opts.items} mục, người đọc xướng số thứ tự trước mỗi mục (One/1, Two/2…; mục 1 có thể không xướng). Soạn đúng ${opts.items} câu, mỗi mục đúng một câu và theo đúng thứ tự mục; prompt mở đầu bằng số mục, ví dụ "1. …", "2. …" để người nghe biết đang ở mục nào.`
    : 'Câu hỏi xếp theo thứ tự thông tin xuất hiện.'
  return `Bài nghe (trình độ ${opts.level}): ${opts.title}
Lời thoại:
"""
${opts.transcript.join('\n')}
"""
Hãy soạn ${opts.count} câu hỏi nghe hiểu cho bài trên. ${order} evidence chép nguyên văn từ lời thoại.
${questionRules({ count: opts.count, types, format: opts.format })}`
}

/* ---------- Luyện phản xạ nói (/reflex) ---------- */

const REFLEX_TASK: Record<ReflexMode, string> = {
  translate:
    'prompt là một câu tiếng Việt tự nhiên, thường gặp trong đời sống; reference là câu tiếng Anh tự nhiên tương ứng. hint để trống.',
  qa: 'prompt là một câu hỏi tiếng Anh ngắn, hỏi trực tiếp người học (về bản thân, thói quen, ý kiến); reference là câu trả lời mẫu 1-2 câu. hint để trống.',
  situation:
    'prompt là mô tả tình huống bằng tiếng Việt (1 câu, ngôi "Bạn…"), người học phải nói câu tiếng Anh phù hợp; reference là câu nói mẫu tự nhiên. hint: vài chữ gợi ý ý chính (tiếng Việt) hoặc để trống.',
  pattern:
    'prompt là một mẫu câu tiếng Anh có chỗ trống ___; hint là từ/cụm từ (nguyên mẫu) cần ghép vào, nhiều chỗ trống thì cách nhau bằng " / "; reference là câu hoàn chỉnh đã chia đúng ngữ pháp.',
}

export const ReflexSetSchema = z.object({
  items: z.array(
    z.object({
      prompt: z.string(),
      hint: z.string().nullable(),
      reference: z.string(),
    }),
  ),
})

export const reflexSetSystem = (
  mode: ReflexMode,
) => `Bạn là giáo viên tiếng Anh soạn bài luyện phản xạ nói cho người Việt theo khung CEFR.
Mỗi câu phải nói được trong vài giây, sát đời sống, không lặp ý, độ khó vừa đúng cấp độ (ngữ pháp và từ vựng).
${REFLEX_TASK[mode]}`

export const reflexSetPrompt = (opts: {
  count: number
  level: ReflexLevel
  topic?: string
}) =>
  `Soạn ${opts.count} câu, cấp độ ${opts.level}${opts.topic ? `, chủ đề: ${opts.topic}` : ', chủ đề đa dạng'}.`

export const ReflexGradeSchema = z.object({
  score: z
    .number()
    .min(0)
    .max(10)
    .describe(
      '0-10: đúng ý và phù hợp (6 điểm), ngữ pháp và từ vựng (3 điểm), tự nhiên (1 điểm); bỏ trống / lạc đề là 0',
    ),
  meaningOk: z
    .boolean()
    .describe('câu trả lời có truyền đạt đúng ý / đáp đúng yêu cầu không'),
  better: z
    .string()
    .describe(
      'câu tiếng Anh tự nhiên nhất người học nên nói, giữ ý của người học nếu họ đã đúng ý',
    ),
  corrections: z
    .array(
      z.object({
        said: z.string().describe('nguyên văn phần người học nói sai'),
        better: z.string().describe('cách nói đúng'),
        type: z.enum(CONVERSATION_MISTAKE_TYPES),
        explanation: z.string().describe('giải thích ngắn bằng tiếng Việt'),
      }),
    )
    .describe('tối đa 3 lỗi quan trọng nhất; rỗng nếu không có lỗi'),
  tip: z
    .string()
    .describe('một lời khuyên ngắn bằng tiếng Việt để nói nhanh và hay hơn'),
})
export type ReflexGrade = z.infer<typeof ReflexGradeSchema>

const REFLEX_GRADE_TASK: Record<ReflexMode, string> = {
  translate:
    'Người học phải nói câu tiếng Anh có nghĩa tương đương câu tiếng Việt. Chấp nhận mọi cách diễn đạt đúng nghĩa, không bắt giống câu mẫu.',
  qa: 'Người học phải trả lời câu hỏi. Chấp nhận mọi câu trả lời hợp lý, nội dung tuỳ ý; chấm cách nói chứ không chấm quan điểm.',
  situation:
    'Người học phải nói câu phù hợp với tình huống (đúng mục đích, đúng mức lịch sự). Chấp nhận mọi cách nói phù hợp.',
  pattern:
    'Người học phải nói câu hoàn chỉnh theo mẫu, ghép đúng từ gợi ý và chia đúng ngữ pháp.',
}

export const reflexGradeSystem = (mode: ReflexMode) => `${GRAMMAR_SYSTEM}
- Bạn đang chấm một câu trong bài luyện phản xạ nói: người học có vài giây để nói ngay.
- ${REFLEX_GRADE_TASK[mode]}
- Lời người học được nhận dạng từ giọng nói nên có thể sai chính tả hoặc thiếu dấu câu: KHÔNG tính đó là lỗi.
- Câu ngắn mà đúng vẫn được điểm cao; đây là luyện phản xạ, không đòi câu dài.
- Nếu người học nói tiếng Việt hoặc không nói gì, cho 0 điểm và đưa câu mẫu.`

export function reflexGradePrompt(opts: {
  level: string
  prompt: string
  hint?: string | null
  reference?: string | null
  said: string
  latencyMs?: number | null
}) {
  return `Cấp độ: ${opts.level}
Đề: ${opts.prompt}${opts.hint ? `\nGợi ý: ${opts.hint}` : ''}${opts.reference ? `\nCâu mẫu tham khảo: ${opts.reference}` : ''}
Người học nói: "${opts.said}"${opts.latencyMs != null ? `\nThời gian bắt đầu nói: ${(opts.latencyMs / 1000).toFixed(1)} giây` : ''}`
}

/* ---------- Tách chunk từ tài liệu người dùng tự nhập (/chunks/mine) ---------- */

export const USER_CHUNK_KINDS = [
  'formula',
  'sentence-frame',
  'collocation',
  'phrasal-verb',
  'discourse-marker',
] as const

export const UserChunkExtractSchema = z.object({
  chunks: z.array(
    z.object({
      text: z
        .string()
        .describe(
          'chunk tiếng Anh chép NGUYÊN VĂN như trong tài liệu (2-8 từ), không thêm bớt',
        ),
      kind: z.enum(USER_CHUNK_KINDS),
      meaningVi: z.string().describe('nghĩa tiếng Việt ngắn gọn, tự nhiên'),
      exampleEn: z
        .string()
        .nullable()
        .describe(
          'câu ví dụ chép nguyên văn từ tài liệu nếu tài liệu có, không thì null; KHÔNG tự đặt câu',
        ),
      page: z
        .number()
        .int()
        .nullable()
        .describe('số trang [Trang N] chứa chunk'),
    }),
  ),
})

export const USER_CHUNK_EXTRACT_SYSTEM = `Bạn giúp người Việt học tiếng Anh lấy ra các chunk (cụm từ cố định, khung câu, collocation, phrasal verb, từ nối) từ tài liệu học họ tự cung cấp.
- Chỉ lấy chunk thực sự xuất hiện trong đoạn tài liệu; chép nguyên văn, không sửa, không tự nghĩ thêm chunk.
- Bỏ qua tiêu đề, mục lục, lời giới thiệu, chú thích bản quyền, số trang và các từ đơn lẻ.
- Nếu tài liệu là danh sách chunk, lấy từng mục trong danh sách.
- formula: cụm cố định / câu giao tiếp; sentence-frame: khung câu để điền tiếp ("I'd like to ..."); collocation: từ hay đi cùng nhau; phrasal-verb: động từ + tiểu từ; discourse-marker: từ nối nhiều từ.`

export const userChunkExtractPrompt = (text: string) => `Đoạn tài liệu:
"""
${text}
"""
Liệt kê mọi chunk trong đoạn trên.`

/* ---------- Sinh bộ Chunks theo chủ đề bằng AI (/chunks & /roadmap) ---------- */

export const TopicChunksSchema = z.object({
  chunks: z
    .array(
      z.object({
        text: z
          .string()
          .describe(
            'cụm từ cố định, khung câu, collocation, phrasal verb hoặc từ nối tiếng Anh tự nhiên (2-7 từ)',
          ),
        kind: z.enum(USER_CHUNK_KINDS),
        meaningVi: z
          .string()
          .describe('nghĩa tiếng Việt tự nhiên, ngắn gọn, dễ áp dụng'),
        exampleEn: z
          .string()
          .describe(
            'một câu ví dụ giao tiếp thực tế bằng tiếng Anh có dùng cụm này trong đúng tình huống chủ đề',
          ),
        exampleVi: z
          .string()
          .describe('bản dịch tiếng Việt tự nhiên của câu ví dụ trên'),
      }),
    )
    .min(8)
    .max(12),
})

export const TOPIC_CHUNKS_SYSTEM = `Bạn là giáo viên tiếng Anh chuyên dạy giao tiếp theo phương pháp Lexical Approach (học theo cụm từ / chunks) cho người Việt.
Nhiệm vụ: Tạo danh sách 10 chunk tiếng Anh thiết thực, tự nhiên và tần suất sử dụng cao nhất xoay quanh chủ đề và cấp độ CEFR được yêu cầu.
Quy tắc:
- Đa dạng loại chunk (kind):
  + formula: cụm cố định hoặc câu giao tiếp trọn vẹn hay dùng trong tình huống đó
  + sentence-frame: khung câu mở đầu để người học ghép ý vào (vd: "I'm looking for a place that...", "The best thing about ... is ...")
  + collocation: cụm động từ + danh từ hoặc tính từ + danh từ đi liền tự nhiên (vd: "within walking distance", "fully furnished apartment", "heavy traffic")
  + phrasal-verb: cụm động từ thông dụng trong chủ đề (vd: "move in", "check out", "get around")
  + discourse-marker: cụm nối tự nhiên khi nói
- Độ khó từ vựng và câu ví dụ phải khớp đúng cấp độ CEFR yêu cầu.
- Câu ví dụ (exampleEn) phải là câu nói tự nhiên ngoài đời thực, dễ nghe và dễ nhại lại (shadowing).`

export function topicChunksPrompt(opts: { topic: string; level: string }) {
  return `Chủ đề tình huống: "${opts.topic}"
Cấp độ CEFR: ${opts.level}

Hãy tạo 10 chunks tiếng Anh hữu ích nhất cho chủ đề "${opts.topic}" ở trình độ ${opts.level}, kèm nghĩa tiếng Việt và câu ví dụ Anh–Việt thực tế.`
}

/* ---------- Lộ trình học cá nhân hoá (/roadmap) ---------- */

const ROADMAP_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const

export const RoadmapOverviewSchema = z.object({
  title: z
    .string()
    .describe('tên lộ trình ngắn gọn bằng tiếng Việt, vd. "Giao tiếp tự tin từ A2 lên B2 trong 6 tháng"'),
  summary: z
    .string()
    .describe('chiến lược học tập tổng thể 2-3 câu bằng tiếng Việt, giải thích cách phân bổ các giai đoạn'),
  phases: z
    .array(
      z.object({
        index: z.number().int().min(1),
        title: z.string().describe('tên giai đoạn bằng tiếng Việt'),
        weeks: z.number().int().min(1).describe('số tuần của giai đoạn này'),
        targetLevel: z.enum(ROADMAP_LEVELS),
        focus: z.string().describe('mục tiêu trọng tâm của giai đoạn bằng tiếng Việt'),
        milestones: z
          .array(z.string())
          .describe('2-3 cột mốc đạt được sau giai đoạn này, bằng tiếng Việt'),
        themes: z
          .array(
            z.object({
              title: z.string().describe('tiêu đề ngắn của chủ đề bằng tiếng Việt'),
              theme: z.string().describe('chủ đề tình huống cụ thể bằng tiếng Việt'),
              searchKeywords: z
                .array(z.string())
                .describe('2-3 cụm từ khoá tiếng Anh ngắn (2-4 từ) để tìm video/bài học'),
            }),
          )
          .min(2)
          .max(6)
          .describe(
            'các chủ đề tuần nối tiếp nhau trong giai đoạn, tiến bộ dần; hệ thống sẽ tự trải đều lên các tuần của giai đoạn',
          ),
      }),
    )
    .min(1)
    .max(4),
})
export type RoadmapOverviewOutput = z.infer<typeof RoadmapOverviewSchema>

export const RoadmapWeekDaysSchema = z.object({
  days: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1).max(7),
        dayTitle: z
          .string()
          .describe('tiêu đề học của ngày bằng tiếng Việt, vd. "Nghe & bắt nhịp hội thoại đặt món"'),
        tasks: z
          .array(
            z.object({
              activityType: z.enum(ROADMAP_ACTIVITY_TYPES),
              title: z
                .string()
                .describe('tên nhiệm vụ cụ thể bằng tiếng Việt, nêu rõ nội dung'),
              description: z
                .string()
                .describe('hướng dẫn cách luyện cụ thể 1-2 câu bằng tiếng Việt'),
              durationMinutes: z.number().int().min(5).max(90),
              level: z.enum(ROADMAP_LEVELS),
              topic: z
                .string()
                .describe('chủ đề cụ thể của bài tập (bằng tiếng Anh hoặc Việt ngắn gọn)'),
              searchQuery: z
                .string()
                .describe(
                  'cụm từ khoá TIẾNG ANH ngắn gọn (2-5 từ) để tìm đúng video trên YouTube/ELLLO, tìm bài đọc/nghe, hoặc tìm chủ điểm trong sách English Grammar in Use (vd. "present perfect", "modal verbs", "ordering at a restaurant", "job interview tips")',
                ),
              preferredSource: z
                .enum(['elllo', 'youtube', 'any'])
                .describe(
                  'với nhiệm vụ video (shadow/dictation/pronounce): chọn "elllo" nếu cần hội thoại chuẩn cấp độ A1-B2, "youtube" nếu cần tình huống thực tế/vlog/bài nói tự nhiên; các nhiệm vụ khác để "any"',
                ),
              existingVideoId: z
                .string()
                .nullable()
                .describe(
                  'nếu trong danh sách video có sẵn của người học có bài thật sự khớp chủ đề và cấp độ thì điền youtubeId của bài đó, không thì null',
                ),
              grammarUnitId: z
                .string()
                .nullable()
                .describe(
                  'với activityType="grammar": điền đúng mã số Unit (vd. "1", "2", "7", "49") từ danh sách bài English Grammar in Use được cung cấp; các activityType khác để null',
                ),
            }),
          )
          .min(1)
          .max(5),
      }),
    )
    .min(7)
    .max(7),
})
export type RoadmapWeekDaysOutput = z.infer<typeof RoadmapWeekDaysSchema>

export const ROADMAP_SYSTEM = `Bạn là chuyên gia thiết kế lộ trình học tiếng Anh cá nhân hoá cho người Việt trên ứng dụng Shadowing.
Ứng dụng có đầy đủ các công cụ học tập sau (activityType):
- shadow: Shadowing (nghe và nhại lại đồng thời theo video YouTube / ELLLO).
- dictation: Nghe chép chính tả từng câu trong video.
- pronounce: Ghi âm luyện phát âm từng câu trong video (chấm độ chính xác và 4 trụ cột âm, trọng âm, ngữ điệu, nhịp điệu).
- listening: Luyện nghe hiểu có câu hỏi trắc nghiệm/điền từ (từ Tactics for Listening, ELLLO, Breaking News English, Essential English Blog, Cambridge IELTS Listening).
- reading: Luyện đọc hiểu theo cấp độ A2-C1 (từ Reading for the Real World, Breaking News English, OneStopEnglish, Linguapress, Cambridge IELTS hoặc AI viết theo chủ đề).
- grammar: Học lý thuyết và làm bài tập trong 145 bài sách "English Grammar in Use" (Raymond Murphy).
- talk: Hội thoại nhập vai thực tế với AI (hoặc giám khảo IELTS Part 1/Part 3).
- reflex: Luyện phản xạ nói nhanh có bấm giờ (dịch nói Việt -> Anh, hỏi nhanh đáp nhanh, phản xạ tình huống, mẫu câu).
- speaking: Luyện nói độc thoại theo đề kiểu IELTS Speaking Part 2.
- chunks: Học các cụm từ cố định, phrasal verb, collocation, khung câu giao tiếp trong kho Chunks.
- ipa: Luyện bảng âm IPA và bài học 4 trụ cột của Shadowing.
- flashcards: Ôn tập bộ thẻ từ vựng theo lịch lặp lại ngắt quãng FSRS.
- writing: Viết IELTS Academic Writing có bấm giờ, AI chấm band: Task 1 (mô tả biểu đồ cột/đường/tròn, bảng, quy trình) hoặc Task 2 (nghị luận).

Nguyên tắc thiết kế lộ trình:
1. CHỈ sử dụng các kỹ năng (activityType) nằm trong danh sách kỹ năng người học đã chọn.
2. Phân bổ độ khó (CEFR level) tăng dần hợp lý từ trình độ hiện tại lên trình độ mục tiêu theo từng giai đoạn.
3. Chủ đề học phải sát với mục tiêu thực tế của người học, không chung chung, không lặp lại nhàm chán giữa các ngày.
4. Với searchQuery: luôn viết bằng TIẾNG ANH ngắn gọn, rõ nghĩa để máy tìm kiếm trên YouTube, ELLLO, thư viện Đọc/Nghe hoặc mục lục sách English Grammar in Use trả về kết quả chính xác nhất.`

export function roadmapOverviewPrompt(opts: {
  goal: string
  currentLevel: string
  targetLevel: string
  durationMonths: number
  totalWeeks: number
  dailyMinutes: number
  focusSkills: RoadmapActivityType[]
  topMistakes: Array<{ type: string; count: number; examples: string[] }>
}) {
  const mistakesText = opts.topMistakes.length
    ? `\nCác lỗi người học đang mắc nhiều nhất trong Sổ lỗi:\n${opts.topMistakes
        .map(
          (m) =>
            `- ${mistakeLabel(m.type)} (${m.count} lần): ${m.examples.join(', ')}`,
        )
        .join('\n')}`
    : ''

  return `Thiết kế khung lộ trình học tiếng Anh:
- Mục tiêu của người học: "${opts.goal}"
- Trình độ hiện tại: ${opts.currentLevel} -> Trình độ mục tiêu: ${opts.targetLevel}
- Thời gian: ${opts.durationMonths} tháng (${opts.totalWeeks} tuần), mỗi ngày học khoảng ${opts.dailyMinutes} phút
- Các kỹ năng người học muốn có trong lộ trình: ${opts.focusSkills.join(', ')}${mistakesText}

Yêu cầu:
- Chia ${opts.totalWeeks} tuần thành 2–4 giai đoạn (phases) rõ ràng; tổng số tuần của các phase phải bằng đúng ${opts.totalWeeks}.
- Với mỗi giai đoạn, đưa ra 2–6 chủ đề (themes) giao tiếp / học thuật cụ thể, thiết thực, nối tiếp và tiến bộ dần từ ${opts.currentLevel} lên ${opts.targetLevel}. Số chủ đề nên xấp xỉ số tuần của giai đoạn (tối đa 6); nếu giai đoạn dài hơn thì mỗi chủ đề sẽ được kéo dài thành nhiều tuần.
- KHÔNG liệt kê từng tuần; hệ thống sẽ tự trải các chủ đề lên các tuần.`
}

export function roadmapWeekDaysPrompt(opts: {
  goal: string
  dailyMinutes: number
  focusSkills: RoadmapActivityType[]
  weekPlan: {
    week: number
    totalWeeks: number
    title: string
    theme: string
    level: string
    focusSkills: string[]
    searchKeywords: string[]
  }
  existingVideos: Array<{ youtubeId: string; title: string; durationSec: number | null }>
  topMistakes: Array<{ type: string; count: number; examples: string[] }>
  availableGrammarUnits?: Array<{ id: string; title: string; group: string }>
}) {
  const videosText = opts.existingVideos.length
    ? `\nVideo hiện có trong thư viện của người học (chỉ chọn existingVideoId nếu thật sự hợp chủ đề):\n${opts.existingVideos
        .slice(0, 20)
        .map((v) => `- id="${v.youtubeId}": ${v.title}`)
        .join('\n')}`
    : '\nThư viện video của người học hiện chưa có bài nào (để existingVideoId = null).'

  const mistakesText = opts.topMistakes.length
    ? `\nLỗi người học hay gặp cần lưu ý sửa: ${opts.topMistakes
        .map((m) => `${mistakeLabel(m.type)} (${m.examples.slice(0, 3).join(', ')})`)
        .join('; ')}.`
    : ''

  const grammarText =
    opts.focusSkills.includes('grammar') && opts.availableGrammarUnits?.length
      ? `\nDanh sách các bài ngữ pháp phù hợp trình độ tuần này trong sách English Grammar in Use (khi tạo nhiệm vụ activityType="grammar", BẮT BUỘC chọn một bài trong danh sách này, điền mã số vào grammarUnitId, đặt title + description khớp đúng nội dung bài đó; mỗi Unit chỉ dùng một lần trong tuần và chọn bài gần chủ đề tuần nhất):\n${opts.availableGrammarUnits
          .map((u) => `- Unit ${u.id}: ${u.title} (${u.group})`)
          .join('\n')}`
      : ''

  return `Lập kế hoạch học chi tiết từng ngày (7 ngày: dayNumber từ 1 đến 7) cho Tuần ${opts.weekPlan.week}/${opts.weekPlan.totalWeeks}:
- Mục tiêu chung: "${opts.goal}"
- Chủ đề tuần ${opts.weekPlan.week}: "${opts.weekPlan.title}" — ${opts.weekPlan.theme}
- Cấp độ tuần này: ${opts.weekPlan.level}
- Thời lượng học mỗi ngày: khoảng ${opts.dailyMinutes} phút (chia thành 2–4 nhiệm vụ/ngày sao cho tổng durationMinutes mỗi ngày xấp xỉ ${opts.dailyMinutes} phút)
- Các kỹ năng được phép dùng (CHỈ chọn activityType trong danh sách này): ${opts.focusSkills.join(', ')}
- Từ khoá gợi ý của tuần: ${opts.weekPlan.searchKeywords.join(', ')}${mistakesText}${videosText}${grammarText}

Lưu ý quan trọng:
- Mỗi ngày (dayNumber 1..7) phải có nội dung cụ thể, nối tiếp nhau trong tuần (ví dụ: đầu tuần nạp từ/ngữ pháp/nghe/chép chính tả, giữa tuần shadowing/đọc hiểu/phản xạ, cuối tuần hội thoại AI/tổng hợp).
- Với nhiệm vụ video (shadow, dictation, pronounce): đặt searchQuery bằng tiếng Anh cụ thể về tình huống/chủ đề (vd: "hotel check in conversation", "talking about hobbies", "daily standup meeting") để tìm trên ELLLO hoặc YouTube. Không đặt các câu quá dài hay ký tự đặc biệt.
- Với nhiệm vụ grammar: BẮT BUỘC chọn đúng mã số Unit từ danh sách English Grammar in Use ở trên điền vào grammarUnitId, đồng thời viết title và description đúng theo chủ điểm của Unit đó; searchQuery cũng ghi đúng tên chủ điểm tiếng Anh của Unit đó.
- Với nhiệm vụ reading hoặc listening: đặt searchQuery là chủ đề tiếng Anh ngắn gọn (1-3 từ, vd: "technology", "travel", "health", "environment", "work", "education", "food") để khớp với bài đọc/bài nghe trong thư viện.
- Với nhiệm vụ writing: title ghi rõ "Task 1" hoặc "Task 2". Task 1 thì searchQuery là dạng hình ("bar chart", "line graph", "pie chart", "table", "process"); Task 2 thì searchQuery là chủ đề thi (vd. "education", "environment", "technology", "health", "work", "crime", "urbanisation") kèm dạng bài ("opinion", "discussion", "advantages", "problem", "two-part").${isIeltsGoal(opts.goal) ? IELTS_WEEK_RHYTHM : ''}`
}

/** nhịp tuần mẫu cho lộ trình luyện thi IELTS: đủ 4 kỹ năng mỗi tuần, Writing đều đặn, thi thử cuối tuần ở chặng sau */
const IELTS_WEEK_RHYTHM = `

Đây là lộ trình luyện thi IELTS Academic, xếp tuần theo nhịp sau (đổi linh hoạt theo chủ đề tuần):
- Mỗi ngày đều có flashcards 10 phút (ôn từ vựng chủ đề thi) và ít nhất một kỹ năng thi (listening / reading / writing / speaking).
- reading 4 buổi/tuần và listening 4 buổi/tuần (mỗi buổi 20-30 phút, một bài Cambridge IELTS làm như thi thật).
- writing 3 buổi/tuần, 40 phút: xen kẽ Task 1 và Task 2 (tuần lẻ 2 Task 2 + 1 Task 1, tuần chẵn ngược lại); đổi dạng hình Task 1 và dạng bài Task 2 qua các tuần.
- speaking (Part 2) 2 buổi/tuần và talk (giám khảo Part 1 hoặc Part 3) 1-2 buổi/tuần, 15 phút.
- grammar 2 buổi/tuần, chọn chủ điểm phục vụ Writing (câu phức, mệnh đề quan hệ, câu điều kiện, bị động, so sánh).
- Từ nửa sau lộ trình: ngày 7 là "thi thử mini" gồm 1 listening + 1 reading + 1 writing Task 2 làm liền nhau.`


/* ---------- Bộ thẻ từ vựng theo chủ đề của nhiệm vụ lộ trình ---------- */

export const TopicVocabSchema = z.object({
  words: z
    .array(
      z.object({
        word: z
          .string()
          .describe('từ hoặc cụm từ tiếng Anh (1-3 từ), đúng chủ đề, dạng nguyên mẫu'),
        ipa: z.string().describe('phiên âm IPA, không kèm dấu gạch chéo'),
        meaningVi: z
          .string()
          .describe('nghĩa tiếng Việt ngắn gọn, kèm từ loại trong ngoặc, vd. "(n) hộ chiếu"'),
        exampleEn: z.string().describe('câu ví dụ tự nhiên, đúng chủ đề và cấp độ'),
        exampleVi: z.string().describe('bản dịch tiếng Việt của câu ví dụ'),
      }),
    )
    .min(8)
    .max(14),
})

export const TOPIC_VOCAB_SYSTEM = `Bạn là giáo viên tiếng Anh tạo bộ thẻ từ vựng (flashcard) cho người Việt.
Quy tắc:
- Chỉ chọn từ/cụm từ THỰC SỰ thuộc chủ đề được yêu cầu, hữu ích khi giao tiếp ngoài đời.
- Độ khó khớp đúng cấp độ CEFR; ưu tiên từ có tần suất dùng cao, không trùng lặp, không chọn từ quá cơ bản so với cấp độ.
- Ví dụ là câu nói tự nhiên, ngắn, dễ đọc theo (shadowing).`

export function topicVocabPrompt(opts: { topic: string; level: string; goal?: string }) {
  return `Chủ đề: "${opts.topic}"
Cấp độ CEFR: ${opts.level}${opts.goal ? `\nMục tiêu học của người học: "${opts.goal}"` : ''}

Tạo 12 thẻ từ vựng quan trọng nhất của chủ đề này.`
}

export const ShadowingSetSchema = z.object({
  sound: z
    .array(
      z.object({
        text: z.string().describe('câu ngắn 4-8 từ'),
        focus: z
          .string()
          .describe('tiếng Việt: âm cần để ý, ghi IPA trong /.../ và từ chứa âm đó'),
      }),
    )
    .describe('3 câu'),
  stressWords: z
    .array(z.string())
    .describe('3 từ 2-4 âm tiết thuộc chủ đề, chỉ một từ đơn, không có dấu'),
  stressBase: z
    .string()
    .describe('một câu 5-6 từ mà nhấn các từ khác nhau sẽ đổi nghĩa'),
  stressSentences: z
    .array(
      z.object({
        stressed: z
          .number()
          .int()
          .describe('chỉ số từ được nhấn trong stressBase, đếm từ 0 theo dấu cách'),
        meaning: z.string().describe('tiếng Việt: ý nghĩa khi nhấn từ đó'),
      }),
    )
    .describe('3-4 cách nhấn khác nhau'),
  intonation: z
    .array(
      z.object({
        text: z.string(),
        direction: z
          .enum(['rise', 'fall', 'rise-tag'])
          .describe('rise: câu hỏi Yes/No; fall: khẳng định, Wh-, cảm thán; rise-tag: câu hỏi đuôi xin xác nhận'),
        stressed: z
          .number()
          .int()
          .nullable()
          .describe('chỉ số từ mang nhấn chính, đếm từ 0 theo dấu cách'),
        note: z.string().describe('tiếng Việt: lên hay xuống giọng ở đâu, nhấn từ nào'),
      }),
    )
    .describe('3 câu: một rise, một fall, một rise-tag'),
  rhythm: z
    .array(
      z.object({
        chunks: z
          .array(z.string())
          .describe('các cụm đọc liền theo thứ tự; nối bằng dấu cách ra cả câu'),
      }),
    )
    .describe('2 câu 6-9 từ'),
})

export const shadowingSetSystem = `Bạn là giáo viên phát âm tiếng Anh soạn bài shadowing cho người Việt theo 4 trụ cột: âm (sound), trọng âm (stress), ngữ điệu (intonation), nhịp điệu (rhythm).
- Mọi câu tiếng Anh tự nhiên, sát đời sống, đúng chủ đề và vừa cấp độ CEFR.
- Phần âm chọn câu có lỗi người Việt hay mắc: âm cuối (-s, -t, -d, -k, -ed), /θ/ /ð/, /ʃ/ vs /s/, cụm phụ âm, nguyên âm dài/ngắn.
- Phần nhịp điệu chia cụm theo nghĩa, từ chức năng đi kèm từ mang nghĩa.
- Ghi chú bằng tiếng Việt, ngắn gọn.`

export const shadowingSetPrompt = (opts: { topic: string; level: string }) =>
  `Soạn bộ câu luyện shadowing, cấp độ ${opts.level}, chủ đề: ${opts.topic}.`

