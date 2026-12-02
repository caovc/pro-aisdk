import { Input } from '../../ui/input'
import { Button } from '../../ui/button'
import { Textarea } from '../../ui/textarea'
import { useEffect, useState } from 'react'
import { extractNote, files, searchNotes, type Note } from './web-corpus'
import { WebToolService } from './web-service'
import type { WebService } from './web-sources'
import './web.css'

function ImportDocument({initialUrl,onImport}:{initialUrl:string;onImport:(note:Note)=>void}) {
  const [source,setSource]=useState(initialUrl),[file,setFile]=useState<File|null>(null),[message,setMessage]=useState('')
  return <details className="web-paste"><summary>Import a public HTML document</summary>
    <form onSubmit={async event=>{
      event.preventDefault()
      if(!file)return
      try {
        const url=new URL(source)
        if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Enter a public HTTP or HTTPS source address.')
        if(file.size>120000)throw new Error('Choose an HTML file smaller than 120 KB.')
        onImport(extractNote('imported-document',url.href,await file.text()))
        setMessage('Imported '+file.name+'.')
      }catch(issue){setMessage(issue instanceof Error ? issue.message : 'Unable to read this document.')}
    }}>
      <label>Original document address<Input type="url" required value={source} onChange={e=>setSource(e.target.value)}/></label>
      <label>Saved HTML file<Input type="file" accept=".html,.htm,text/html" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
      <Button type="submit" disabled={!file}>Import document</Button>
      {message && <small role="status">{message}</small>}
    </form>
  </details>
}

function SearchResults({notes, digests}: {notes: Note[]; digests: boolean}) {
  const [draft, setDraft] = useState('studio')
  const [query, setQuery] = useState('studio')
  const [imported,setImported]=useState<Note|null>(null)
  const corpus=imported?[...notes,imported]:notes
  const [scope, setScope] = useState('All notes')
  const results = searchNotes(corpus, query).filter(note => scope === 'All notes' || note.file === scope)
  return <>
    <form className="web-query" onSubmit={event => { event.preventDefault(); setQuery(draft.trim()) }}>
      <label>Search studio notes<Input type="search" value={draft} onChange={event => setDraft(event.target.value)}/></label>
      {digests && <label>Source<select value={scope} onChange={event => setScope(event.target.value)}>
        <option>All notes</option>{corpus.map(note => <option value={note.file} key={note.file}>{note.title}</option>)}</select></label>}
      <Button type="submit">Search</Button>
    </form>
    <ImportDocument initialUrl="https://example.com/" onImport={setImported}/>
    <article className="web-report" aria-live="polite">
      <h3>{digests ? 'Research digest' : 'Search results'}</h3>
      <p>{results.length} {results.length === 1 ? 'source' : 'sources'}{query && <> for <strong>{query}</strong></>}</p>
      {digests && results.length > 0 && <><h4>Findings</h4><ul>{results.map(note => <li key={note.file}>{note.summary}</li>)}</ul>
        <h4>Source notes</h4></>}
      <ol>{results.map(note => <li key={note.file}>
        <a href={note.url} target="_blank" rel="noreferrer">{note.title} ↗</a>
        {digests ? <details><summary>Read extracts</summary><ul>{note.sections.map(section =>
          <li key={section.heading}><strong>{section.heading}</strong> · {section.lines[0]}</li>)}</ul></details> :
          <><div><time dateTime={note.date}>{note.date}</time></div><p>{note.summary}</p></>}
      </li>)}</ol>
      {!results.length && <p>Try “paper”, “binding” or “dispatch”.</p>}
    </article>
  </>
}

function Links({links, showAddress = false}: {links: Note['links']; showAddress?: boolean}) {
  return links.length ? <ul>{links.map((link,index) =>
    <li key={index}><a href={link.url} target="_blank" rel="noreferrer">{showAddress ? link.url : link.label} ↗</a>
      {showAddress && <small>{link.label}</small>}</li>)}</ul> :
    <p>None found in this document.</p>
}

