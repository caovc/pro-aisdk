import { useRef } from 'react'
import { catalog, groups, type CatalogEntry } from './library'
import layers from './assets/layers.webp'

const featured = ['sdk-stream', 'approval-queue', 'supply-shop', 'report-output', 'code-block', 'workflow-run']
const rank = new Map(featured.map((id, index) => [id, index]))
const gallery = [...catalog].sort((a, b) => {
  const rankA = rank.get(a.id) ?? (a.directory.startsWith('free') ? 9 : 8)
  const rankB = rank.get(b.id) ?? (b.directory.startsWith('free') ? 9 : 8)
  return rankA - rankB
})
const colors = ['lilac', 'sage', 'sand', 'blue', 'rose', 'mist']
const palettes = new Map(gallery.map((entry, index) => [entry.id, colors[index % colors.length]]))

function Thumbnail({ entry, priority }: { entry: CatalogEntry; priority: boolean }) {
  if (entry.directory.startsWith('free') || entry.directory === 'live') {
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
  category: string; query: string
  setCategory: (category: string) => void; setQuery: (query: string) => void
}
export default function Gallery({ category, query, setCategory, setQuery }: Props) {
  const search = useRef<HTMLInputElement>(null)
  const term = query.trim().toLowerCase()
  const matches = gallery.filter(entry => (category === 'All' || category === entry.group) &&
    (entry.title + ' ' + entry.description + ' ' + entry.id).toLowerCase().includes(term))
  return <main className="catalog-home">
    <div className="gallery-hero">
      <div><h1>Pattern library</h1><p>Interactive blocks, components and templates for AI applications.</p></div>
      <img src={layers} width="210" height="210" alt="" className="layer-art"/>
    </div>
    <div className="gallery-controls">
      <div className="category-tabs" role="group" aria-label="Pattern category">
        {[{title:'All',entries:catalog}, ...groups].map(group => <button key={group.title}
          aria-label={group.title} aria-pressed={category === group.title}
          onClick={() => setCategory(group.title)}>{group.title}<small aria-hidden="true">{group.entries.length}</small></button>)}
      </div>
      <label className="query-field"><i className="search-icon" aria-hidden="true"/>
        <input ref={search} type="search" aria-label="Search patterns" placeholder="Search patterns…"
          value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
    </div>
    <div className="gallery-grid">{matches.map((entry, index) =>
      <a className="gallery-card" key={entry.id} href={'#' + entry.id} aria-label={entry.title}>
        <div className={'gallery-art tone-' + palettes.get(entry.id)}><Thumbnail entry={entry} priority={index < 3}/></div>
        <div className="card-info">
          <span className="card-kind">{entry.kind}</span>
          <h2>{entry.title} <span aria-hidden="true">→</span></h2>
          <p>{entry.description}</p>
        </div>
      </a>
    )}</div>
    {!matches.length && <div className="empty-results"><h2>No matching patterns</h2>
      <p>Try a different name or category.</p><button onClick={() => {
        setQuery(''); setCategory('All'); search.current?.focus()
      }}>Clear filters</button></div>}
  </main>
}
