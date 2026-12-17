/** Đề IELTS Writing (trang /ielts/writing): Task 2 có sẵn theo dạng bài, Task 1 Academic do AI sinh số liệu; dùng chung client và server */

export const WRITING_TASKS = ['1', '2'] as const
export type WritingTask = (typeof WRITING_TASKS)[number]

/** số từ tối thiểu và thời gian làm bài như thi thật */
export const WRITING_RULES: Record<
  WritingTask,
  { minWords: number; minutes: number; label: string }
> = {
  '1': { minWords: 150, minutes: 20, label: 'Task 1 · Mô tả số liệu' },
  '2': { minWords: 250, minutes: 40, label: 'Task 2 · Nghị luận' },
}

export const WRITING_ESSAY_MAX = 6000

export const TASK2_TYPES = [
  'opinion',
  'discussion',
  'advantages',
  'problem',
  'two-part',
] as const
export type Task2Type = (typeof TASK2_TYPES)[number]

export const TASK2_TYPE_INFO: Record<
  Task2Type,
  { label: string; tip: string }
> = {
  opinion: {
    label: 'Đồng ý / không đồng ý',
    tip: 'Nêu rõ quan điểm ngay mở bài, mỗi thân bài một lý do kèm ví dụ, kết bài nhắc lại quan điểm.',
  },
  discussion: {
    label: 'Thảo luận hai quan điểm',
    tip: 'Một thân bài cho mỗi quan điểm, nêu ý kiến của bạn ở mở bài và kết bài.',
  },
  advantages: {
    label: 'Lợi ích và bất lợi',
    tip: 'Một thân bài lợi ích, một thân bài bất lợi; nếu đề hỏi "outweigh" thì phải nói bên nào nặng hơn.',
  },
  problem: {
    label: 'Vấn đề và giải pháp',
    tip: 'Thân bài 1 nêu nguyên nhân / vấn đề, thân bài 2 đưa giải pháp tương ứng từng vấn đề.',
  },
  'two-part': {
    label: 'Câu hỏi hai phần',
    tip: 'Trả lời cả hai câu hỏi, mỗi câu một thân bài; thiếu một câu thì Task Response bị trừ nặng.',
  },
}

export interface Task2Topic {
  id: string
  type: Task2Type
  /** chủ đề thi, tiếng Anh (khớp IELTS_TOPICS) */
  topic: string
  prompt: string
}

const t2 = (
  id: string,
  type: Task2Type,
  topic: string,
  prompt: string,
): Task2Topic => ({ id, type, topic, prompt })

