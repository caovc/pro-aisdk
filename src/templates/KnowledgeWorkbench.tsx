import { useState } from 'react'
import { Template } from './common'
type Document = { name: string; body: string }
const initial: Document[] = [{ name:'Studio handbook', body:'The print room opens at noon on Tuesdays. Aprons hang beside the south entrance. Book the etching press at reception.' }]
function rank(documents: Document[], query: string) {
  const words = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].filter(w => w.length > 2)
  return documents.flatMap(d => d.body.split(/(?<=[.!?])\s+|\n+/).map(sentence => ({
    source: d.name, sentence, score: words.filter(w => sentence.toLowerCase().includes(w)).length
  }))).filter(v => v.score > 0).sort((a,b) => b.score-a.score).slice(0,3)
}
export function KnowledgeWorkbench() {
  const [documents, setDocuments] = useState(initial)
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [query, setQuery] = useState('When does the print room open?')
  const [result, setResult] = useState<ReturnType<typeof rank> | null>(null)
  const [fileError, setFileError] = useState('')
  function addDocument() {
    setDocuments(v => [...v,{name:name.trim(),body:body.trim()}])
    setName(''); setBody(''); setResult(null)
  }
  return <Template title="Reference shelf" label="Knowledge workbench"><div className="lab-config"><div>
    <section className="lab-sources"><div className="lab-heading"><h4>Knowledge base</h4><small>{documents.length} indexed</small></div>{documents.map(d => <details key={d.name}><summary>{d.name}</summary><p>{d.body}</p></details>)}
      <label>Import text file<input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={async e => {
        const file = e.target.files?.[0]; if (!file) return
        setFileError('')
        if (file.size > 100000) { setFileError('Choose a file under 100 KB.'); return }
        try {const content = await file.text(); setBody(content); setName(file.name)} catch {setFileError('This file could not be read.')}
      }} /></label>{fileError && <p role="alert">{fileError}</p>}</section>
    <div className="lab-pane"><label>Document name<input value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Document text<textarea value={body} onChange={e => setBody(e.target.value)} /></label>
      <button disabled={!name.trim() || !body.trim() || documents.some(d => d.name === name.trim())} onClick={addDocument}>Index document</button></div></div>
    <aside className="lab-test"><h4>Test retrieval</h4><form onSubmit={e => {e.preventDefault();setResult(rank(documents,query))}}>
      <label>Question<input aria-label="Question" value={query} onChange={e => {setQuery(e.target.value);setResult(null)}} /></label><button className="lab-primary" disabled={!query.trim()}>Retrieve passages</button></form>
      {result && <div aria-live="polite">{result.length ? result.map((r,i) => <blockquote key={i}>{r.sentence} <small>[{r.source}]</small></blockquote>) : <p>No matching passages. Try a word from the documents.</p>}</div>}</aside></div>
  </Template>
}
