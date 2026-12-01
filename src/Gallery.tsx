import { useRef } from 'react'
import { catalog, groups, type CatalogEntry } from './library'
import { GalleryTopics, entryMatchesTopic } from './GalleryTopics'

const featured = ['prompt-input', 'message-queue', 'approval-queue', 'context-window', 'trial-banner', 'sdk-stream']
const rank = new Map(featured.map((id, index) => [id, index]))
const gallery = [...catalog].sort((a, b) => {
  const rankA = rank.get(a.id) ?? (a.directory.startsWith('free') ? 9 : 8)
  const rankB = rank.get(b.id) ?? (b.directory.startsWith('free') ? 9 : 8)
  return rankA - rankB
})
function isGuide(entry: CatalogEntry) {
  return entry.directory === 'free-blocks' || entry.directory === 'live'
}
const guideCount = gallery.filter(isGuide).length

function Thumbnail({ entry, priority }: { entry: CatalogEntry; priority: boolean }) {
  if (isGuide(entry)) {
    const isServer = entry.directory === 'live'
    return <div className="code-print" aria-hidden="true">
      <div className="print-title"><span className="file-icon">{'{ }'}</span>{isServer ? 'dev:api' : 'registry.json'}</div>
      <code><b>{isServer ? '$ npm' : '"name"'}</b>{isServer ? ' run dev:api' : ': "' + (entry.directory === 'free-blocks' ? entry.id : entry.id.replace(/^free-/, '')) + '"'}</code>
      <code><b>{isServer ? 'POST' : '"type"'}</b>{isServer ? ' /api/chat' : ': "registry:' + (entry.kind === 'Block' ? 'block' : 'component') + '"'}</code>
    </div>
  }
  return <img className="thumbnail" alt="" loading={priority ? 'eager' : 'lazy'} decoding="async"
    src={import.meta.env.BASE_URL + 'previews/' + entry.id + '.webp'} />
}

type Props = {
  category: string; query: string; topic: string; setTopic: (topic: string) => void
  setCategory: (category: string) => void; setQuery: (query: string) => void
}
export default function Gallery({ category, query, topic, setTopic, setCategory, setQuery }: Props) {
  const search = useRef<HTMLInputElement>(null)
  const term = query.trim().toLowerCase()
  const categoryEntries = gallery.filter(entry => category === 'All' || category === entry.group)
  const matches = categoryEntries.filter(entry => entryMatchesTopic(entry.id, topic) &&
    (entry.title + ' ' + entry.description + ' ' + entry.id).toLowerCase().includes(term))
  return <main className="catalog-home">
    <header className="gallery-hero">
      <h1>Pattern library <span>for AI SDK</span></h1>
      <p>Explore AI blocks, components and templates.<br/>{catalog.length - guideCount} live previews and {guideCount} source or setup guides.</p>
    </header>
    <div className="gallery-controls">
      <div className="category-tabs" role="group" aria-label="Pattern category">
        {[{title:'All',entries:catalog}, ...groups].map(group => <button key={group.title}
          aria-label={group.title} aria-pressed={category === group.title}
          onClick={() => setCategory(group.title)}>{group.title}<small aria-hidden="true">{group.entries.length}</small></button>)}
      </div>
      <GalleryTopics entryIds={categoryEntries.map(entry => entry.id)} value={topic} onChange={setTopic}/>
      <label className="query-field"><i className="search-icon" aria-hidden="true"/>
        <input ref={search} type="search" aria-label="Search patterns" placeholder="Search patterns…"
          value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
    </div>
    <div className="gallery-grid">{matches.map((entry, index) =>
      <a className="gallery-card" key={entry.id} href={'#' + entry.id} aria-label={entry.title}>
        <div className="gallery-art"><Thumbnail entry={entry} priority={index < 3}/></div>
        <div className="card-info">
          <div className="card-caption"><div className="card-title"><h2>{entry.title}</h2><span className="card-kind">{isGuide(entry) ? 'Guide' : entry.kind}</span></div>
            <p>{entry.description}</p></div>
          <span className="card-open" aria-hidden="true">{isGuide(entry) ? 'Read' : 'Open'} <i className="external-icon"/></span>
        </div>
      </a>
    )}</div>
    {!matches.length && <div className="empty-results"><h2>No matching patterns</h2>
      <p>Try a different name or category.</p><button onClick={() => {
        setQuery(''); setCategory('All'); search.current?.focus()
      }}>Clear filters</button></div>}
  </main>
}
