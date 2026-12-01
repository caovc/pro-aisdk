import topicIndex from 'virtual:gallery-topics'
import './gallery-topics.css'

const topicsByEntry = new Map(Object.entries(topicIndex))
const collator = new Intl.Collator('en')

export function entryMatchesTopic(id: string, topic: string) {
  return !topic || topicsByEntry.get(id)?.includes(topic) === true
}

export function GalleryTopics({ entryIds, value, onChange }: {
  entryIds: readonly string[]
  value: string
  onChange: (topic: string) => void
}) {
  const topics = new Set<string>()
  for (const id of entryIds) {
    for (const topic of topicsByEntry.get(id) ?? []) topics.add(topic)
  }
  if (!topics.size) return null
  return <label className="gallery-topics">
    <span>Topic</span>
    <select aria-label="Filter by topic" value={value} onChange={event => onChange(event.currentTarget.value)}>
      <option value="">All topics</option>
      {[...topics].sort(collator.compare).map(topic => <option key={topic} value={topic}>{topic}</option>)}
    </select>
  </label>
}
