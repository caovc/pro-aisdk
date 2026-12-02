import './knowledge-import.css'
import { importKnowledge } from './knowledge-import'
import { PassageBuilder } from './PassageBuilder'
import { ExportPassages } from './portable-controls'
import { AccountNotebook } from '../blocks/account-notebook'
import { GatewayDraft } from './GatewayDraft'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Template } from './common'
import {
  initialWorkspace,
  knowledgeKey,
  loadKnowledge,
  locatedPassages,
  validKnowledge,
  passages,
  indexSources,
  rankPassages,
  type PassageIndex,
  type Source,
  type Agent,
  type Passage,
  type Workspace,
} from './knowledge-model'

type TestTurn = { question: string; answer: string; agent: string; evidence: Passage[] }
export function KnowledgeWorkbench() {
  const [builder,setBuilder]=useState(false)
  const [workspace, setWorkspace] = useState(loadKnowledge)
  const current = workspace.agents.find((a) => a.id === workspace.selected)!
  const allowed = useMemo(() => workspace.sources.filter(source => current.sources.includes(source.name)), [workspace.sources, current.sources])
  const [search, setSearch] = useState<{sources: Source[]; index: PassageIndex} | null>(null)
  useEffect(() => {
    let worker: Worker | undefined
    try {
      worker = new Worker(new URL('./knowledge-worker.ts', import.meta.url), {type:'module'})
      worker.onmessage = (event: MessageEvent<PassageIndex>) => setSearch({sources:allowed, index:event.data})
      worker.onerror = () => setSearch({sources:allowed, index:indexSources(allowed)})
      worker.postMessage(allowed)
    } catch { setSearch({sources:allowed, index:indexSources(allowed)}) }
    return () => worker?.terminate()
  }, [allowed])
  const ready = search?.sources === allowed
  const [draft, setDraft] = useState<Agent>(current),
    [newAgent, setNewAgent] = useState(false),
    [mobile, setMobile] = useState('Configure')
  const [name, setName] = useState(''),
    [body, setBody] = useState(''),
    [query, setQuery] = useState('When does the print room open?'),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const [conversations, setConversations] = useState<Record<string, TestTurn[]>>({})
  const [reference, setReference] = useState<{ source: string; index?: number; matches?: string[] } | null>(
      null,
    ),
    fileSequence = useRef(0)
  const [fileState,setFileState]=useState(''), [busy,setBusy]=useState(false), [locations,setLocations]=useState<string[]>()
  const controller=useRef<AbortController|null>(null), lastFile=useRef<File|null>(null)
  useEffect(()=>()=>{fileSequence.current++;controller.current?.abort()},[])
  function cancelRead() {
    fileSequence.current++;controller.current?.abort();setBusy(false)
  }
  async function read(file:File) {
    cancelRead()
    const sequence=fileSequence.current, job=new AbortController()
    controller.current=job;lastFile.current=file
    setBusy(true);setError('');setFileState('Reading '+file.name);setBody('');setName('');setLocations(undefined)
    try {
      const source=await importKnowledge(file,job.signal,msg=>{if(sequence===fileSequence.current)setFileState(msg)})
      if(sequence!==fileSequence.current)return
      setName(source.name);setBody(source.body);setLocations(source.locations);setFileState('Ready to index '+file.name)
    } catch(err) {
      if(sequence===fileSequence.current){setFileState('');setError(err instanceof Error?err.message:'Could not read this document.')}
    } finally {if(sequence===fileSequence.current)setBusy(false)}
  }
  const active = workspace.sources.find((s) => s.name === reference?.source),
    turns = conversations[current.id] ?? [],
    dirty = newAgent || JSON.stringify(current) !== JSON.stringify(draft)
  const valid =
    !!draft.name.trim() &&
    !!draft.fallback.trim() &&
    draft.sources.length > 0 &&
    !workspace.agents.some(
      (a) => a.id !== draft.id && a.name.toLowerCase() === draft.name.trim().toLowerCase(),
    )
  function persist(next: Workspace, message: string) {
    setWorkspace(next)
    try {
      localStorage.setItem(knowledgeKey, JSON.stringify(next))
      setNotice(message)
    } catch {
      setNotice('Storage unavailable. Changes are available in this tab.')
    }
  }
  function switchAgent(id: string) {
    const next = workspace.agents.find((a) => a.id === id)!
    setDraft(next)
    setNewAgent(false)
    setReference(null)
    persist({ ...workspace, selected: id }, '')
  }
  function save() {
    if (!valid) return
    const agent = { ...draft, name: draft.name.trim(), fallback: draft.fallback.trim() }
    persist(
      {
        ...workspace,
        agents: newAgent
          ? [...workspace.agents, agent]
          : workspace.agents.map((a) => (a.id === agent.id ? agent : a)),
        selected: agent.id,
      },
      'Agent configuration saved.',
    )
    setDraft(agent)
    setNewAgent(false)
    setReference(null)
  }
  function addDocument() {
    const source = { name: name.trim(), body: body.trim(), ...(locations?{locations}:{}) }
    if (!source.name || !source.body || workspace.sources.some((s) => s.name === source.name)) return
    const saved = { ...current, sources: [...current.sources, source.name] }
    persist(
      {
        ...workspace,
        sources: [...workspace.sources, source],
        agents: dirty ? workspace.agents : workspace.agents.map((a) => (a.id === current.id ? saved : a)),
      },
      dirty ? 'Document indexed. Save the draft to enable this source.' : 'Document indexed for ' + current.name + '.',
    )
    setDraft({ ...draft, sources: [...draft.sources, source.name] })
    setBody(''); setLocations(undefined);setFileState('');lastFile.current=null
    setName('')
    setError('')
    setReference({ source: source.name })
    fileSequence.current++
  }
  function test() {
    const text = query.trim()
    if (!text || !ready || !search) return
    const matches = rankPassages(search.index, text)
    const evidence = current.style === 'Concise answer' ? matches.slice(0, 1) : matches
    const answer = !evidence.length
      ? current.fallback
      : current.style === 'Concise answer'
        ? evidence[0].sentence
        : evidence.map((r) => '“' + r.sentence + '”').join('\n')
    const turn = { question: text, answer, agent: current.name, evidence }
    setConversations((v) => ({ ...v, [current.id]: [...(v[current.id] ?? []), turn] }))
    setReference(null)
  }
  return (
    <Template title="Reference shelf" label="Knowledge workbench">
      <nav className="lab-view-toggle fwb-knowledge-modes" aria-label="Workbench view">
        <Button variant="outline" aria-pressed={!builder} onClick={()=>setBuilder(false)}>Agent workspace</Button>
        <Button variant="outline" aria-pressed={builder} onClick={()=>setBuilder(true)}>Index builder</Button>
      </nav>
      {builder?<PassageBuilder workspace={allowed}/>:<>
      <nav className="lab-workspace-nav" aria-label="Workspace pane">
        {['Configure', 'Test chat'].map((v) => (
          <Button variant="outline" key={v} aria-pressed={mobile === v} onClick={() => setMobile(v)}>
            {v}
          </Button>
        ))}
      </nav>
      <div className="lab-config lab-agent-workspace" data-pane={mobile}>
        <section className="lab-agent-config" aria-label="Agent configuration">
          <div className="lab-sources">
            <div className="lab-heading">
              <small>Workspace agents</small>
              <Button variant="outline"
                onClick={() => {
                  setDraft({
                    ...initialWorkspace.agents[0],
                    id: crypto.randomUUID(),
                    name: '',
                    sources: [...current.sources],
                  })
                  setNewAgent(true)
                  setNotice('')
                }}
              >
                New agent
              </Button>
            </div>
            <label>
              Active agent
              <select
                aria-label="Active agent"
                value={current.id}
                onChange={(e) => switchAgent(e.target.value)}
              >
                {workspace.agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <h4>{newAgent ? 'Create agent' : 'Agent settings'}</h4>
            <div className="lab-agent-fields">
              <label>
                Agent name
                <Input
                  value={draft.name}
                  maxLength={48}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </label>
              <label>
                Answer style
                <select
                  aria-label="Answer style"
                  value={draft.style}
                  onChange={(e) => setDraft({ ...draft, style: e.target.value as Agent['style'] })}
                >
                  <option>Concise answer</option>
                  <option>Quoted evidence</option>
                </select>
              </label>
            </div>
            <details className="lab-agent-options">
              <summary>Source access and no-match reply</summary>
              <label>
                No-match reply
                <Input
                  value={draft.fallback}
                  maxLength={240}
                  onChange={(e) => setDraft({ ...draft, fallback: e.target.value })}
                />
              </label>
              <fieldset>
                <legend>Searchable sources</legend>
                {workspace.sources.map((source) => (
                  <label key={source.name} className="lab-option">
                    <Input
                      type="checkbox"
                      checked={draft.sources.includes(source.name)}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          sources: e.target.checked
                            ? [...draft.sources, source.name]
                            : draft.sources.filter((n) => n !== source.name),
                        })
                      }
                    />
                    {source.name}
                  </label>
                ))}
              </fieldset>
            </details>
            <div className="lab-actions">
              <Button variant="outline" disabled={!dirty || !valid} onClick={save}>
                Save configuration
              </Button>
              {dirty && (
                <Button variant="outline"
                  onClick={() => {
                    setDraft(current)
                    setNewAgent(false)
                  }}
                >
                  Discard changes
                </Button>
              )}
            </div>
            {dirty && !valid && (
              <small>Choose a unique name, a fallback reply and at least one source.</small>
            )}
            <small role="status">{notice}</small>
            <div className="lab-heading lab-source-title">
              <h4>Knowledge base</h4>
              <small>{workspace.sources.length} indexed</small>
            </div>
            {workspace.sources.map((s) => (
              <Button variant="outline"
                key={s.name}
                className="lab-row"
                aria-pressed={active?.name === s.name}
                onClick={() => setReference({ source: s.name })}
              >
                {s.name}
                <small>{passages(s).length} passages</small>
              </Button>
            ))}
            <div className="lab-rag-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{
              e.preventDefault();const file=e.dataTransfer.files[0];if(file)void read(file)
            }}><label>
              Add a source document
              <Input type="file" aria-label="Import text file" accept=".txt,.md,.mdx,.pdf,.csv,.tsv,.json,.xlsx"
                onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void read(file)}}/>
              <small>Choose or drop PDF, text, Markdown, MDX, CSV, TSV, JSON or Excel.</small>
            </label></div>
            {busy&&<Button variant="outline" onClick={()=>{cancelRead();setFileState('Import canceled.')}}>Cancel import</Button>}
            {fileState&&<small role="status">{fileState}</small>}
            {error&&<p role="alert">{error}</p>}
            {error&&lastFile.current&&<Button variant="outline" onClick={()=>void read(lastFile.current!)}>Retry import</Button>}
          </div>
          <div className="lab-pane">
            <label>
              Document name
              <Input
                value={name}
                onChange={(e) => {
                  cancelRead();setFileState('');setError('')
                  setName(e.target.value)
                }}
              />
            </label>
            <label>
              Document text
              <Textarea
                value={body}
                onChange={(e) => {
                  cancelRead();setLocations(undefined);setFileState('');setError('')
                  setBody(e.target.value)
                }}
              />
            </label>
            {body.trim()&&<details className="lab-agent-options"><summary>Review passages · {locatedPassages({name,body,locations}).length}</summary>
              <ol className="lab-rag-review">{locatedPassages({name,body,locations}).map((row,i)=><li key={i}><small>{row.location}</small>{row.sentence}</li>)}</ol></details>}
            {name.trim()&&workspace.sources.some(s=>s.name===name.trim())&&<small>Choose a different name to keep both versions.</small>}
            <Button variant="outline"
              disabled={
                busy || !name.trim() || !body.trim() || workspace.sources.some((s) => s.name === name.trim())
              }
              onClick={addDocument}
            >
              Index document
            </Button>
            <ExportPassages name={current.name} sources={allowed} index={ready ? search?.index : undefined}/>
            <AccountNotebook kind="source-index" label="Save or transfer index" value={workspace} valid={validKnowledge}
              load={next=>{
                cancelRead();persist(next,'Index restored.');setDraft(next.agents.find(a=>a.id===next.selected)!)
                setNewAgent(false);setReference(null);setConversations({});setName('');setBody('');setLocations(undefined);setFileState('');setError('')
              }}/>
          </div>
        </section>
        <aside className="lab-test lab-agent-test" aria-label="Agent test chat">
          <header>
            <span className="lab-agent-icon" aria-hidden="true">
              ✧
            </span>
            <div>
              <h4>{current.name}</h4>
              <small>
                Test chat · {current.sources.length} {current.sources.length === 1 ? 'source' : 'sources'} · {ready ? search?.index.vectors.length + ' indexed passages' : 'Indexing…'}
              </small>
            </div>
          </header>
          {!turns.length && (
            <p className="lab-test-welcome">
              Ask a question about the enabled sources to inspect the answer and its citations.
            </p>
          )}
          <div className="lab-test-log" role="log" aria-label="Test conversation">
            {turns.map((t, i) => (
              <div key={i}>
                <p className="lab-question">{t.question}</p>
                <small>{t.agent}</small>
                <p className="lab-test-answer">{t.answer}</p>
                {t.evidence.length > 0 && t.evidence.every(hit => current.sources.includes(hit.source)) &&
                  <GatewayDraft key={current.id + '/' + i} label="Synthesize cited answer"
                    prompt={'Use only these cited passages to answer the question. Keep source names in brackets.\nQuestion: ' +
                      t.question.slice(0,700) + '\n' + t.evidence.map(hit => '[' + hit.source.slice(0,100) + '] ' + hit.sentence.slice(0,900)).join('\n')}
                    accept={answer => setConversations(previous => ({...previous,
                      [current.id]:previous[current.id].map((turn,n) => n === i ? {...turn,answer} : turn),
                    }))} />}
                {t.evidence.map((r) => (
                  <div className="lab-citation-row" key={r.source + r.index}>
                    <Button variant="outline"
                      className="lab-cite"
                      aria-label={'Inspect citation ' + r.source + ', passage ' + (r.index + 1)}
                      onClick={() => setReference({ source: r.source, index: r.index, matches: r.matches })}
                    >
                      [{r.source}]
                    </Button>
                    <small> · {r.location} · Passage {r.index + 1}</small>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              test()
            }}
          >
            <label>
              Question
              <Input aria-label="Question" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="lab-actions">
              <Button type="submit" className="lab-primary" disabled={!query.trim() || !ready}>
                Retrieve passages
              </Button>
              {turns.length > 0 && (
                <Button variant="outline"
                  type="button"
                  onClick={() => {
                    setConversations({ ...conversations, [current.id]: [] })
                    setReference(null)
                  }}
                >
                  Clear test chat
                </Button>
              )}
            </div>
          </form>
        </aside>
      </div>
      {active && (
        <section className="lab-bottom lab-source-reader" aria-label="Source reader">
          <div className="lab-heading">
            <div>
              <small>Indexed source</small>
              <h4>{active.name}</h4>
            </div>
            <Button variant="outline" onClick={() => setReference(null)}>Close source</Button>
          </div>
          <ol>
            {locatedPassages(active).map(({sentence,location}, i) => (
              <li key={i} data-cited={reference?.index === i}>
                <small>{location} · </small>{reference?.index === i ? <mark>{sentence}</mark> : sentence}
              </li>
            ))}
          </ol>
          {reference?.matches && <small>Matched terms: {reference.matches.join(', ')}</small>}
        </section>
      )}
      </>}
    </Template>
  )
}
