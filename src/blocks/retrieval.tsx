import { portableKey } from '../templates/portable-index'
import { IndexedNotebook } from './indexed-notebook'
import { AccountNotebook } from './account-notebook'
import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useId, useRef, useState, type FormEvent } from 'react'
import { answerPassages, retrieve, validHistory, type NotebookExchange } from './notebook'
import { useTabMemory } from './tab-memory'

const prompts = ['When is orientation?', 'What should I bring to a field visit?', 'How are notes handed off?']
const initialQuestions = [retrieve(prompts[0])]

function NotebookAnswer({ exchange }: { exchange: NotebookExchange }) {
  const results = exchange.sourceIds.map(id => answerPassages(exchange.question, id))
  const [selection, select] = useState({ source: 0, passage: results[0]?.selected[0] ?? 0 })
  const panel = useRef<HTMLDetailsElement>(null)
  const selected = results[selection.source] ?? results[0]
  function inspect(source: number, passage: number) {
    select({ source, passage })
    if (panel.current) panel.current.open = true
  }

  return <article className="fwb-notebook-exchange">
    <div className="fwb-message fwb-user"><p>{exchange.question || 'Browse all notes'}</p></div>
    <div className="fwb-notebook-reply">
      {selected ? <>
        <details className="fwb-evidence fwb-source-panel" ref={panel}>
          <summary>Sources used · {results.length}</summary>
          <ol className="fwb-sources">
            {results.map((result, i) => <li key={result.source.id}>
              <Button type="button" aria-pressed={i === selection.source} onClick={() => inspect(i, result.selected[0])}>
                <span className="fwb-meta">{i + 1}</span> {result.source.title}
              </Button>
            </li>)}
          </ol>
          <div className="fwb-source-detail" aria-live="polite"><strong>{selected.source.title}</strong>
            <p className="fwb-meta">{selected.source.section}</p>
            {selected.evidence.map((paragraph, i) => <p key={i}>{i === selection.passage ? <mark>{paragraph}</mark> : paragraph}</p>)}
          </div>
        </details>
        {exchange.context && <small className="fwb-context-note">Following “{exchange.context}”</small>}
        {results.map((result, i) => <div key={result.source.id}>
          {result.selected.map((paragraph, j) => <p className="fwb-cited-excerpt" key={paragraph}>
            {result.evidence[paragraph]}{' '}
            <Button type="button" className="fwb-citation"
              aria-label={j === 0 ? 'Inspect source ' + (i + 1) + ': ' + result.source.title :
                'Inspect supporting passage in ' + result.source.title}
              onClick={() => inspect(i, paragraph)}>{i + 1}</Button>
          </p>)}
        </div>)}
      </> : <p className="fwb-empty">No notebook excerpt matched this query. Try a different word, or clear the search to browse every note.</p>}
    </div>
  </article>
}

export function RetrievalNotebook() {
  const queryId = useId()
  const [indexed,setIndexed]=useState(()=>{try{return !!localStorage.getItem(portableKey)}catch{return false}})
  const [exchanges, setExchanges] = useTabMemory('fieldwork.retrieval-notebook.v1', initialQuestions, validHistory)
  const current = exchanges[exchanges.length - 1]
  const [query, setQuery] = useState('')
  function runSearch(value: string) {
    setExchanges(items => [...items, retrieve(value.trim(), items[items.length - 1])])
    setQuery('')
  }
  function submit(event: FormEvent) { event.preventDefault(); runSearch(query) }

  return <Card role="region" className="fw-block fwb-notebook" aria-label="Retrieval notebook demo">
    <div className="fwb-body fwb-inquiry">
      <div className="fwb-actions" aria-label="Notebook sources"><Button variant="ghost" size="sm" aria-pressed={!indexed} onClick={()=>setIndexed(false)}>Field notes</Button>
        <Button variant="ghost" size="sm" aria-pressed={indexed} onClick={()=>setIndexed(true)}>Workspace index</Button></div>
      {indexed?<IndexedNotebook/>:<><div className="fwb-notebook-stage">
        {exchanges.length > 1 && <details className="fwb-evidence fwb-past-queries"><summary>Earlier questions · {exchanges.length - 1}</summary>
          {exchanges.slice(0, -1).map((item, index) => <NotebookAnswer key={index} exchange={item} />)}</details>}
        <NotebookAnswer key={exchanges.length} exchange={current} />
        <p className="fwb-status" role="status">{current.sourceIds.length} {current.sourceIds.length === 1 ? 'source' : 'sources'} found{current.question ? ' for “' + current.question + '”' : ''}.</p>
      </div>
      <form className="fwb-form fwb-chat-composer" onSubmit={submit}>
        <div className="fwb-actions fwb-inquiry-prompts" aria-label="Example notebook queries">
          {prompts.map(prompt => <Button type="button" key={prompt} onClick={() => runSearch(prompt)}>{prompt}</Button>)}
        </div>
        <div className="fwb-inline">
          <Input id={queryId} aria-label="Search notebook" placeholder="Ask about the field notes…" value={query} maxLength={220}
            onChange={event => setQuery(event.target.value)} />
          <Button type="submit" className="fwb-primary" aria-label="Retrieve" title="Retrieve sources">↑</Button>
        </div>
      </form>
      <AccountNotebook kind="retrieval" value={exchanges} load={setExchanges} valid={validHistory}/></>}
    </div>
  </Card>
}