export const TASK2_TOPICS: Task2Topic[] = [
  t2(
    'edu-uni-free',
    'opinion',
    'education',
    'Some people think that university education should be free for all students. To what extent do you agree or disagree?',
  ),
  t2(
    'edu-online',
    'advantages',
    'education',
    'More and more students are taking courses online instead of attending classes in person. Do the advantages of this outweigh the disadvantages?',
  ),
  t2(
    'edu-practical',
    'discussion',
    'education',
    'Some people believe schools should teach practical skills such as cooking and managing money, while others think schools should focus on academic subjects. Discuss both views and give your opinion.',
  ),
  t2(
    'edu-gap-year',
    'advantages',
    'education',
    'In some countries, young people take a year off between finishing school and starting university to work or travel. What are the advantages and disadvantages of this?',
  ),
  t2(
    'edu-teacher-tech',
    'opinion',
    'education',
    'Some people say that computers and the internet will replace teachers in the future. To what extent do you agree or disagree?',
  ),
  t2(
    'env-plastic',
    'problem',
    'environment',
    'Plastic waste is causing serious damage to the environment. What are the main causes of this problem, and what measures could be taken to solve it?',
  ),
  t2(
    'env-individual',
    'discussion',
    'environment',
    'Some people think that protecting the environment is the responsibility of governments, while others believe individuals should take action. Discuss both views and give your own opinion.',
  ),
  t2(
    'env-flights',
    'opinion',
    'environment',
    'Air travel is one of the fastest-growing sources of pollution, so governments should limit the number of flights people can take. To what extent do you agree or disagree?',
  ),
  t2(
    'env-animals',
    'two-part',
    'environment',
    'Many wild animal species are in danger of disappearing. Why is this happening, and what can be done to protect them?',
  ),
  t2(
    'tech-phones-kids',
    'opinion',
    'technology',
    'Children should not be allowed to own a smartphone until they are 16. To what extent do you agree or disagree?',
  ),
  t2(
    'tech-social-media',
    'advantages',
    'technology',
    'Social media has changed the way people communicate. Do the advantages of this development outweigh the disadvantages?',
  ),
  t2(
    'tech-ai-jobs',
    'two-part',
    'technology',
    'Artificial intelligence is replacing people in many jobs. What types of jobs are most at risk, and how should people prepare for this change?',
  ),
  t2(
    'tech-online-shopping',
    'advantages',
    'technology',
    'Online shopping is becoming more popular than shopping in stores. What are the advantages and disadvantages of this trend?',
  ),
  t2(
    'health-fast-food',
    'problem',
    'health',
    'In many countries, the number of overweight people is increasing. What are the causes of this, and what solutions can you suggest?',
  ),
  t2(
    'health-sugar-tax',
    'opinion',
    'health',
    'Governments should put a higher tax on unhealthy food and drinks to improve public health. To what extent do you agree or disagree?',
  ),
  t2(
    'health-prevention',
    'discussion',
    'health',
    'Some people think governments should spend money on preventing illness, while others believe it is better to spend it on treating people who are ill. Discuss both views and give your opinion.',
  ),
  t2(
    'work-remote',
    'advantages',
    'work',
    'More people are now working from home rather than in an office. Do the advantages of this outweigh the disadvantages?',
  ),
  t2(
    'work-job-satisfaction',
    'discussion',
    'work',
    'Some people think that a high salary is the most important thing in a job, while others believe job satisfaction matters more. Discuss both views and give your own opinion.',
  ),
  t2(
    'work-four-day',
    'opinion',
    'work',
    'Companies should introduce a four-day working week. To what extent do you agree or disagree?',
  ),
  t2(
    'work-young-unemployed',
    'problem',
    'work',
    'In many countries, it is difficult for young people to find a job after graduating. What are the reasons for this, and what can be done about it?',
  ),
  t2(
    'crime-prison',
    'opinion',
    'crime',
    'Prison is not the best way to reduce crime; education and job training are more effective. To what extent do you agree or disagree?',
  ),
  t2(
    'crime-youth',
    'two-part',
    'crime',
    'Crime committed by teenagers is increasing in many places. What are the causes, and what can parents and schools do to prevent it?',
  ),
  t2(
    'media-news',
    'discussion',
    'media',
    'Some people prefer to get news from social media, while others still rely on newspapers and television. Discuss both views and give your opinion.',
  ),
  t2(
    'media-advertising-kids',
    'opinion',
    'media',
    'Advertising aimed at children should be banned. To what extent do you agree or disagree?',
  ),
  t2(
    'global-english',
    'advantages',
    'globalisation',
    'English is becoming the common language of the world. Do the advantages of this outweigh the disadvantages?',
  ),
  t2(
    'global-local-culture',
    'problem',
    'globalisation',
    'Many traditional customs and local cultures are disappearing because of globalisation. Why is this happening, and what can be done to protect them?',
  ),
  t2(
    'city-migration',
    'problem',
    'urbanisation',
    'More and more people are moving from the countryside to big cities. What problems does this cause, and how can they be solved?',
  ),
  t2(
    'city-housing',
    'two-part',
    'urbanisation',
    "House prices in many cities are rising faster than people's incomes. Why is this happening, and what can governments do about it?",
  ),
  t2(
    'transport-public',
    'opinion',
    'transport',
    'Governments should make public transport free in order to reduce traffic congestion. To what extent do you agree or disagree?',
  ),
  t2(
    'transport-cars-centre',
    'discussion',
    'transport',
    'Some people think private cars should be banned from city centres, while others believe this would be unfair. Discuss both views and give your opinion.',
  ),
  t2(
    'tourism-impact',
    'advantages',
    'tourism',
    'International tourism has grown rapidly in recent decades. Do the benefits of tourism for local communities outweigh the drawbacks?',
  ),
  t2(
    'culture-museums',
    'opinion',
    'culture',
    'Museums and art galleries should be free for everyone to visit. To what extent do you agree or disagree?',
  ),
  t2(
    'science-space',
    'discussion',
    'science',
    'Some people think spending money on space exploration is a waste, while others believe it brings important benefits. Discuss both views and give your opinion.',
  ),
  t2(
    'gov-sport-funding',
    'opinion',
    'government',
    'Governments should spend more money on public sports facilities than on professional sports teams. To what extent do you agree or disagree?',
  ),
  t2(
    'family-elderly',
    'two-part',
    'family',
    'In many countries, the number of elderly people is increasing. What problems does this cause, and how should society respond?',
  ),
  t2(
    'family-working-parents',
    'advantages',
    'family',
    'In many families today, both parents work full-time. What are the advantages and disadvantages of this for children?',
  ),
]

export const TASK1_KINDS = ['bar', 'line', 'pie', 'table', 'process'] as const
export type Task1Kind = (typeof TASK1_KINDS)[number]

export const TASK1_KIND_LABEL: Record<Task1Kind, string> = {
  bar: 'Biểu đồ cột',
  line: 'Biểu đồ đường',
  pie: 'Biểu đồ tròn',
  table: 'Bảng số liệu',
  process: 'Quy trình',
}

export const TASK1_KIND_TIP: Record<Task1Kind, string> = {
  bar: 'Overview nêu 1–2 điểm nổi bật nhất (cao nhất, thấp nhất, chênh lệch lớn); thân bài so sánh theo nhóm, kèm số liệu.',
  line: 'Overview nêu xu hướng chung; thân bài tả thay đổi theo thời gian (rose, fell, peaked at, remained stable).',
  pie: 'So sánh tỉ lệ các phần (the largest share, a quarter, twice as much); có hai biểu đồ thì so sánh thay đổi giữa chúng.',
  table:
    'Chọn số liệu nổi bật để so sánh, không liệt kê hết; nhóm các hàng có điểm chung.',
  process:
    'Overview nêu số bước và điểm đầu / cuối; dùng câu bị động và từ nối trình tự (first, then, after that, finally).',
}

export function countWords(text: string) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}
