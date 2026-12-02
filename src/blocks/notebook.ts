export const sources = [
  { id: 'orientation', title: 'Volunteer orientation', section: 'Intake · Note 04', excerpt: 'New volunteers attend a 30-minute orientation on the first Tuesday of each month. A coordinator schedules a follow-up after their first visit.' },
  { id: 'visits', title: 'Field visit checklist', section: 'Operations · Note 12', excerpt: 'Bring a charged recorder, confirm participant consent, and capture location and time before taking notes. Store photos separately from participant records.' },
  { id: 'handoff', title: 'Review and handoff', section: 'Planning · Note 19', excerpt: 'Reviewers check intake notes each Friday and mark unresolved questions. The project lead carries those questions into the Monday planning session.' },
]

const commonWords = new Set(['and', 'are', 'for', 'from', 'how', 'should', 'the', 'what', 'when', 'where', 'who', 'why', 'will', 'with'])

export function findSources(query: string) {
  const terms = [...new Set(query.toLowerCase().split(/\W+/).filter(term => term.length > 2 && !commonWords.has(term)))]
  if (!query.trim()) return sources
  return sources.map(source => {
    const title = source.title.toLowerCase()
    const excerpt = [source.excerpt, ...paragraphs[source.id]].join(' ').toLowerCase()
    const score = terms.reduce((sum, term) => sum + (title.includes(term) ? 3 : 0) + (excerpt.includes(term) ? 1 : 0), 0)
    return { source, score }
  }).filter(found => found.score > 0).sort((left, right) => right.score - left.score).map(found => found.source)
}

const paragraphs: Record<string, string[]> = {
  orientation: [
    'The coordinator opens registration on the Monday before orientation. Reserve a place by sending the coordinator your name and preferred site.',
    'After the session the coordinator pairs each new volunteer with a reviewer for the first visit. The reviewer checks the notebook before sign-off.',
  ],
  visits: [
    'At arrival the field lead checks the recorder and confirms consent before the team starts. A participant can ask to pause recording at any time.',
    'After the visit, label the notebook with the site and date. Give the recorder to the field lead and place the signed consent form in the intake folder.',
  ],
  handoff: [
    'The project lead owns the handoff. A reviewer attaches the source note to each open question so the planning team can trace it back to the visit.',
    'On Monday the planning team assigns an owner and due date to each open question. The field lead sends the decisions back to the reviewers.',
  ],
}

const hints: Record<string, string[]> = {
  who: ['coordinator', 'reviewer', 'lead', 'owner'], when: ['tuesday', 'monday', 'friday', 'after', 'before'],
  bring: ['recorder', 'consent'], register: ['registration', 'reserve'], prepare: ['bring', 'checks'],
  responsible: ['owns', 'lead', 'coordinator'], next: ['after', 'monday'], handle: ['owns', 'lead', 'coordinator'],
}

export interface NotebookExchange { question: string; sourceIds: string[]; context?: string }

export function retrieve(question: string, previous?: NotebookExchange): NotebookExchange {
  const direct = findSources(question)
  const followUp = /\b(it|that|those|them|this|they|what next|who handles)\b/i.test(question)
  if (followUp && previous?.sourceIds.length) {
    const intersection = direct.filter(note => previous.sourceIds.includes(note.id))
    if (!direct.length || intersection.length) {
      return { question, sourceIds: intersection.length ? intersection.map(note => note.id) : previous.sourceIds, context: previous.question }
    }
  }
  return { question, sourceIds: direct.map(note => note.id) }
}

export function answerPassages(question: string, id: string) {
  const source = sources.find(note => note.id === id)!
  const evidence = [source.excerpt, ...paragraphs[id]]
  const words = question.toLowerCase().match(/[a-z]+/g) ?? []
  const terms = new Set(words.filter(word => word.length > 2 && !commonWords.has(word)))
  const related = new Set(words.flatMap(word => hints[word] ?? []))
  const ranked = evidence.map((paragraph, index) => {
    const tokens = paragraph.toLowerCase().match(/[a-z]+/g) ?? []
    const score = tokens.reduce((sum, word) => sum + (terms.has(word) ? 5 : related.has(word) ? 1 : 0), 0)
    return { index, score }
  }).sort((a, b) => b.score - a.score || a.index - b.index)
  const selected = ranked.slice(0, 2).map(item => item.index)
  return { source, evidence, selected }
}

export function validHistory(value: unknown): value is NotebookExchange[] {
  return Array.isArray(value) && value.length > 0 && value.every(item => item && typeof item.question === 'string' &&
    (item.context === undefined || typeof item.context === 'string') && Array.isArray(item.sourceIds) &&
    item.sourceIds.every((id: unknown) => sources.some(source => source.id === id)))
}