function Extraction({notes, format}: {notes: Note[]; format: 'links' | 'outline' | 'markdown'}) {
  const [selected, setSelected] = useState(notes[0].file)
  const [input, setInput] = useState('')
  const [custom, setCustom] = useState<Note | null>(null)
  const [showRaw, setShowRaw] = useState(false)
  const [notice, setNotice] = useState('')
  const original = notes.find(note => note.file === selected)!
  const note = custom ?? original
  const changeSource = (file: Note['file']) => { setSelected(file); setCustom(null); setNotice(''); setInput('') }
  return <>
    <div className="web-query"><label>Source document<select value={selected} onChange={e => changeSource(e.target.value as Note['file'])}>
      {notes.map(item => <option value={item.file} key={item.file}>{item.title}</option>)}
    </select></label><a href={note.url} target="_blank" rel="noreferrer">View source page ↗</a></div>
    <details className="web-paste"><summary>Extract from your own HTML</summary>
      <form onSubmit={event => {
        event.preventDefault()
        setCustom(extractNote(original.file, original.url, input))
        setNotice('Extracted from the pasted HTML.')
      }}>
        <label>HTML source<Textarea maxLength={120000} value={input} onChange={event => setInput(event.target.value)} rows={4}/></label>
        <Button type="submit" disabled={!input.trim()}>Extract</Button>
        {custom && <Button variant="outline" type="button" onClick={() => {setCustom(null);setNotice('Showing the sample document.')}}>Restore sample</Button>}
      </form>
    </details>
    <ImportDocument initialUrl={original.url} onImport={item=>{setCustom(item);setNotice('Extracted from the saved public document.')}}/>
    <article className="web-report"><h3>{note.title}</h3>
      {format === 'links' && <><p>{note.summary}</p><h4>Links found · {note.links.length}</h4><Links links={note.links} showAddress/>
        <h4>Images found · {note.images.length}</h4><Links links={note.images} showAddress/></>}
      {format === 'outline' && <><p>{note.summary}</p><ul>{note.sections.map((section,index) => <li key={index}><strong>{section.heading}</strong>
        <ul>{section.lines.map((line,i) => <li key={i}>{line}</li>)}</ul></li>)}</ul><h4>Source links</h4><Links links={note.links}/></>}
      {format === 'markdown' && <><div className="web-markdown-controls">
        <Button variant="ghost" aria-pressed={showRaw} onClick={() => setShowRaw(value => !value)}>{showRaw ? 'Read document' : 'View Markdown'}</Button>
        <Button variant="outline" onClick={async () => {
          try { await navigator.clipboard.writeText(note.markdown); setNotice('Markdown copied.') }
          catch { setShowRaw(true); setNotice('Select the Markdown to copy it.') }
        }}>Copy Markdown</Button></div>
        {showRaw ? <pre>{note.markdown}</pre> : <><p>{note.summary}</p>
          {note.sections.map((section,index) => <section key={index}><h4>{section.heading}</h4>
            <ul>{section.lines.map((line,i) => <li key={i}>{line}</li>)}</ul></section>)}
          <Links links={note.links}/></>}</>}
    </article><small role="status">{notice}</small>
  </>
}

export default function WebPreview({slug}: {slug: string}) {
  const [notes, setNotes] = useState<Note[]>([])
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    Promise.all(files.map(async file => {
      const url = new URL(import.meta.env.BASE_URL + 'studio-notes/' + file, document.baseURI).href
      const response = await fetch(url, {signal:controller.signal})
      if (!response.ok) throw new Error('Document unavailable')
      return extractNote(file, url, await response.text())
    })).then(result => { if (!controller.signal.aborted) setNotes(result) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [attempt])
  if (error) return <section role="alert">Could not load studio notes. <Button variant="outline" onClick={() => setAttempt(n => n+1)}>Retry</Button></section>
  if (!notes.length) return <p data-preview-loading>Reading sample documents…</p>
  return <section className="web-tool" aria-label="Studio document tools">
    {slug.includes('-search-') ? <SearchResults notes={notes} digests={slug.endsWith('firecrawl')}/> :
      <Extraction notes={notes} format={slug.endsWith('cheerio') ? 'links' : slug.endsWith('jina') ? 'outline' : 'markdown'}/>}
    <WebToolService key={slug} service={slug.replace(/^basics-tool-(search|scrape)-/, '') as WebService}/>
    <footer>Local document collection</footer>
  </section>
}
