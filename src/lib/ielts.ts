/** Mục IELTS (trang /ielts): chủ đề từ vựng hay ra trong đề thi, dùng chung client và server */

export interface IeltsTopic {
  id: string
  label: string
  /** chủ đề gửi AI soạn bộ thẻ, tiếng Anh */
  prompt: string
}

const topic = (id: string, label: string, prompt: string): IeltsTopic => ({
  id,
  label,
  prompt,
})

export const IELTS_TOPICS: IeltsTopic[] = [
  topic(
    'trends',
    'Mô tả xu hướng (Task 1)',
    'IELTS Writing Task 1 language for describing trends, changes and comparisons in charts (rise, plummet, fluctuate, account for, a fraction of)',
  ),
  topic(
    'education',
    'Education',
    'IELTS topic: education, schools, universities, learning methods',
  ),
  topic(
    'environment',
    'Environment',
    'IELTS topic: environment, climate change, pollution, conservation',
  ),
  topic(
    'technology',
    'Technology',
    'IELTS topic: technology, the internet, artificial intelligence, social media',
  ),
  topic(
    'health',
    'Health',
    'IELTS topic: health, diet, exercise, healthcare systems',
  ),
  topic(
    'work',
    'Work',
    'IELTS topic: work, careers, employment, the workplace',
  ),
  topic('crime', 'Crime', 'IELTS topic: crime, punishment, law and justice'),
  topic('media', 'Media', 'IELTS topic: media, news, advertising'),
  topic(
    'globalisation',
    'Globalisation',
    'IELTS topic: globalisation, international trade, cultural exchange',
  ),
  topic(
    'urbanisation',
    'Urbanisation',
    'IELTS topic: cities, urbanisation, housing, infrastructure',
  ),
  topic(
    'transport',
    'Transport',
    'IELTS topic: transport, traffic congestion, public transport',
  ),
  topic(
    'tourism',
    'Tourism',
    'IELTS topic: tourism, travel and its impact on local communities',
  ),
  topic(
    'culture',
    'Culture & Arts',
    'IELTS topic: culture, traditions, arts, museums',
  ),
  topic(
    'science',
    'Science',
    'IELTS topic: science, research, space exploration',
  ),
  topic(
    'government',
    'Government',
    'IELTS topic: government, public spending, policy',
  ),
  topic(
    'family',
    'Family & Society',
    'IELTS topic: family, ageing population, generations, society',
  ),
  topic(
    'linking',
    'Từ nối học thuật',
    'academic linking words and phrases for IELTS essays (furthermore, nevertheless, consequently, in contrast, to illustrate)',
  ),
]

export const ieltsDeckRef = (id: string) => `ielts:${id}`
