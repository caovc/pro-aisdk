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
    const excerpt = source.excerpt.toLowerCase()
    const score = terms.reduce((sum, term) => sum + (title.includes(term) ? 3 : 0) + (excerpt.includes(term) ? 1 : 0), 0)
    return { source, score }
  }).filter(found => found.score > 0).sort((left, right) => right.score - left.score).map(found => found.source)
}
