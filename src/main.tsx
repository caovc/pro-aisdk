import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { groups } from './library'
import './site.css'

const repo = 'https://github.com/caovc/pro-aisdk'
const notes = '#project-notes'
const ProjectNotes = lazy(() => import('./ProjectNotes'))
const entries = groups.flatMap(group => group.entries)
function readRoute() { return location.hash.slice(1) || entries[0].id }
function App() {
  const [route, setRoute] = useState(readRoute)
  const [tab, setTab] = useState('Preview')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    function navigate() {
      setRoute(readRoute())
      setTab('Preview')
      setOpen(false)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const entry = entries.find(item => item.id === route)
  const category = groups.find(group => group.entries.some(item => item.id === route))?.title
  const section = entry?.directory
  const source = repo + '/tree/main/src/' + section
  useEffect(() => { document.title = (entry?.title || 'Entry unavailable') + ' · Fieldwork' }, [entry])
  return <>
    <header className="mast"><a href={'#'+entries[0].id} className="wordmark">Fieldwork <span>/ AI SDK</span></a><nav><a href={'#'+entries[0].id}>Library</a><a href={notes}>Project notes</a></nav></header>
    {route === 'project-notes' ? <Suspense fallback={<p>Loading inventory…</p>}><ProjectNotes/></Suspense> : <><section className="intro"><div><h1>Pattern library</h1><p>Interactive building blocks for AI applications.</p></div><pre aria-hidden="true" className="wave">{'   ∿∿∿     ∿∿∿∿∿     ∿∿∿     ∿∿∿∿∿\n∿∿∿∿∿    ∿∿∿     ∿∿∿∿∿    ∿∿∿    ∿∿∿\n   ∿∿∿     ∿∿∿∿∿     ∿∿∿     ∿∿∿∿∿'}</pre></section>
    <button className="browse" aria-expanded={open} onClick={() => setOpen(!open)}>Browse library · {entries.length} entries {open ? '−' : '+'}</button>
    <div className="layout"><aside className={'index '+(open?'shown':'')} aria-label="Library index">
      <input type="search" aria-label="Filter library" placeholder="Filter library…" value={query} onChange={e=>setQuery(e.target.value)}/>
      {groups.map(group => {
        const matches = group.entries.filter(item=>item.title.toLowerCase().includes(query.trim().toLowerCase()))
        return matches.length > 0 && <section key={group.title}><h2>{group.title} <small>{matches.length}</small></h2>{matches.map(item=><a key={item.id} href={'#'+item.id} aria-current={route===item.id?'page':undefined} onClick={()=>setOpen(false)}>{item.title}</a>)}</section>
      })}{!entries.some(item=>item.title.toLowerCase().includes(query.trim().toLowerCase())) && <p>No matching entries.</p>}
    </aside>
    {entry ? <><main key={entry.id}><h2>{entry.title}</h2><p className="lede">{entry.description}</p><div className="switch">{['Preview','Usage'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
    <div className="preview" hidden={tab!=='Preview'}><entry.Demo/></div>{tab==='Usage' && <section className="use"><h3>Usage</h3><pre>{entry.usage || 'Open the source directory for the implementation.'}</pre><a href={source}>Browse source ↗</a></section>}</main>
    <aside className="notes"><h2>Implementation notes</h2><section><h3>Overview</h3><p>{entry.description}</p></section><section><h3>Source</h3><p>Explore the {category?.toLowerCase()} implementation and its local examples.</p><a href={source}>src/{section} ↗</a></section><section><h3>Coverage</h3><p>See the public reference inventory, verified behavior and remaining work.</p><a href={notes}>Read project notes ↗</a></section></aside></> : <main><h2>Entry unavailable</h2><a href={'#'+entries[0].id}>Return to the library</a></main>}</div></>}</>
}
createRoot(document.getElementById('root')!).render(<App/>)
