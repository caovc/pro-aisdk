export const sources = [
  { id: 'orientation', title: 'Volunteer orientation', section: 'Intake · Note 04', excerpt: 'New volunteers attend a 30-minute orientation on the first Tuesday of each month. A coordinator schedules a follow-up after their first visit.' },
  { id: 'visits', title: 'Field visit checklist', section: 'Operations · Note 12', excerpt: 'Bring a charged recorder, confirm participant consent, and capture location and time before taking notes. Store photos separately from participant records.' },
  { id: 'handoff', title: 'Review and handoff', section: 'Planning · Note 19', excerpt: 'Reviewers check intake notes each Friday and mark unresolved questions. The project lead carries those questions into the Monday planning session.' },
]

export function findSources(query: string) {
  const terms = query.toLowerCase().split(/\W+/).filter(term => term.length > 2)
  if (!query.trim()) return sources
  return sources.filter(source => {
    const text = `${source.title} ${source.excerpt}`.toLowerCase()
    return terms.some(term => text.includes(term))
  })
}
