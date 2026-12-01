import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { groups } from './library'
import './site.css'

const repo = 'https://github.com/caovc/pro-aisdk'
const notesRoute = 'project-notes'
const ProjectNotes = lazy(() => import('./ProjectNotes'))
const entries = groups.flatMap(group => group.entries)
const home = '#' + entries[0].id
type Entry = typeof entries[number]

function readRoute() {
  return location.hash.slice(1) || entries[0].id
}

function LibraryIndex({ open, close }: { open: boolean; close: () => void }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const visible = groups.map(group => ({
    ...group, entries: group.entries.filter(entry => entry.title.toLowerCase().includes(search)),
  }))
  return <aside className={'index ' + (open ? 'shown' : '')} aria-label="Library index">
    <input type="search" aria-label="Filter library" placeholder="Filter library…" value={query}
      onChange={event => setQuery(event.target.value)} />
    {visible.filter(group => group.entries.length).map(group => <section key={group.title}>
      <h2>{group.title} <small>{group.entries.length}</small></h2>
      {group.entries.map(entry => <a key={entry.id} href={'#' + entry.id}
        aria-current={readRoute() === entry.id ? 'page' : undefined} onClick={close}>{entry.title}</a>)}
    </section>)}
    {!visible.some(group => group.entries.length) && <p>No matching entries.</p>}
  </aside>
}

function Example({ entry }: { entry: Entry }) {
  const [tab, setTab] = useState('Preview')
  const source = repo + '/tree/main/src/' + entry.directory
  return <>
    <main>
      <h2>{entry.title}</h2>
      <p className="lede">{entry.description}</p>
      <div className="switch">{['Preview', 'Usage'].map(name =>
        <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}</div>
      <div className="preview" hidden={tab !== 'Preview'}><entry.Demo /></div>
      {tab === 'Usage' && <section className="use"><h3>Usage</h3>
        <pre>{entry.usage || 'Open the source directory for the implementation.'}</pre>
        <a href={source}>Browse source ↗</a></section>}
    </main>
    <aside className="notes">
      <h2>Implementation notes</h2>
      <section><h3>Source</h3><p>Find the implementation, styles and sample data in the repository.</p>
        <a href={source}>src/{entry.directory} ↗</a></section>
      <section><h3>Usage</h3><p>Inspect the example before adapting it to your project.</p>
        <button className="textlink" onClick={() => setTab('Usage')}>Show usage</button></section>
      <section><h3>Coverage</h3><p>See the reference inventory, tested behavior and remaining work.</p>
        <a href={'#' + notesRoute}>Read project notes</a></section>
    </aside>
  </>
}

function App() {
  const [route, setRoute] = useState(readRoute)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    function navigate() { setRoute(readRoute()); setOpen(false) }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const entry = entries.find(item => item.id === route)
  const title = route === notesRoute ? 'Coverage ledger' : entry?.title || 'Entry unavailable'
  useEffect(() => { document.title = title + ' · Fieldwork' }, [title])
  return <>
    <header className="mast">
      <a href={home} className="wordmark">Fieldwork <span>/ AI SDK</span></a>
      <nav><a href={home}>Library</a><a href={'#' + notesRoute}>Project notes</a></nav>
    </header>
    {route === notesRoute ? <Suspense fallback={<p>Loading inventory…</p>}><ProjectNotes /></Suspense> : <>
      <section className="intro"><div><h1>Pattern library</h1><p>Interactive building blocks for AI applications.</p></div>
        <pre aria-hidden="true" className="wave">{['   ∿∿∿     ∿∿∿∿∿     ∿∿∿     ∿∿∿∿∿', '∿∿∿∿∿    ∿∿∿     ∿∿∿∿∿    ∿∿∿    ∿∿∿', '   ∿∿∿     ∿∿∿∿∿     ∿∿∿     ∿∿∿∿∿'].join('\n')}</pre>
      </section>
      <button className="browse" aria-expanded={open} onClick={() => setOpen(!open)}>
        Browse library · {entries.length} entries {open ? '−' : '+'}
      </button>
      <div className="layout">
        <LibraryIndex open={open} close={() => setOpen(false)}/>
        {entry ? <Example key={entry.id} entry={entry} /> : <main><h2>Entry unavailable</h2><a href={home}>Return to the library</a></main>}
      </div>
    </>}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
